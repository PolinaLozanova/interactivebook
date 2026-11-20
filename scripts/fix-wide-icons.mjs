import path from "node:path";
import { createRequire } from "node:module";

const sharp = createRequire(import.meta.url)("sharp");

const SRC = "public/images/Item-icons.png";
const OUT = "public/images/items";
const meta = await sharp(SRC).metadata();
const cellW = Math.floor((meta.width ?? 0) / 5);
const cellH = Math.floor((meta.height ?? 0) / 2);

function nearBg(r, g, b, br, bg, bb, tol = 14) {
  return (
    Math.abs(r - br) <= tol &&
    Math.abs(g - bg) <= tol &&
    Math.abs(b - bb) <= tol
  );
}

function isTeal(r, g, b) {
  return b > r + 18 && g > r + 8 && b > 110;
}

function isOrangeFire(r, g, b) {
  return r > 145 && r > g + 25 && r > b + 45 && g > 55;
}

async function buildWideItem(fileName, extract, clean) {
  const { data, info } = await sharp(SRC)
    .extract(extract)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const br = data[0];
  const bg = data[1];
  const bb = data[2];
  const ch = info.channels;
  clean(data, info.width, info.height, ch, br, bg, bb);

  const pad = 40;
  const W = info.width + pad * 2;
  const H = info.height;
  const buf = Buffer.alloc(W * H * 4);
  for (let i = 0; i < W * H; i += 1) {
    buf[i * 4] = br;
    buf[i * 4 + 1] = bg;
    buf[i * 4 + 2] = bb;
    buf[i * 4 + 3] = 255;
  }
  for (let y = 0; y < info.height; y += 1) {
    for (let x = 0; x < info.width; x += 1) {
      const si = (y * info.width + x) * ch;
      const di = (y * W + (x + pad)) * 4;
      buf[di] = data[si];
      buf[di + 1] = data[si + 1];
      buf[di + 2] = data[si + 2];
      buf[di + 3] = 255;
    }
  }

  const fg = (x, y) => {
    if (x < 0 || y < 0 || x >= W || y >= H) return false;
    const i = (y * W + x) * 4;
    return !nearBg(buf[i], buf[i + 1], buf[i + 2], br, bg, bb, 14);
  };
  const get = (x, y) => {
    x = Math.max(0, Math.min(W - 1, x));
    y = Math.max(0, Math.min(H - 1, y));
    const i = (y * W + x) * 4;
    return [buf[i], buf[i + 1], buf[i + 2]];
  };
  const set = (x, y, r, g, b) => {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const i = (y * W + x) * 4;
    buf[i] = r;
    buf[i + 1] = g;
    buf[i + 2] = b;
    buf[i + 3] = 255;
  };

  let minX = W;
  let maxX = -1;
  for (let y = 0; y < H; y += 1) {
    for (let x = 0; x < W; x += 1) {
      if (!fg(x, y)) continue;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
    }
  }

  const expand = 16;
  for (const [edge, dir] of [
    [minX, -1],
    [maxX, 1],
  ]) {
    const runs = [];
    let start = null;
    for (let y = 0; y <= H; y += 1) {
      const on = y < H && fg(edge, y);
      if (on && start == null) start = y;
      if (!on && start != null) {
        runs.push([start, y - 1]);
        start = null;
      }
    }
    for (const [y0, y1] of runs) {
      if (y1 - y0 < 10) continue;
      const mid = (y0 + y1) / 2;
      const half = Math.max(1, (y1 - y0) / 2);
      for (let y = y0; y <= y1; y += 1) {
        const t = Math.max(0, 1 - Math.abs(y - mid) / half);
        const depth = Math.round(expand * t ** 1.6);
        for (let k = 1; k <= depth; k += 1) {
          const [r, g, b] = get(edge - dir * Math.min(4, k), y);
          const fade = 1 - (k / depth) * 0.3;
          set(
            edge + dir * k,
            y,
            Math.round(r * fade + br * (1 - fade)),
            Math.round(g * fade + bg * (1 - fade)),
            Math.round(b * fade + bb * (1 - fade)),
          );
        }
      }
    }
  }

  for (let y = 0; y < H; y += 1) {
    for (const [x0, x1] of [
      [0, 8],
      [W - 9, W - 1],
    ]) {
      for (let x = x0; x <= x1; x += 1) {
        if (!fg(x, y)) continue;
        let neighbors = 0;
        for (let dy = -2; dy <= 2; dy += 1) {
          for (let dx = -2; dx <= 2; dx += 1) {
            if (fg(x + dx, y + dy)) neighbors += 1;
          }
        }
        if (neighbors < 8) set(x, y, br, bg, bb);
      }
    }
  }

  minX = W;
  maxX = -1;
  let minY = H;
  let maxY = -1;
  for (let y = 0; y < H; y += 1) {
    for (let x = 0; x < W; x += 1) {
      if (!fg(x, y)) continue;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  const m = 30;
  minX = Math.max(0, minX - m);
  minY = Math.max(0, minY - m);
  maxX = Math.min(W - 1, maxX + m);
  maxY = Math.min(H - 1, maxY + m);
  const cw = maxX - minX + 1;
  const cHeight = maxY - minY + 1;
  const size = 512;
  const cropped = await sharp(buf, {
    raw: { width: W, height: H, channels: 4 },
  })
    .extract({ left: minX, top: minY, width: cw, height: cHeight })
    .resize({
      width: Math.round(size * 0.8),
      height: Math.round(size * 0.8),
      fit: "inside",
      kernel: "lanczos3",
    })
    .png()
    .toBuffer();
  const resized = await sharp(cropped).metadata();
  const left = Math.floor((size - (resized.width ?? 0)) / 2);
  const top = Math.floor((size - (resized.height ?? 0)) / 2);
  await sharp({
    create: {
      width: size,
      height: size,
      channels: 4,
      background: { r: br, g: bg, b: bb, alpha: 1 },
    },
  })
    .composite([{ input: cropped, left, top }])
    .png()
    .toFile(path.join(OUT, fileName));
  console.log("saved", fileName);
}

await buildWideItem(
  "herbal_kit.png",
  {
    left: 0,
    top: 0,
    width: Math.min(cellW + 56, meta.width ?? 0),
    height: cellH,
  },
  (data, w, h, ch, br, bg, bb) => {
    for (let y = 0; y < h; y += 1) {
      for (let x = cellW; x < w; x += 1) {
        const i = (y * w + x) * ch;
        if (isTeal(data[i], data[i + 1], data[i + 2])) {
          data[i] = br;
          data[i + 1] = bg;
          data[i + 2] = bb;
          data[i + 3] = 255;
        }
      }
    }
  },
);

const overlapL = 64;
const ropeLeft = Math.max(0, 4 * cellW - overlapL);
await buildWideItem(
  "rope_hook.png",
  {
    left: ropeLeft,
    top: 0,
    width: (meta.width ?? 0) - ropeLeft,
    height: cellH,
  },
  (data, w, h, ch, br, bg, bb) => {
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < overlapL; x += 1) {
        const i = (y * w + x) * ch;
        if (isOrangeFire(data[i], data[i + 1], data[i + 2])) {
          data[i] = br;
          data[i + 1] = bg;
          data[i + 2] = bb;
          data[i + 3] = 255;
        }
      }
    }
  },
);
