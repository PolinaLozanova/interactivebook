import { useEffect, useEffectEvent, type RefObject } from "react";

const CLOSE_AT = 110;

/**
 * A sheet follows the finger down and closes past a point or on a flick. Inside a scrolled list the
 * finger scrolls as usual; only from its very top does the pull move the sheet.
 */
export function useSheetDrag(sheet: RefObject<HTMLElement | null>, enabled: boolean, onClose: () => void): void {
  const close = useEffectEvent(onClose);
  useEffect(() => {
    const node = sheet.current;
    if (!enabled || !node) return;
    let start: { x: number; y: number; at: number; scroller: HTMLElement | null } | null = null;
    let pulling = false;
    let offset = 0;

    const scrollerOf = (target: EventTarget | null) => {
      let element = target instanceof HTMLElement ? target : null;
      while (element && element !== node) {
        if (element.scrollHeight > element.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(element).overflowY)) return element;
        element = element.parentElement;
      }
      return null;
    };
    const onStart = (event: TouchEvent) => {
      const touch = event.touches[0];
      pulling = false;
      start = null;
      if (!touch || event.touches.length > 1) return;
      if (event.target instanceof Element && event.target.closest("input")) return;
      start = { x: touch.clientX, y: touch.clientY, at: event.timeStamp, scroller: scrollerOf(event.target) };
    };
    const onMove = (event: TouchEvent) => {
      const touch = event.touches[0];
      if (!start || !touch) return;
      const dx = touch.clientX - start.x;
      const dy = touch.clientY - start.y;
      if (!pulling) {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
        if (dy <= 0 || Math.abs(dx) > dy || (start.scroller && start.scroller.scrollTop > 0)) {
          start = null;
          return;
        }
        pulling = true;
      }
      if (event.cancelable) event.preventDefault();
      offset = Math.max(0, dy);
      node.style.transition = "none";
      node.style.transform = `translateY(${offset}px)`;
    };
    const onEnd = (event: TouchEvent) => {
      const from = start;
      start = null;
      if (!pulling || !from) return;
      pulling = false;
      node.style.transition = "";
      node.style.transform = "";
      const speed = offset / Math.max(1, event.timeStamp - from.at);
      if (event.type === "touchend" && (offset > CLOSE_AT || (offset > 40 && speed > 0.5))) close();
    };
    node.addEventListener("touchstart", onStart, { passive: true });
    node.addEventListener("touchmove", onMove, { passive: false });
    node.addEventListener("touchend", onEnd);
    node.addEventListener("touchcancel", onEnd);
    return () => {
      node.removeEventListener("touchstart", onStart);
      node.removeEventListener("touchmove", onMove);
      node.removeEventListener("touchend", onEnd);
      node.removeEventListener("touchcancel", onEnd);
    };
  }, [sheet, enabled]);
}
