import { useEffect, useId, useRef, type ReactNode } from "react";
import { UI } from "@/content/ui";
import { CornerFlourish } from "./HeraldicShield";

export function ParchmentDialog({
  open,
  onClose,
  returnFocus,
  title,
  kicker,
  children,
}: {
  open: boolean;
  onClose: () => void;
  returnFocus: HTMLElement | null;
  title: string;
  kicker?: ReactNode;
  children: ReactNode;
}) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const previous = returnFocus ?? (document.activeElement as HTMLElement | null);
    closeRef.current?.focus();
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }
      if (event.key !== "Tab" || !dialogRef.current) return;
      const focusable = [
        ...dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input, textarea, select, [tabindex]:not([tabindex="-1"])',
        ),
      ].filter((node) => !node.hasAttribute("disabled"));
      if (!focusable.length) return;
      const first = focusable[0]!;
      const last = focusable[focusable.length - 1]!;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("keydown", onKey, true);
      previous?.focus?.();
    };
  }, [open, onClose, returnFocus]);

  if (!open) return null;

  return (
    <div className="combat-overlay" role="presentation" onClick={onClose}>
      <div
        ref={dialogRef}
        className="parchment-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(event) => event.stopPropagation()}
      >
        <span className="parchment-frame" aria-hidden="true" />
        <CornerFlourish className="parchment-corner tl" />
        <CornerFlourish className="parchment-corner tr" />
        <CornerFlourish className="parchment-corner bl" />
        <CornerFlourish className="parchment-corner br" />
        <button
          ref={closeRef}
          type="button"
          className="parchment-close"
          aria-label={UI.close}
          onClick={onClose}
        >
          ×
        </button>
        <header className="parchment-head">
          <h2 id={titleId} className="parchment-title">
            {title}
          </h2>
          {kicker ? (
            <p className="parchment-kicker">
              <span className="parchment-rule" aria-hidden="true" />
              {kicker}
              <span className="parchment-rule" aria-hidden="true" />
            </p>
          ) : null}
        </header>
        <div className="parchment-body">{children}</div>
      </div>
    </div>
  );
}
