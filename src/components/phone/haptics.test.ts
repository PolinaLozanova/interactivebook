import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { haptic, hapticsEnabled, setHapticsEnabled } from "./haptics";

describe("haptics", () => {
  const vibrate = vi.fn(() => true);
  const store = new Map<string, string>();
  beforeEach(() => {
    store.clear();
    vibrate.mockClear();
    vi.stubGlobal("navigator", { vibrate });
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => void store.set(key, value),
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("is on until the reader turns it off, and stays off", () => {
    haptic("choice");
    expect(vibrate).toHaveBeenCalledTimes(1);
    setHapticsEnabled(false);
    haptic("land");
    expect(hapticsEnabled()).toBe(false);
    expect(vibrate).toHaveBeenCalledTimes(1);
  });

  it("does nothing on a device without a motor", () => {
    vi.stubGlobal("navigator", {});
    expect(() => haptic("roll")).not.toThrow();
  });
});
