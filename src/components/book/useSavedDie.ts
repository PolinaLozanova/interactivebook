import { useEffect, useRef, useState } from "react";
import { getAudio } from "@/audio/audio";
import { haptic } from "@/components/phone/haptics";

export const DIE_TUMBLE_MS = 500;

export function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function useSavedDie(value: number | undefined, open: boolean): "idle" | "rolling" | "done" {
  const [phase, setPhase] = useState<"idle" | "rolling" | "done">("idle");
  const played = useRef<number | undefined>(undefined);

  useEffect(() => {
    if (!open) return;
    played.current = value;
    setPhase(value != null ? "done" : "idle");
  }, [open]);

  useEffect(() => {
    if (!open) return;
    if (value == null) {
      setPhase("idle");
      return;
    }
    if (played.current === value) {
      setPhase("done");
      return;
    }
    if (prefersReducedMotion()) {
      played.current = value;
      setPhase("done");
      getAudio().playEffect("diceRoll");
      haptic("land");
      return;
    }
    setPhase("rolling");
    getAudio().playEffect("diceRoll");
    haptic("roll");
    const timer = window.setTimeout(() => {
      played.current = value;
      setPhase("done");
      haptic("land");
    }, DIE_TUMBLE_MS);
    return () => window.clearTimeout(timer);
  }, [value, open]);

  return phase;
}
