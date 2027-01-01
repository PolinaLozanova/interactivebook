import { useEffect, useRef, useState, type ReactNode } from "react";
import { UI } from "@/content/ui";
import { columnScale, columnWidth, FRAME_NAME, needsColumn } from "./frame";
import { canVibrate, haptic } from "./haptics";

/** What the Android shell calls in the outer page, and what the book inside asks of it. */
type Shell = {
  bookBack?: () => boolean;
  bookShown?: (shown: boolean) => void;
  bookHaptic?: typeof haptic;
  bookCanVibrate?: typeof canVibrate;
};

/**
 * The book is made for a phone. On a tablet the same page stands in a column in the middle, in a
 * window of its own, so every measure in it is the measure of a phone.
 */
export function PhoneFrame({ children }: { children: ReactNode }) {
  const [wide, setWide] = useState(needsColumn);
  // A page opened behind another one learns its size only later.
  useEffect(() => {
    if (wide) return;
    const look = () => { if (needsColumn()) setWide(true); };
    look();
    window.addEventListener("resize", look);
    return () => window.removeEventListener("resize", look);
  }, [wide]);
  return wide ? <Column /> : children;
}

function Column() {
  const frame = useRef<HTMLIFrameElement>(null);
  const [address] = useState(() => window.location.href);
  const [width, setWidth] = useState(() => columnWidth(window.innerWidth, window.innerHeight));

  // The keyboard takes from the height only. The column keeps its width then.
  useEffect(() => {
    let across = window.innerWidth;
    let tallest = window.innerHeight;
    const measure = () => {
      tallest = window.innerWidth === across ? Math.max(tallest, window.innerHeight) : window.innerHeight;
      across = window.innerWidth;
      setWidth(columnWidth(across, tallest));
    };
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  useEffect(() => {
    const shell = window as unknown as Shell;
    const inner = () => frame.current?.contentWindow as unknown as Shell | null | undefined;
    const before = { bookBack: shell.bookBack, bookShown: shell.bookShown };
    shell.bookBack = () => inner()?.bookBack?.() ?? false;
    shell.bookShown = (shown) => inner()?.bookShown?.(shown);
    shell.bookHaptic = haptic;
    shell.bookCanVibrate = canVibrate;
    return () => {
      Object.assign(shell, before);
      delete shell.bookHaptic;
      delete shell.bookCanVibrate;
    };
  }, []);

  const scale = columnScale(width);
  return (
    <div className="phone-column">
      <iframe ref={frame} name={FRAME_NAME} src={address} title={UI.title} allow="autoplay" style={{ width: width / scale, height: `${100 / scale}dvh`, transform: `scale(${scale})` }}
        onLoad={() => frame.current?.contentWindow?.focus()} />
    </div>
  );
}
