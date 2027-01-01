import { useId, useRef, type ReactNode } from "react";
import { DialogCloseButton } from "./DialogCloseButton";
import { useDialogFocus } from "./useDialogFocus";
import { useBack } from "@/components/phone/useBack";
import { useSheetDrag } from "@/components/phone/useSheetDrag";

export function ParchmentDialog({
  open,
  onClose,
  returnFocus,
  title,
  kicker,
  className,
  footer,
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
  /** What the phone's Back button does here, when it is not simply closing. */
  onBack?: () => void;
  children: ReactNode;
}) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  useDialogFocus(open, onClose, returnFocus, dialogRef);
  useBack(open, onBack ?? onClose);
  useSheetDrag(dialogRef, open, onClose);

  if (!open) return null;

  return (
    <div className="combat-overlay" role="presentation" onClick={onClose}>
      <div
        ref={dialogRef}
        tabIndex={-1}
        className={["parchment-dialog", className].filter(Boolean).join(" ")}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(event) => event.stopPropagation()}
      >
        <span className="sheet-grip" aria-hidden="true" />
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
