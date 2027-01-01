/**
 * The pictures that can be collected, by part of the story; the last row is what few readers run into.
 * The rows have no names on purpose: a name would tell which roads there are.
 */
export const GALLERY: readonly (readonly string[])[] = [
  ["prologue-rider", "prologue-clasp", "s1-pro-night-fight", "s1-pro-under-bridge", "s1-pro-carts-past", "pro-child", "pro-seal", "s1-gate-map"],
  ["hut-wide", "s1-hut-cloth", "s1-a1-drink", "s1-a1-latch", "s1-a1b-second", "s1-a1c-lantern", "s1-a1-mount", "s1-a2s-roots"],
  ["s1-mill-wide", "s1-b1-porch", "s1-b1-meeting", "s1-wheel-fight", "s1-b1b-coins", "s1-b1b-bank", "s1-wet-turn", "s1-b3-rain"],
  ["s3-arr-outpost", "s3-c1a-grate", "s3-esc-key", "s3-esc-orven", "s3-c1c-pier", "s3-c2b-through", "s3-c3a-slab", "s3-c3b-archer"],
  ["out-cross", "s4-kilns-prisoner", "s4-kilns-stay", "s4-convoy-back", "s4-convoy-wind", "s4-watch-ember", "s4-watch-emptying", "s4-fight-wrist"],
  ["s5-high-cup", "s5-low-ditch", "s5-marten-chief", "s5-rescue-bolt", "s5-draught-fist", "s5-fork-roads", "s6-edge-deren", "s4-late-blade"],
  ["s6-tarp-voices", "s6-bound-coffin", "s6-willow-hide", "s6-over-side", "s6-talk-father", "s6-plan-bread", "s6-amb-ropes", "s6-burn-tarp"],
  ["s7-road-carts", "s7-entry-captives", "s7-seal-knife", "s8-rite-dusk", "s8-rite-sickle", "s8-fire-mix", "s8-st-threads", "s8-st-marten"],
  ["s1-a3b-man", "s1-a3b-fall", "s6-fall-stone", "s6-caught-collar", "s3-coffin-hit", "s5-death-mud", "s6-death-river", "s8-edeath-slabs"],
];

const ALL: ReadonlySet<string> = new Set(GALLERY.flat());
export const GALLERY_SIZE = ALL.size;

/** The clasp has a second picture after its fall; for the collection it is the same one. */
export function galleryName(picture: string): string | null {
  const name = picture.replace(/-scratched$/u, "");
  return ALL.has(name) ? name : null;
}

export function gallerySrc(name: string): string {
  return `/images/gallery/${name}.webp`;
}
