import { spawnSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// Overwrites public/audio with sine placeholders. Real files live there now.
if (process.env.PLACEHOLDER_AUDIO !== "1") {
  console.error("Refusing to overwrite public/audio. Set PLACEHOLDER_AUDIO=1 to regenerate the sine placeholders.");
  process.exit(1);
}

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "public", "audio");
mkdirSync(out, { recursive: true });

const require = createRequire(join(root, "package.json"));
let ffmpeg = process.env.FFMPEG;
if (!ffmpeg) {
  try {
    ffmpeg = require("ffmpeg-static");
  } catch {
    console.error("Set FFMPEG to an ffmpeg binary, or install ffmpeg-static.");
    process.exit(1);
  }
}
if (!ffmpeg) {
  console.error("ffmpeg is missing");
  process.exit(1);
}

const clips = [
  ["ambient", "sine=frequency=220.5:sample_rate=44100:duration=4", "0.18"],
  ["choice-click", "sine=frequency=880:sample_rate=44100:duration=0.08", "0.22"],
  ["choice-locked", "sine=frequency=110.25:sample_rate=44100:duration=0.16", "0.16"],
  ["page-turn", "sine=frequency=330:sample_rate=44100:duration=0.18", "0.16"],
  ["dice-roll", "sine=frequency=520:sample_rate=44100:duration=0.22", "0.2"],
  ["hit", "sine=frequency=90:sample_rate=44100:duration=0.1", "0.28"],
  ["item-pick", "sine=frequency=1320:sample_rate=44100:duration=0.09", "0.2"],
];

function run(args) {
  const result = spawnSync(ffmpeg, args, { stdio: "inherit" });
  if (result.status !== 0) process.exit(result.status ?? 1);
}

for (const [name, source, volume] of clips) {
  const filters =
    name === "ambient"
      ? `volume=${volume}`
      : `volume=${volume},afade=t=in:st=0:d=0.008,afade=t=out:st=0.03:d=0.05`;
  run([
    "-y",
    "-f",
    "lavfi",
    "-i",
    source,
    "-af",
    filters,
    "-c:a",
    "libvorbis",
    "-q:a",
    "2",
    join(out, `${name}.ogg`),
  ]);
  run(["-y", "-i", join(out, `${name}.ogg`), "-c:a", "aac", "-b:a", "64k", join(out, `${name}.m4a`)]);
  run(["-y", "-i", join(out, `${name}.ogg`), "-c:a", "libmp3lame", "-q:a", "7", join(out, `${name}.mp3`)]);
}
