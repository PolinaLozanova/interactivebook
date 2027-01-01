/** The name of the window in which a tablet shows the book. */
export const FRAME_NAME = "book-phone";

/** The widest a phone gets on its short side. */
const PHONE_SIDE = 500;

export function inFrame(): boolean {
  return typeof window !== "undefined" && window.parent !== window && window.name === FRAME_NAME;
}

/** Asked of the whole screen, so that neither turning it nor the keyboard changes the answer. */
export function needsColumn(): boolean {
  const side = Math.max(Math.min(window.screen.width, window.screen.height), Math.min(window.innerWidth, window.innerHeight));
  return !inFrame() && side > PHONE_SIDE;
}

/** The width of the phone page on a screen of this size. */
export function columnWidth(width: number, height: number): number {
  return Math.round(Math.min(width, height * 0.625, 740));
}

/** A wider column is a phone page seen larger, not a page with small letters and long lines. */
export function columnScale(width: number): number {
  return Math.max(1, width / 560);
}
