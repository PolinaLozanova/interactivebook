import { useEffect, useEffectEvent, type RefObject } from "react";

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function useDialogFocus(
  open: boolean,
  onClose: () => void,
  returnFocus: HTMLElement | null,
  dialogRef: RefObject<HTMLElement | null>,
) {
  const close = useEffectEvent(onClose);

  useEffect(() => {
    if (!open) return;
    const previous =
      returnFocus ??
      (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    const dialog = dialogRef.current;
    const initialFocus = dialog?.hasAttribute("tabindex")
      ? dialog
      : dialog?.querySelector<HTMLElement>(FOCUSABLE);
    initialFocus?.focus({ preventScroll: true });

    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        close();
        return;
      }
      if (event.key !== "Tab" || !dialogRef.current) return;
      const nodes = [...dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
      if (!nodes.length) return;
      const start = nodes[0]!;
      const end = nodes[nodes.length - 1]!;
      const focusOutside = !dialogRef.current.contains(document.activeElement);
      if (event.shiftKey && (focusOutside || document.activeElement === start)) {
        event.preventDefault();
        end.focus();
      } else if (!event.shiftKey && (focusOutside || document.activeElement === end)) {
        event.preventDefault();
        start.focus();
      }
    }

    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("keydown", onKey, true);
      if (previous && document.contains(previous)) previous.focus({ preventScroll: true });
    };
  }, [open, returnFocus, dialogRef]);
}
