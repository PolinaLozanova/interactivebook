import { pictureSrc } from "@/content/film";

/**
 * The painting of the cover, alive: light runs through the dead slab, the blow throws the things
 * about, then the wind and the water go on, and a finger stirs them.
 *
 * All of it is the one painting. `back` is the painting without its loose things, `things` tells
 * where each of them is, `flow` holds the way of the brush strokes, `parts` says what is water,
 * cloth and smoke, `light` how far the crack is from the heart of the slab,
 * and `cold` is `back` before the light.
 */
const DIR = "/images/cover/";
const PICTURES = ["back", "flow", "parts", "light", "", "things", "cold"].map((name) => (name ? `${DIR}${name}.webp` : pictureSrc("welcome-chaos")));

type Thing = { box: number[]; near: number; spin: number; held?: boolean };

/** The loose things, in the order of their numbers in `things`. Those in the water do not fly. */
const THINGS: Thing[] = [
  { box: [0.1639, 0.3648, 0.3458, 0.4914], near: 1.1, spin: 1 }, // the hourglass
  { box: [0.4333, 0.3578, 0.4861, 0.3859], near: 0.5, spin: 1.7 }, // a die
  { box: [0.1667, 0.5062, 0.2403, 0.5461], near: 1.2, spin: 1.7 }, // a die
  { box: [0.6194, 0.6766, 0.6903, 0.718], near: 1.3, spin: 1.7 }, // a die
  { box: [0.7417, 0.6977, 0.8181, 0.7367], near: 1.2, spin: 1.7 }, // a die
  { box: [0.3861, 0.7914, 0.4847, 0.8492], near: 2.2, spin: 1.7 }, // a die
  { box: [0.0833, 0.6828, 0.2653, 0.7609], near: 1.5, spin: 1, held: true }, // the bottle
  { box: [0.2556, 0.6219, 0.4319, 0.6937], near: 0.25, spin: 1, held: true }, // the key
  { box: [0.2917, 0.3219, 0.3375, 0.3594], near: 0.8, spin: 1 }, // glass
  { box: [0.3389, 0.3445, 0.4069, 0.4125], near: 0.9, spin: 1 }, // glass
  { box: [0.3597, 0.4266, 0.425, 0.4492], near: 0.7, spin: 1 }, // glass
  { box: [0.3639, 0.4484, 0.4069, 0.475], near: 0.7, spin: 1 }, // glass
  { box: [0.2833, 0.3523, 0.3264, 0.3711], near: 0.6, spin: 1 }, // glass
  { box: [0.1292, 0.3438, 0.1708, 0.3734], near: 0.4, spin: 1 }, // a stone
  { box: [0.075, 0.5461, 0.1306, 0.5734], near: 1, spin: 1 }, // a stone
  { box: [0.2819, 0.5602, 0.3181, 0.5883], near: 0.8, spin: 1 }, // a stone
  { box: [0.8722, 0.2961, 1.0042, 0.3742], near: 1.4, spin: 1 }, // a stone
  { box: [0.9292, 0.3688, 0.9847, 0.3945], near: 0.7, spin: 1 }, // a stone
  { box: [0.5889, 0.7453, 0.6736, 0.8031], near: 1, spin: 1 }, // a piece of the slab
];

/** Where the sparks rise from. */
const CRACK = [[0.55, 0.41], [0.63, 0.44], [0.66, 0.48], [0.68, 0.53], [0.63, 0.57], [0.58, 0.61], [0.54, 0.65], [0.78, 0.46], [0.75, 0.56]] as const;
const HEART = [0.66, 0.53] as const;

/** When the light sets out and when the slab breaks, in seconds. */
const LIGHT = 0.1;
const BREAK = 1.3;
/** Untouched for this long, the cover comes to rest and spares the battery. */
const REST = 60;
const PAINTING_ASPECT = 0.5625;

const NOISE = `float h(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){return n(p)*.6+n(p*2.1)*.28+n(p*4.3)*.12;}
`;

const BACK_VERTEX = "attribute vec2 a;varying vec2 v;void main(){v=vec2(a.x*.5+.5,.5-a.y*.5);gl_Position=vec4(a,0.,1.);}";

/** fit: the piece of the painting on the screen. T: the last touches (place, age, strength). */
const BACK_FRAGMENT = `precision highp float;
varying vec2 v;
uniform sampler2D B,F,M,X,N;uniform vec4 fit;uniform float t,lit,flow,wind,flash;uniform vec2 tilt;uniform vec4 T[4];
${NOISE}
void main(){
 vec2 u=fit.xy+v*fit.zw;vec2 asp=vec2(.5625,1.);
 for(int i=0;i<4;i++){vec4 k=T[i];if(k.z<2.5){float d=length((u-k.xy)*asp),r=k.z*.28;
  float w=exp(-pow((d-r)*22.,2.))*exp(-k.z*1.5)*k.w;u-=normalize((u-k.xy)+1e-4)*w*.035;}}
 vec3 m=texture2D(M,u).rgb;u+=tilt*(.006+m.g*.012-m.r*.004);
 m=texture2D(M,u).rgb;vec4 f=texture2D(F,u);vec2 d=(f.rg*255.-128.)/127.;float g=f.b;vec3 e=texture2D(X,u).rgb;
 float live=1.-e.g,cloth=m.g*live;
 /* Cloth waves across its folds; water, smoke and light run along their strokes. */
 vec2 wave=vec2(-d.y,d.x)*(sin(dot(u*asp,vec2(38.,24.))-t*(2.2+wind*1.5)+n(u*6.)*3.)*.6+sin(dot(u*asp,vec2(-17.,31.))-t*1.4)*.4)*cloth*(.007+wind*.007);
 vec2 p=u+wave*flow;
 float amp=(m.r*.05+m.b*.045*(1.+wind)+g*.04+cloth*.012)*mix(live,1.,step(.25,g))*flow;
 vec2 D=d*amp*vec2(1.,.5625);float a=fract(t*.32+n(u*5.)*.6),b=fract(a+.5);
 vec3 c=mix(texture2D(B,p-D*(a-.5)).rgb,texture2D(B,p-D*(b-.5)).rgb,abs(1.-2.*a));
 float on=smoothstep(0.,.12,lit*1.15-e.r),crack=smoothstep(.02,.5,g);
 float flick=.82+.4*fb(vec2(u.x*9.,u.y*14.+t*1.1))+.12*sin(t*1.9);
 c*=mix(1.,flick*1.05,crack);
 if(lit<1.)c=mix(mix(texture2D(N,p-D*(a-.5)).rgb,texture2D(N,p-D*(b-.5)).rgb,abs(1.-2.*a)),c,on);
 c+=vec3(1.,.62,.22)*exp(-length((u-vec2(.66,.55))*vec2(1.,1.5))*4.2)*flash*.9+c*crack*flash*1.6;
 gl_FragColor=vec4(c,1.);
}`;

const THING_VERTEX = `attribute vec2 a;uniform vec4 fit,box;uniform vec3 move;uniform float size;varying vec2 q;
void main(){q=mix(box.xy,box.zw,a*.5+.5);vec2 mid=(box.xy+box.zw)*.5;vec2 r=(q-mid)*vec2(.5625,1.)*size;
 float s=sin(move.z),c=cos(move.z);r=vec2(r.x*c-r.y*s,r.x*s+r.y*c)/vec2(.5625,1.);
 vec2 w=(mid+r+move.xy-fit.xy)/fit.zw;gl_Position=vec4(w.x*2.-1.,1.-w.y*2.,0.,1.);}`;

const THING_FRAGMENT = `precision highp float;varying vec2 q;uniform sampler2D C,A;uniform float id,shine;
void main(){vec3 k=texture2D(A,q).rgb;float a=k.r*step(abs(k.g*255.-id*12.),6.);gl_FragColor=vec4(texture2D(C,q).rgb*shine*a,a);}`;

const SPARK_VERTEX = `attribute vec4 a;uniform vec4 fit;uniform float unit;varying float k;
void main(){vec2 w=(a.xy-fit.xy)/fit.zw;k=a.w;gl_Position=vec4(w.x*2.-1.,1.-w.y*2.,0.,1.);gl_PointSize=a.z*unit;}`;

const SPARK_FRAGMENT = `precision mediump float;varying float k;
void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vec3(1.,.66,.26)*max(exp(-d*d*9.)+exp(-d*d*2.5)*.28-.03,0.)*k,0.);}`;

export type CoverCue = "light" | "break" | "touch" | "rest" | "move";

type Spark = { x: number; y: number; vx: number; vy: number; age: number; life: number; size: number };
type Touch = [x: number, y: number, age: number, strength: number];

const clamp = (x: number, from = 0, to = 1) => Math.min(to, Math.max(from, x));
/** Thrown out at once, then slowly back to its place. */
const thrown = (x: number) => (x <= 0 ? 0 : x < 0.16 ? 1 - (1 - x / 0.16) ** 3 : (1 - clamp((x - 0.16) / 1.5)) ** 2.4);
const easeOut = (x: number) => 1 - (1 - clamp(x)) ** 3;

function program(gl: WebGLRenderingContext, vertex: string, fragment: string) {
  const id = gl.createProgram();
  for (const [kind, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(kind);
    if (!shader) throw new Error("no shader");
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? "shader");
    gl.attachShader(id, shader);
  }
  gl.bindAttribLocation(id, 0, "a");
  gl.linkProgram(id);
  const places = new Map<string, WebGLUniformLocation | null>();
  const at = (name: string) => {
    if (!places.has(name)) places.set(name, gl.getUniformLocation(id, name));
    return places.get(name) ?? null;
  };
  return { id, at };
}

async function picture(src: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = src;
  await image.decode();
  return image;
}

/** Draws in `host` until the returned function is called. `stage` is where the finger is watched. */
export function openCover(host: HTMLElement, stage: HTMLElement, options: {
  /** The whole opening; without it the painting only goes on moving. */
  first: boolean;
  onReady: () => void;
  /** The light sets out, the slab breaks, a finger touches the painting, the painting comes to rest or moves again. */
  onCue: (cue: CoverCue) => void;
  onFail: () => void;
}): () => void {
  const canvas = document.createElement("canvas");
  let gone = false;
  let frame = 0;
  let stop = () => {};

  const fail = () => {
    if (gone) return;
    close();
    options.onFail();
  };
  const close = () => {
    gone = true;
    cancelAnimationFrame(frame);
    stop();
    canvas.remove();
  };

  const gl = canvas.getContext("webgl", { alpha: false, antialias: false, powerPreference: "low-power" });
  if (!gl) {
    queueMicrotask(fail);
    return close;
  }
  canvas.addEventListener("webglcontextlost", fail);
  stop = () => {
    canvas.removeEventListener("webglcontextlost", fail);
    gl.getExtension("WEBGL_lose_context")?.loseContext();
  };

  void Promise.all(PICTURES.map(picture)).then((pictures) => {
    if (gone) return;
    const back = program(gl, BACK_VERTEX, BACK_FRAGMENT);
    const thing = program(gl, THING_VERTEX, THING_FRAGMENT);
    const spark = program(gl, SPARK_VERTEX, SPARK_FRAGMENT);
    pictures.forEach((image, unit) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    });
    const square = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, square);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const points = gl.createBuffer();
    gl.enableVertexAttribArray(0);

    let sparks: Spark[] = [];
    let touches: Touch[] = [];
    let fit = [0, 0, 1, 1];
    let clock = 0;
    /** The time of the wind and the water; it slows down when the cover comes to rest. */
    let moving = 0;
    let last = 0;
    let rested = 0;
    let resting = false;
    let lightSet = false;
    let burst = false;
    let density = Math.min(window.devicePixelRatio || 1, 2.2);
    let slow = 0;

    const addSpark = (x: number, y: number, push: number, drift = 0) => {
      if (sparks.length < 90) {
        sparks.push({ x, y, vx: (Math.random() - 0.5) * push + drift, vy: -Math.random() * push - 0.02, age: 0,
          life: 1.2 + Math.random() * 2.6, size: 7 + Math.random() * 15 });
      }
    };

    const fromCrack = (n: number, push: number, drift = 0) => {
      const [x, y] = CRACK[n % CRACK.length]!;
      addSpark(x, y, push, drift);
    };

    let before = [9, 9];
    const onPointer = (event: PointerEvent) => {
      if (event.target instanceof Element && event.target.closest("button")) return;
      const press = event.type === "pointerdown";
      if (!press && event.buttons === 0) return;
      const box = canvas.getBoundingClientRect();
      const x = (event.clientX - box.left) / box.width;
      const y = (event.clientY - box.top) / box.height;
      if (!press && Math.hypot(x - before[0]!, y - before[1]!) < 0.07) return;
      before = [x, y];
      if (resting) options.onCue("move");
      resting = false;
      rested = 0;
      if (press) options.onCue("touch");
      const at = [fit[0]! + x * fit[2]!, fit[1]! + y * fit[3]!] as const;
      touches = [[at[0], at[1], 0, press ? 1.6 : 0.7] as Touch, ...touches].slice(0, 4);
      for (let n = 0; n < (press ? 14 : 3); n += 1) addSpark(at[0], at[1], 0.12);
    };
    stage.addEventListener("pointerdown", onPointer);
    stage.addEventListener("pointermove", onPointer);
    const release = stop;
    stop = () => {
      stage.removeEventListener("pointerdown", onPointer);
      stage.removeEventListener("pointermove", onPointer);
      release();
    };

    const draw = (now: number) => {
      frame = requestAnimationFrame(draw);
      const gap = now - last;
      if (document.hidden || rested > REST + 3) {
        last = now;
        return;
      }
      last = now;
      // A phone that cannot keep up gets fewer dots, and in the end the still painting.
      if (gap < 500 && clock > 0.3) slow = clamp(slow + (gap > 26 ? 1 : -1), 0, 60);
      if (slow >= 45) {
        if (density <= 0.8) return fail();
        density = Math.max(0.8, density * 0.75);
        slow = 0;
      }
      const step = Math.min(0.05, gap / 1000);
      clock += step;
      rested += step;
      if (rested > REST && !resting) {
        resting = true;
        options.onCue("rest");
      }
      if (options.first && !lightSet && clock > LIGHT) {
        lightSet = true;
        options.onCue("light");
      }
      const speed = clamp((REST + 3 - rested) / 3);

      const width = Math.round(host.clientWidth * density);
      const height = Math.round(host.clientHeight * density);
      if (!width || !height) return;
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      gl.viewport(0, 0, width, height);

      const { first } = options;
      const since = clock - BREAK;
      const broken = first && since > 0;
      const lit = first ? clamp((clock - LIGHT) / (BREAK - LIGHT)) ** 2 : 1;
      const flash = broken ? Math.exp(-since * 2.6) * 1.5 : 0;
      const shake = first ? (broken ? Math.exp(-since * 4) * 0.012 : lit * 0.0012) : 0;
      const flow = clamp(clock / 0.8);
      const zoom = 1.03 + (broken ? 0.045 * thrown(since) : 0);
      // The wind rises after the break, then comes in gusts.
      const gust = Math.max(0, Math.sin((clock - (first ? 2.4 : 0.8)) * 0.75)) ** 6;
      const wind = (0.35 + gust * 1.4) * flow;
      moving += step * speed * (1 + gust * 0.5);
      const t = moving;
      const tilt = [Math.sin(t * 0.31) * 0.12, Math.cos(t * 0.23) * 0.09] as const;

      const shape = width / height;
      const across = Math.min(1, shape / PAINTING_ASPECT);
      const down = Math.min(1, PAINTING_ASPECT / shape);
      // The same place as in `.cover-film`, upright and on its side.
      const middle = (shape > 1 ? 0.6 : 0.4) * (1 - down) + down / 2;
      const jolt = () => (Math.random() - 0.5) * shake;
      fit = [0.5 - across / zoom / 2 + jolt(), middle - down / zoom / 2 + jolt(), across / zoom, down / zoom];

      gl.disable(gl.BLEND);
      gl.useProgram(back.id);
      gl.bindBuffer(gl.ARRAY_BUFFER, square);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      ["B", "F", "M", "X"].forEach((name, unit) => gl.uniform1i(back.at(name), unit));
      gl.uniform1i(back.at("N"), 6);
      gl.uniform4fv(back.at("fit"), fit);
      for (const [name, value] of Object.entries({ t, lit, flow, wind, flash })) gl.uniform1f(back.at(name), value);
      gl.uniform2fv(back.at("tilt"), tilt);
      for (const touch of touches) touch[2] += step;
      gl.uniform4fv(back.at("T[0]"), [0, 1, 2, 3].flatMap((n) => touches[n] ?? [0, 0, 9, 0]));
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(thing.id);
      gl.uniform1i(thing.at("C"), 4);
      gl.uniform1i(thing.at("A"), 5);
      gl.uniform4fv(thing.at("fit"), fit);
      THINGS.forEach(({ box, near, spin, held }, index) => {
        const own = (index + 1) * 2.4 - 1.4;
        const free = held ? 0.35 : 1;
        const midX = (box[0]! + box[2]!) / 2;
        const midY = (box[1]! + box[3]!) / 2;
        let x = Math.sin(t * 0.7 + own) * 0.006 * free - wind * 0.008 * Math.sin(t * 1.7 + own) * free - tilt[0] * near * 0.011 * free;
        let y = Math.cos(t * 0.55 + own * 1.7) * 0.0055 * free - tilt[1] * near * 0.006 * free;
        let turn = Math.sin(t * 0.42 + own * 0.6) * 0.1 * free * spin + wind * 0.05 * Math.sin(t * 2.1 + own) * free;
        let size = 1;
        let shine = 1;
        // The canvas takes over from the still painting, where every thing is in its place.
        const ease = clamp(clock / 1.2);
        x *= ease; y *= ease; turn *= ease;
        if (broken && since < 3) {
          // The blow comes from the heart of the slab. The near ones fly further, and each turns once.
          const dx = (midX - HEART[0]) * PAINTING_ASPECT;
          const dy = midY - HEART[1];
          const far = Math.hypot(dx, dy);
          const out = thrown(since - far * 0.12) * free;
          const push = out * (0.05 + near * 0.035);
          x += (dx / far) * push / PAINTING_ASPECT;
          y += (dy / far) * push;
          if (!held) turn += (easeOut(since / 1.7) - 1) * Math.PI * 2 * (index % 2 ? -1 : 1);
          size = 1 + out * 0.28 * near;
          shine = 1 + flash * 0.5;
        }
        for (const [touchX, touchY, age, strength] of touches) {
          const dx = (midX - touchX) * PAINTING_ASPECT;
          const dy = midY - touchY;
          const far = Math.hypot(dx, dy) + 0.02;
          const push = Math.exp(-age * 1.4) * Math.sin(Math.min(age * 3, Math.PI)) * Math.exp(-far * 5) * strength * 0.05 * free;
          x += (dx / far) * push / PAINTING_ASPECT;
          y += (dy / far) * push;
          turn += push * 9 * (index % 2 ? -1 : 1);
        }
        gl.uniform4fv(thing.at("box"), box);
        gl.uniform3f(thing.at("move"), x, y, turn);
        gl.uniform1f(thing.at("size"), size);
        gl.uniform1f(thing.at("id"), index + 1);
        gl.uniform1f(thing.at("shine"), shine);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      });

      if (broken && !burst) {
        burst = true;
        options.onCue("break");
        for (let n = 0; n < 60; n += 1) fromCrack(n, 0.55);
      }
      if (lit > 0.6 && speed === 1 && Math.random() < step * (9 + gust * 10)) {
        fromCrack(Math.floor(Math.random() * CRACK.length), 0.09, -0.12 * wind);
      }
      const dots: number[] = [];
      sparks = sparks.filter((s) => {
        s.age += step;
        s.vx *= 1 - 1.2 * step;
        s.vy = s.vy * (1 - 1.2 * step) - 0.024 * step;
        s.x += (s.vx + Math.sin(s.age * 3 + s.size) * 0.012) * step;
        s.y += s.vy * step;
        dots.push(s.x, s.y, s.size, Math.sin(clamp(s.age / s.life) * Math.PI) * (0.7 + 0.3 * Math.sin(s.age * 17 + s.size)));
        return s.age < s.life;
      });
      if (dots.length) {
        gl.useProgram(spark.id);
        gl.bindBuffer(gl.ARRAY_BUFFER, points);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(dots), gl.DYNAMIC_DRAW);
        gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
        gl.uniform4fv(spark.at("fit"), fit);
        gl.uniform1f(spark.at("unit"), width / 390);
        gl.drawArrays(gl.POINTS, 0, dots.length / 4);
      }
      if (!canvas.isConnected) {
        host.append(canvas);
        options.onReady();
      }
    };
    last = performance.now();
    frame = requestAnimationFrame(draw);
  }).catch(fail);

  return close;
}
