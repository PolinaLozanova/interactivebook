import { DARK_PLACES, ECLIPSE, FLAMES, MIST, PASSING_SHADOW, RAIN } from "@/content/filmEffects";
import { isMemory } from "@/content/film";

/** Whether the paintings may move. Kept beside the other habits of the reader. */
const KEY = "book_living";

export function livingEnabled(): boolean {
  try {
    return localStorage.getItem(KEY) !== "off";
  } catch {
    return true;
  }
}

export function setLivingEnabled(on: boolean): void {
  try {
    localStorage.setItem(KEY, on ? "on" : "off");
  } catch {
    // Without storage the paintings move until the next start.
  }
}

/** Sharp enough for a phone, a third of the work of the full painting. */
const WIDTH = 720;
const FRAME_MS = 1000 / 30;
/** A phone left on the table does not burn its battery for the fire. */
const REST_MS = 45_000;

const VERTEX = "attribute vec2 a;varying vec2 u;void main(){u=vec2(a.x*.5+.5,.5-a.y*.5);gl_Position=vec4(a,0.,1.);}";

/** u is the place in the painting, q(u) the same in units of its width. */
const COMMON = `precision highp float;
varying vec2 u;uniform sampler2D T,D;uniform float t,p,asp;uniform vec4 L[4];uniform float M[7];
float H(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5453);}
float N(vec2 q){vec2 i=floor(q),r=fract(q);r=r*r*(3.-2.*r);return mix(mix(H(i),H(i+vec2(1.,0.)),r.x),mix(H(i+vec2(0.,1.)),H(i+vec2(1.,1.)),r.x),r.y);}
float B(vec2 q){return N(q)*.53+N(q*2.03+7.1)*.27+N(q*4.1+3.3)*.14;}
vec3 X(vec2 w){return texture2D(T,clamp(w,.001,.999)).rgb;}
float Z(vec2 w){return texture2D(D,clamp(w,.001,.999)).r;}
float lum(vec3 c){return dot(c,vec3(.3,.59,.11));}
vec2 q(vec2 w){return vec2(w.x,w.y*asp);}
`;

/** Only what is itself flame moves: stone, iron and wood around it get its light, never its trembling. */
const FIRE = `
float flame(vec3 c){return smoothstep(.62,.84,c.r)*smoothstep(.24,.42,c.r-c.b);}
float lit(){float s=0.;for(int i=0;i<4;i++){if(L[i].z<=0.)continue;s=max(s,smoothstep(1.,.5,length(q(u)-q(L[i].xy))/(L[i].z*1.1)));}return s;}
/* Stone in the light of the fire is not fire: it turns grey with the rest. */
float hot(vec3 c){return max(smoothstep(.46,.62,c.r-c.b),smoothstep(.965,1.,c.r)*smoothstep(.2,.36,c.r-c.b))*smoothstep(.6,.8,c.r);}
float flick(float k){return .8+.2*N(vec2(t*2.7,k*9.))+.14*(N(vec2(t*7.1,k*5.+3.))-.5);}
vec3 fire(vec3 c,float keep){
 float g=0.,s=0.;vec3 e=vec3(0.);
 for(int i=0;i<4;i++){float z=L[i].z;if(z<=0.)continue;float k=float(i)+1.;vec2 d=q(u)-q(L[i].xy);float r=dot(d,d);
  float wide=min(z,.14)*1.5+.07;g+=exp(-r/(wide*wide))*(flick(k)-.86)*2.4;
  float near=smoothstep(1.,.45,length(d*vec2(1.,.8))/(z*.85));
  if(near>0.){vec2 w=u+vec2((N(vec2(u.x*46.,u.y*asp*26.+t*4.2)+k)-.5)*.32,(N(vec2(u.x*38.+9.,u.y*asp*20.+t*4.8)+k)-.35)*.34/asp)*min(z,.11)*near;
   vec3 f=X(w);float m=flame(c)*flame(f)*near;c=mix(c,f*(.94+.16*flick(k+4.)),m);}
  if(L[i].w>.5)for(int n=0;n<3;n++){float o=float(n)+k*7.;float a=fract(t*(.15+.08*H(vec2(o,1.)))+H(vec2(o,2.)));
   vec2 at=q(L[i].xy)+vec2((H(vec2(o,floor(t*.2+o)))-.5)*z*.5+sin(a*7.+o)*z*.16,-z*.3-a*z*1.9);e+=vec3(1.,.5,.14)*smoothstep(.0034,.0008,length(q(u)-at))*(1.-a);}}
 return c*(1.+vec3(1.,.72,.42)*g*.62*keep)+e*1.2;}
`;

const PROGRAMS = {
  fire: `${FIRE}void main(){gl_FragColor=vec4(fire(X(u),1.),1.);}`,
  /** The colour goes out from the edges inwards, and only the fire keeps it. */
  memory: `${FIRE}void main(){vec3 c=fire(X(u),1.-p*.5);float edge=1.-2.*min(min(u.x,1.-u.x),min(u.y,.72-min(u.y,.72))*1.4+.02);
 float a=smoothstep(0.,.3,p*1.7-(1.-clamp(edge,0.,1.))*1.05-B(u*vec2(6.,12.))*.25);if(p>=1.)a=1.;
 vec3 old=pow(vec3(lum(c)),vec3(.95))*vec3(1.06,1.,.88)*.97+.022;gl_FragColor=vec4(mix(c,mix(old,c,hot(X(u))*.9*lit()),a),1.);}`,
  /** Drops pass behind whatever stands nearer than they fall. */
  rain: `void main(){float d=Z(u);float g=smoothstep(.56,.63,u.y)*smoothstep(.36,.42,d)*(1.-smoothstep(.72,.9,d));vec2 e=vec2(0.);float shine=0.;
 if(g>0.)for(int k=0;k<3;k++){float K=float(k);vec2 w=u*vec2(9.,26.)*(1.+K*.45)+K*5.3;vec2 i=floor(w);float h=H(i+K*17.);float a=fract(t*(.7+h*.5)+h*7.);
  vec2 r=fract(w)-.5-(vec2(H(i+3.),H(i+8.))-.5)*.5;float z=smoothstep(.07,0.,abs(length(r)-a*.42))*(1.-a);e+=normalize(r+1e-4)*z*.008;shine+=z*.09;}
 vec3 c=X(u+e*g)+shine*g;
 for(int k=0;k<4;k++){float K=float(k);float s=46.-K*9.;vec2 w=vec2(u.x+u.y*.22,u.y*asp)*vec2(s,s*.26);w.y-=t*(5.2+K*.3);w.x+=K*3.7;w.y+=H(vec2(floor(w.x),K))*7.;vec2 i=floor(w),r=fract(w);
  float on=step(.6,H(i+K*13.));float x=.5+(H(i+5.)-.5)*.7;float st=smoothstep(.06,0.,abs(r.x-x))*smoothstep(0.,.45,r.y)*smoothstep(.62,.5,r.y);
  c+=vec3(.72,.78,.84)*st*on*(.2+.05*K)*step(d,.22+K*.17);}
 gl_FragColor=vec4(c*.98,1.);}`,
  /** Mist lies between what is near and what is far. */
  mist: `${FIRE}void main(){vec3 c=fire(X(u),1.);float d=Z(u);vec2 z=q(u);
 float a=B(vec2(z.x*1.6-t*.05,z.y*3.4+t*.012)),b=B(vec2(z.x*2.6-t*.085,z.y*5.-t*.02)+9.);
 float band=smoothstep(.12,.32,u.y)*smoothstep(.66,.44,u.y);float far=1.-smoothstep(.3,.62,d);
 float m=smoothstep(.36,.68,a*.65+b*.5)*band*far;float low=smoothstep(.44,.8,b*.6+a*.5)*smoothstep(.38,.5,u.y)*smoothstep(.8,.6,u.y)*(1.-smoothstep(.55,.9,d));
 vec3 sky=X(vec2(.5,.16));float day=lum(sky)*.5+lum(X(vec2(.5,.38)))*.5;vec3 tone=mix(vec3(.36,.42,.52),vec3(.76,.79,.79),smoothstep(.12,.6,day))*(.45+.55*smoothstep(.05,.6,day));
 c=mix(c,tone,clamp(m*.62+low*.28,0.,.62));gl_FragColor=vec4(c,1.);}`,
  /** The day goes out while it is looked at; the torches stay. */
  eclipse: `${FIRE}void main(){vec3 c=X(u);float P=mix(M[0],M[1],p),o=mix(M[5],M[6],p),near=0.;
 for(int i=0;i<4;i++){if(L[i].z<=0.)continue;vec2 d=q(u)-q(L[i].xy);float w=L[i].z*1.7+.09;near+=exp(-dot(d,d)/(w*w));}
 vec3 cold=mix(c,vec3(lum(c))*vec3(.55,.66,.95),.7)*.26;c=mix(c,cold,P*(1.-clamp(near*.95,0.,.92)));c=fire(c,.6+.6*P);
 if(M[4]>0.){vec2 d=q(u)-q(vec2(M[2],M[3]));float R=M[4],r=length(d);float disc=smoothstep(R*1.03,R*.98,length(d-vec2(.6,-.34)*R*(1.-o)))*smoothstep(R*1.05,R*1.,r);
  vec3 night=fire(X(vec2(M[2]+R*.3,M[3]-R*.12/asp)),1.)*mix(1.,.26,P);c=mix(c,mix(night,vec3(.012,.014,.022),smoothstep(.75,1.,o)),disc*smoothstep(0.,.08,o));float full=smoothstep(.9,1.,o);
  float glow=exp(-max(r-R,0.)*22.)*step(R*.985,r);c*=1.-full*.75*exp(-max(r-R,0.)*9.);
  c+=vec3(.88,.92,1.)*full*(smoothstep(R*1.07,R*1.,r)*smoothstep(R*.93,R,r)*1.05+glow*(.3+.16*N(vec2(atan(d.y,d.x)*5.,t*.3))));}
 gl_FragColor=vec4(c,1.);}`,
  /** Nothing at first, then what stands closest to the hand, then all of it. */
  dark: `${FIRE}void main(){vec3 c=fire(X(u),1.);float r=length(q(u)-q(vec2(.5,.5)))+B(u*vec2(5.,9.))*.25;float a=smoothstep(.0,.55,p*1.75-r);gl_FragColor=vec4(c*mix(vec3(.05,.055,.07),vec3(1.),a),1.);}`,
  /** Feet between the light and the gap under the door. */
  shadow: `void main(){vec3 c=X(u);vec2 z=q(u);float line=q(vec2(0.,.4249)).y-(u.x-.531)*.0407;float x=mix(.42,1.0,p);
 float feet=max(exp(-pow((u.x-x)/.026,2.)),exp(-pow((u.x-x+.07+.02*sin(p*22.))/.024,2.)));
 float gap=smoothstep(.016,.004,abs(z.y-line));float floor_=smoothstep(-.002,.008,z.y-line)*smoothstep(.055,.012,z.y-line);
 float on=step(.0001,p)*step(p,.9999)*smoothstep(.49,.53,u.x)*smoothstep(.92,.88,u.x);
 gl_FragColor=vec4(c*(1.-feet*on*(gap*.9+(1.-gap)*floor_*.45)),1.);}`,
} as const;

export type Living = keyof typeof PROGRAMS;

export function livingOf(name: string): Living | null {
  if (isMemory(name)) return "memory";
  if (Object.hasOwn(ECLIPSE, name)) return "eclipse";
  if (PASSING_SHADOW.has(name)) return "shadow";
  if (DARK_PLACES.has(name)) return "dark";
  if (RAIN.has(name)) return "rain";
  if (MIST.has(name)) return "mist";
  return Object.hasOwn(FLAMES, name) ? "fire" : null;
}

/** How long the one-time change lasts, after a short wait for the painting to be there. */
const CHANGE: Partial<Record<Living, number>> = { memory: 750, eclipse: 4200, dark: 2200, shadow: 1500 };
const CHANGE_WAIT: Partial<Record<Living, number>> = { memory: 200, eclipse: 700, dark: 250, shadow: 900 };

type Machine = {
  canvas: HTMLCanvasElement;
  gl: WebGLRenderingContext;
  programs: Map<Living, { program: WebGLProgram; at: Record<string, WebGLUniformLocation | null> }>;
  textures: Map<string, { texture: WebGLTexture; ratio: number }>;
};

/** One worker for every painting, so that turning a page never starts a new one. */
let machine: Machine | null | undefined;

function theMachine(): Machine | null {
  if (machine !== undefined) return machine;
  machine = null;
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl", { alpha: false, antialias: false, depth: false, powerPreference: "low-power" });
    if (!gl) return null;
    canvas.addEventListener("webglcontextlost", () => { machine = undefined; });
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    machine = { canvas, gl, programs: new Map(), textures: new Map() };
  } catch {
    machine = null;
  }
  return machine;
}

function programOf({ gl, programs }: Machine, kind: Living) {
  const known = programs.get(kind);
  if (known) return known;
  const program = gl.createProgram()!;
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, COMMON + PROGRAMS[kind]]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(`${kind}: ${gl.getShaderInfoLog(shader)}`);
    gl.attachShader(program, shader);
  }
  gl.bindAttribLocation(program, 0, "a");
  gl.linkProgram(program);
  const at = Object.fromEntries(["T", "D", "t", "p", "asp", "L", "M"].map((name) => [name, gl.getUniformLocation(program, name)]));
  const made = { program, at };
  programs.set(kind, made);
  return made;
}

async function textureOf({ gl, textures }: Machine, src: string, width: number) {
  const known = textures.get(src);
  if (known) {
    textures.delete(src);
    textures.set(src, known);
    return known;
  }
  const image = new Image();
  image.src = src;
  await image.decode();
  const ratio = image.naturalHeight / image.naturalWidth;
  const small = image.naturalWidth > width
    ? await createImageBitmap(image, { resizeWidth: width, resizeHeight: Math.round(width * ratio), resizeQuality: "medium" })
    : image;
  const texture = gl.createTexture()!;
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, small);
  for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
  for (const side of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, side, gl.LINEAR);
  if ("close" in small) small.close();
  const made = { texture, ratio };
  textures.set(src, made);
  for (const [old, { texture: gone }] of textures) {
    if (textures.size <= 6) break;
    gl.deleteTexture(gone);
    textures.delete(old);
  }
  return made;
}

/** Set once the phone has shown that it cannot keep up. */
let tooSlow = false;
let touchedAt = 0;
if (typeof window !== "undefined") window.addEventListener("pointerdown", () => { touchedAt = performance.now(); }, { passive: true });

/**
 * Lets one painting move on its own canvas until it is told to stop. The canvas stays clear, with the
 * plain painting under it, until the first frame is there. `settled` skips the one-time change.
 */
export function bringToLife(
  canvas: HTMLCanvasElement,
  { name, src, kind, settled, still, onReady, onFail }: {
    name: string; src: string; kind: Living; settled: boolean; still: boolean; onReady: () => void; onFail: () => void;
  },
): () => void {
  let stopped = false;
  let frame = 0;
  const m = tooSlow ? null : theMachine();
  const paper = canvas.getContext("2d", { alpha: false });
  if (!m || !paper) {
    onFail();
    return () => {};
  }
  const deep = kind === "rain" || kind === "mist";
  void Promise.all([textureOf(m, src, WIDTH), deep ? textureOf(m, `/images/depth/${name}.webp`, WIDTH) : null]).then(([picture, depth]) => {
    if (stopped) return;
    const { gl } = m;
    const { program, at } = programOf(m, kind);
    const width = WIDTH;
    const height = Math.round(WIDTH * picture.ratio);
    canvas.width = width;
    canvas.height = height;
    const lights = new Float32Array(16);
    (FLAMES[name] ?? []).slice(0, 4).forEach((flame, index) => lights.set(flame, index * 4));
    const sun = new Float32Array(7);
    sun.set(ECLIPSE[name] ?? []);
    const start = performance.now();
    touchedAt = Math.max(touchedAt, start);
    const change = CHANGE[kind];
    const lasting = kind !== "memory" && kind !== "dark" && kind !== "shadow" || Boolean(FLAMES[name]);
    let last = 0;
    let slow = 0;
    let count = 0;
    const draw = (now: number) => {
      const raw = !change || settled || still ? 1 : Math.min(1, Math.max(0, (now - start - (CHANGE_WAIT[kind] ?? 0)) / change));
      const p = raw * raw * (3 - 2 * raw);
      if (m.canvas.width !== width || m.canvas.height !== height) {
        m.canvas.width = width;
        m.canvas.height = height;
      }
      gl.viewport(0, 0, width, height);
      gl.useProgram(program);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      if (depth) {
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, depth.texture);
      }
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, picture.texture);
      gl.uniform1i(at.T!, 0);
      gl.uniform1i(at.D!, 1);
      gl.uniform1f(at.t!, still ? 3 : (now / 1000) % 1000);
      gl.uniform1f(at.p!, p);
      gl.uniform1f(at.asp!, picture.ratio);
      gl.uniform4fv(at.L!, lights);
      gl.uniform1fv(at.M!, sun);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      paper.drawImage(m.canvas, 0, 0);
      return raw;
    };
    draw(start);
    onReady();
    if (still) return;
    const loop = (now: number) => {
      if (stopped) return;
      frame = requestAnimationFrame(loop);
      if (now - last < FRAME_MS - 4 || document.hidden || now - touchedAt > REST_MS) return;
      // The first frames pay for the loading, so they are not counted.
      if (last && now - last < 400 && ++count > 12) slow = slow * 0.95 + (now - last > 85 ? 0.05 : 0);
      last = now;
      const done = draw(now);
      if (done >= 1 && !lasting) cancelAnimationFrame(frame);
      if (slow > 0.6 && !(import.meta.env.DEV && "keepAlive" in window)) {
        tooSlow = true;
        cancelAnimationFrame(frame);
      }
    };
    frame = requestAnimationFrame(loop);
  }).catch((error: unknown) => {
    if (import.meta.env.DEV) console.error(error);
    if (!stopped) onFail();
  });
  return () => {
    stopped = true;
    cancelAnimationFrame(frame);
  };
}
