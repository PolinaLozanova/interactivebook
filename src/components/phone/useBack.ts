import { useEffect, useEffectEvent } from "react";
import { BACK_LEVEL, backStack } from "./backStack";

/** While `active`, the phone's Back button runs `answer`. The latest active one wins. */
export function useBack(active: boolean, answer: () => void, level: number = BACK_LEVEL.sheet): void {
  const run = useEffectEvent(answer);
  useEffect(() => {
    if (!active) return;
    return backStack().add(() => run(), level);
  }, [active, level]);
}
