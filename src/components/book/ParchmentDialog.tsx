import { useId, useRef, type ReactNode } from "react";
import { DialogCloseButton } from "./DialogCloseButton";
import { CornerFlourish } from "./HeraldicShield";
import { useDialogFocus } from "./useDialogFocus";

export function ParchmentDialog({
  open,
  onClose,
  returnFocus,
  title,
  kicker,
  className,
  footer,
  children,
}: {
  open: boolean;
  onClose: () => void;
  returnFocus: HTMLElement | null;
  title: string;
  kicker?: ReactNode;
  className?: string;
  footer?: ReactNode;
  children: ReactNode;
}) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  useDialogFocus(open, onClose, returnFocus, dialogRef);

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
