/** The left third of the page goes back. The larger rest goes on, for either thumb. */
export function tapSide(x: number, width: number): 1 | -1 {
  return x < width * 0.3 ? -1 : 1;
}

/** Where the leaf stands under the finger. Where there is nowhere to go it only gives a little. */
export function dragOffset(dx: number, width: number, open: boolean): number {
  const limited = Math.max(-width, Math.min(width, dx));
  return open ? limited : Math.sign(limited) * Math.min(28, Math.abs(limited) * 0.18);
}

/** A pull past a fifth of the page, or a quick flick, turns it. Otherwise the leaf falls back. */
export function afterDrag(dx: number, ms: number, width: number): 1 | -1 | 0 {
  const far = Math.abs(dx) > width * 0.2;
  const quick = Math.abs(dx) > 24 && Math.abs(dx) / Math.max(1, ms) > 0.35;
  if (!far && !quick) return 0;
  return dx < 0 ? 1 : -1;
}
