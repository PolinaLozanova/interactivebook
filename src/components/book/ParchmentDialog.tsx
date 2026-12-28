import { useId, useRef, type ReactNode } from "react";
import { DialogCloseButton } from "./DialogCloseButton";
import { CornerFlourish } from "./HeraldicShield";
import { useDialogFocus } from "./useDialogFocus";
import { useFit } from "./useFit";
import { useBack } from "@/components/phone/useBack";
import { usePhone } from "@/components/phone/usePhone";
import { useSheetDrag } from "@/components/phone/useSheetDrag";

export function ParchmentDialog({
  open,
  onClose,
  returnFocus,
  title,
  kicker,
  className,
  footer,
  fit = false,
  onBack,
  children,
}: {
  open: boolean;
  onClose: () => void;
  returnFocus: HTMLElement | null;
  title: string;
  kicker?: ReactNode;
  className?: string;
  footer?: ReactNode;
  /** Shows the whole content at once, a little smaller where the screen is small. */
  fit?: boolean | "list";
  /** What the phone's Back button does here, when it is not simply closing. */
  onBack?: () => void;
  children: ReactNode;
}) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  useDialogFocus(open, onClose, returnFocus, dialogRef);
  const phone = usePhone();
  // On a phone only a fight is one screen without scrolling. The other sheets keep full-size text.
  const fight = Boolean(className?.includes("combat-dialog"));
  const fitted = phone ? fight : fit;
  useFit(dialogRef, open && fitted);
  useBack(open, onBack ?? onClose);
  // A fight is not left by a slip of the finger.
  useSheetDrag(dialogRef, open && phone && !fight, onClose);

  if (!open) return null;

  return (
    <div className="combat-overlay" role="presentation" onClick={onClose}>
      <div
        ref={dialogRef}
        tabIndex={-1}
        className={["parchment-dialog", fitted ? "is-fit" : "", className].filter(Boolean).join(" ")}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(event) => event.stopPropagation()}
      >
        {phone && !fight ? <span className="sheet-grip" aria-hidden="true" /> : null}
        <span className="parchment-frame" aria-hidden="true" />
        <CornerFlourish className="parchment-corner tl" />
        <CornerFlourish className="parchment-corner tr" />
        <CornerFlourish className="parchment-corner bl" />
        <CornerFlourish className="parchment-corner br" />
        <header className="parchment-head">
          <DialogCloseButton onClose={onClose} />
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
        {footer ? <div className="parchment-foot">{footer}</div> : null}
      </div>
    </div>
  );
}
