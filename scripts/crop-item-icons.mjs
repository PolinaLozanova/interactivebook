import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const SRC = "public/images/Item-icons.png";
const OUT_DIR = "public/images/items";
const IDS = [
  "herbal_kit",
  "antidote",
  "smoke_vial",
  "fire_mix",
  "rope_hook",
  "lockpicks",
  "leg_trap",
  "steel_mirror",
  "trail_food",
  "signal_flare",
];

const meta = await sharp(SRC).metadata();
const width = meta.width ?? 0;
const height = meta.height ?? 0;
if (!width || !height) throw new Error("missing dimensions");

const cols = 5;
const rows = 2;
const cellW = Math.floor(width / cols);
const cellH = Math.floor(height / rows);
/** Keep subjects whole; trim only the seam so neighbors do not bleed. */
const insetX = 20;
const insetY = 4;
const extractW = cellW - insetX * 2;
const extractH = cellH - insetY * 2;
const size = Math.max(extractW, extractH);
const edgeScrub = 6;

fs.mkdirSync(OUT_DIR, { recursive: true });

for (let i = 0; i < IDS.length; i += 1) {
  const col = i % cols;
  const row = Math.floor(i / cols);
  const left = col * cellW + insetX;
  const top = row * cellH + insetY;
  const cell = await sharp(SRC)
    .extract({ left, top, width: extractW, height: extractH })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const { data, info } = cell;
  const br = data[0];
  const bg = data[1];
  const bb = data[2];
  const channels = info.channels;

  for (let y = 0; y < info.height; y += 1) {
    for (let x = 0; x < edgeScrub; x += 1) {
      for (const xx of [x, info.width - 1 - x]) {
        const idx = (y * info.width + xx) * channels;
        data[idx] = br;
        data[idx + 1] = bg;
        data[idx + 2] = bb;
        data[idx + 3] = 255;
      }
    }
  }

  const cellPng = await sharp(data, {
    raw: {
      width: info.width,
      height: info.height,
      channels,
    },
  })
    .png()
    .toBuffer();

  const out = path.join(OUT_DIR, `${IDS[i]}.png`);
  const padX = Math.floor((size - extractW) / 2);
  const padY = Math.floor((size - extractH) / 2);
  await sharp({
    create: {
      width: size,
      height: size,
      channels: 4,
      background: { r: br, g: bg, b: bb, alpha: 1 },
    },
  })
    .composite([{ input: cellPng, left: padX, top: padY }])
    .png()
    .toFile(out);
  console.log(out, `${extractW}x${extractH}`, "->", `${size}x${size}`);
}

console.log({ width, height, cellW, cellH, size, insetX, insetY, edgeScrub });

// Wide subjects that spill into neighbors need a dedicated rebuild.
await import("./fix-wide-icons.mjs");
