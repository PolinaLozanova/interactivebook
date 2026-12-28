import { describe, expect, it, vi } from "vitest";
import { BACK_LEVEL, createBackStack } from "./backStack";

function setup() {
  const tasks: Array<() => void> = [];
  let entries = 1;
  const stack = createBackStack({
    push: () => { entries += 1; },
    back: () => { entries -= 1; tasks.push(() => stack.popped()); },
    later: (task) => { tasks.push(task); },
  });
  const settle = () => { while (tasks.length) tasks.shift()!(); };
  const pressBack = () => {
    if (entries === 1) return "leaves the app";
    entries -= 1;
    stack.popped();
    settle();
    return "handled";
  };
  return { stack, settle, pressBack, entries: () => entries };
}

describe("phone back button", () => {
  it("answers with the top layer and keeps the ones below for the next press", () => {
    const { stack, settle, pressBack } = setup();
    const page = vi.fn();
    stack.add(page);
    let remove = () => {};
    const sheet = vi.fn(() => remove());
    remove = stack.add(sheet);
    settle();
    expect(pressBack()).toBe("handled");
    expect(sheet).toHaveBeenCalledTimes(1);
    expect(page).not.toHaveBeenCalled();
    expect(pressBack()).toBe("handled");
    expect(page).toHaveBeenCalledTimes(1);
  });

  it("answers with the page although the book around it was added later", () => {
    const { stack } = setup();
    const page = vi.fn();
    const book = vi.fn();
    stack.add(page, BACK_LEVEL.page);
    stack.add(book, BACK_LEVEL.book);
    expect(stack.press()).toBe(true);
    expect(page).toHaveBeenCalledTimes(1);
    expect(book).not.toHaveBeenCalled();
  });

  it("lets the app close once nothing is open, however the last layer went away", () => {
    const { stack, settle, pressBack, entries } = setup();
    const remove = stack.add(() => {});
    settle();
    expect(entries()).toBe(2);
    remove();
    settle();
    expect(entries()).toBe(1);
    expect(pressBack()).toBe("leaves the app");
    expect(stack.press()).toBe(false);
  });

  it("does not touch the history when one layer replaces another at once", () => {
    const { stack, settle, entries } = setup();
    const remove = stack.add(() => {});
    settle();
    remove();
    stack.add(() => {});
    settle();
    expect(entries()).toBe(2);
  });
});
