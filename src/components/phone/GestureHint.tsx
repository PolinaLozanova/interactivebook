import { useState } from "react";
import { UI } from "@/content/ui";
import { useBack } from "./useBack";

const KEY = "book_phone_hint";

function seen(): boolean {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

/** Shown over the first page once. Any touch closes it and turns nothing. */
export function GestureHint() {
  const [open, setOpen] = useState(() => !seen());
  function close() {
    try {
      localStorage.setItem(KEY, "1");
    } catch {
      /* The hint may show again; reading does not depend on it. */
    }
    setOpen(false);
  }
  useBack(open, close);
  if (!open) return null;
  return (
    <button type="button" className="phone-hint" onClick={close}>
      <span className="phone-hint-side">
        <span className="phone-hint-arrow" aria-hidden="true">‹</span>
        <strong>{UI.hintPrev}</strong>
        <span>{UI.hintPrevHow}</span>
      </span>
      <span className="phone-hint-side">
        <span className="phone-hint-arrow" aria-hidden="true">›</span>
        <strong>{UI.hintNext}</strong>
        <span>{UI.hintNextHow}</span>
      </span>
      <span className="phone-hint-foot">
        <span>{UI.hintMenu}</span>
        <span className="phone-hint-done">{UI.hintDone}</span>
      </span>
    </button>
  );
}
