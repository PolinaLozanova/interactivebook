import { useEffect, useState } from "react";

const face = () => 1 + Math.floor(Math.random() * 6);

/** Changing faces while a die is in the air. They mean nothing; the engine has already rolled. */
export function useTumble(rolling: boolean): number {
  const [value, setValue] = useState(6);
  useEffect(() => {
    if (!rolling) return;
    const id = window.setInterval(() => setValue(face()), 85);
    return () => window.clearInterval(id);
  }, [rolling]);
  return value;
}
