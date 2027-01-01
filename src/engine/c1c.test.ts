import { readPrologue } from "./prologue_fixture";
import { UI } from "@/content/ui";
import { describe, expect, it } from "vitest";
import { CATALOG } from "@/content/items";
import { guardStatus, visibleGuardIds } from "@/content/combat";
import { KILNS_TEXT } from "@/content/kilns";
import { diaryChapters } from "./diary";
import { reduce } from "./game";
import { parseSave, serialize } from "./persistence";
import { buildStream } from "./reading";
import { createInitialState } from "./state";

function chooseAtCellar(choiceId: string) {
  let state = readPrologue();
  for (const item of CATALOG.slice(0, 6)) {
    state = reduce(state, { type: "draft", itemId: item.id, delta: 1 });
  }
  state = reduce(state, { type: "confirmLoadout" });
  for (const choice of ["choose_c", "c1", choiceId]) {
    state = reduce(state, { type: "choose", choiceId: choice });
  }
  return state;
}

function prose(state: ReturnType<typeof createInitialState>) {
  return buildStream(state).flatMap((block) => block.kind === "paragraph" ? [block.text] : []);
}

describe("C1c cellar ambush", () => {
  it("subdues one wounded guard, then commits only the facts read on this route", () => {
    const start = chooseAtCellar("c1c");
    expect(start.sceneId).toBe("c1c");
    expect(start.encounter?.guards.g1.hp).toBe(4);
    expect(visibleGuardIds(start.encounter!)).toEqual(["g1"]);
    expect(start.health).toBe(start.maxHealth);
    expect(reduce(start, { type: "encounterDeren" })).toBe(start);
    expect(reduce(start, { type: "continue" })).toBe(start);
    const dice = [0.99, 0];
    const won = reduce(start, { type: "encounterResolve", random: () => dice.shift() ?? 0 });
    expect(won.encounter?.phase).toBe("victory");
    expect(guardStatus(won.encounter!, "g1")).toBe("Обезоръжен");
    expect(won.encounter?.lastRound?.hits).toEqual([{ from: "kalian", to: "g1", amount: 4 }]);
    expect(reduce(won, { type: "continue" })).toBe(won);
    const savedWin = parseSave(JSON.stringify(serialize(won)))!.state;
    expect(savedWin.encounter).toEqual(won.encounter);
    let state = reduce(savedWin, { type: "encounterReveal" });
    expect(state.sceneId).toBe("kilns_guard");
    expect(state.health).toBe(start.health);
    expect(state.inventory).toEqual(start.inventory);
    expect(state.questItems).toEqual(start.questItems);
    expect(prose(state)).toContain("Избиваш меча от ръката му. Пазачът се свлича до стълбата, притиснал раната си.");
    expect(prose(state).filter((text) => text === KILNS_TEXT.appearFirst)).toHaveLength(1);
    expect(state.flags).not.toContain("taren_dead");
    state = reduce(state, { type: "readingProgress", sceneId: "c1c_escape", blockId: "p:8" });
    expect(state.flags).toContain("kiln_lead");
    expect(state.flags).not.toContain("taren_dead");
    state = reduce(state, { type: "readingProgress", sceneId: "kilns", blockId: "p:0" });
    expect(state.flags).toEqual(expect.arrayContaining(["taren_dead", "merik_dead", "orven_alerted_to_fugitive"]));
    const diary = diaryChapters(state).flatMap((chapter) => chapter.entries).find((entry) => entry.choiceId === "c1c");
    expect(diary?.summary).toContain("нагоре от разклона");
    expect(diary?.summary).toContain("Тарен и Мерик бяха убити");
    expect(diary?.summary).not.toContain("Бренор");
    const restored = parseSave(JSON.stringify(serialize(state)))!.state;
    expect(reduce(restored, { type: "encounterReveal" })).toEqual(restored);
    expect(reduce(restored, { type: "readingProgress", sceneId: "c1c_escape", blockId: "p:0" })).toEqual(restored);
    for (const other of ["c1a", "c1b"]) {
      expect(chooseAtCellar(other).flags).not.toContain("taren_dead");
    }
  });

  it("ends inside the cellar on defeat without applying any escape facts", () => {
    const start = { ...chooseAtCellar("c1c"), health: 3 };
    const dice = [0, 0.99];
    const lost = reduce(start, { type: "encounterResolve", random: () => dice.shift() ?? 0 });
    expect(lost.health).toBe(0);
    expect(lost.encounter?.phase).toBe("defeat");
    const revealed = reduce(parseSave(JSON.stringify(serialize(lost)))!.state, { type: "encounterReveal" });
    expect(prose(revealed)).toContain(UI.cellarLostLine);
    expect(revealed.visited).not.toContain("c1c_escape");
    expect(revealed.visited).not.toContain("kilns");
    expect(revealed.flags).not.toContain("kiln_lead");
    expect(revealed.flags).not.toContain("taren_dead");
    expect(reduce(revealed, { type: "continue" })).toBe(revealed);
  });
});
