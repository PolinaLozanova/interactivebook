import { describe, expect, it } from "vitest";
import { CATALOG } from "@/content/items";
import { CONTENT_VERSION, SCENE_BY_ID, SCENES } from "@/content/scenes";
import { validateContent } from "./validation";
import {
  occupiedSlots,
  changeDraft,
  canConfirmLoadout,
  addItem,
  consume,
  heal,
} from "./inventory";
import { reduce } from "./game";
import { revealLinearContinuations } from "./reading";
import { createInitialState } from "./state";
import { serialize, readSave, parseSave } from "./persistence";
import { resolveAttack } from "./combat";

function playToQuestion() {
  return revealLinearContinuations(createInitialState());
}

function packSix(state: ReturnType<typeof createInitialState>) {
  let next = state;
  for (const item of CATALOG.slice(0, 6)) {
    next = reduce(next, { type: "draft", itemId: item.id, delta: 1 });
  }
  return reduce(next, { type: "confirmLoadout" });
}

describe("content", () => {
  it("has no broken scene links or unknown items", () => {
    const issues = validateContent().filter((issue) => issue.level === "error");
    expect(issues).toEqual([]);
  });

  it("loads the approved manuscript scenes", () => {
    expect(CONTENT_VERSION).toBe("2026-11-22-northern-post-armory");
    expect(SCENES).toHaveLength(56);
    expect(SCENES.map((scene) => scene.id)).toEqual(
      expect.arrayContaining(["c1", "c2", "c3", "b3a", "b3a_kilns", "b3b"]),
    );
    expect(SCENES.every((scene) => scene.kind !== "unwritten")).toBe(true);
  });

  it("keeps the cloak a question in V2 and the pass a later stage in A2", () => {
    const a2 = SCENE_BY_ID.a2?.paragraphs.join("\n") ?? "";
    const c2 = SCENE_BY_ID.c2?.paragraphs.join("\n") ?? "";
    expect(a2).toContain("— Като ги съберат при пещите, ще ги прекарат през прохода.");
    expect(a2).not.toContain("Докато дойде заповед");
    expect(c2).toContain("Дали под завивката е той, още не знаеш.");
    expect(c2).not.toContain("Командирът ме зави с него");
    const seeFace = SCENE_BY_ID.c2?.choices?.find((choice) => choice.id === "c2a");
    const askWoman = SCENE_BY_ID.c2?.choices?.find((choice) => choice.id === "c2b");
    expect(seeFace?.label).toContain("лицето на ранения");
    expect(seeFace?.unwritten).toBe(true);
    expect(seeFace?.to).toBeUndefined();
    expect(askWoman?.label).toContain("няма да видиш лицето му");
    expect(askWoman?.label).not.toContain("чий е плащът");
  });
});

describe("linear reveal", () => {
  it("opens the prologue through the last question", () => {
    const opened = playToQuestion();
    expect(opened.visited).toEqual(["prologue"]);
    expect(opened.sceneId).toBe("prologue");
    expect(opened.questItems).not.toContain("brenor_clasp");
  });

  it("assembles each exclusive route through equipment without the others", () => {
    const routes = [
      ["choose_a", "a_briefing", "a_equipment"],
      ["choose_b", "b_briefing", "b_equipment"],
      ["choose_c", "c_briefing", "c_equipment"],
    ] as const;
    for (const [choiceId, briefing, equipment] of routes) {
      let state = playToQuestion();
      state = reduce(state, { type: "choose", choiceId });
      expect(state.visited).toEqual(
        expect.arrayContaining(["prologue", briefing, equipment]),
      );
      expect(state.sceneId).toBe(equipment);
      expect(
        state.visited.some(
          (id) =>
            (id.endsWith("_briefing") || id.endsWith("_equipment")) &&
            id !== briefing &&
            id !== equipment,
        ),
      ).toBe(false);
    }
  });
});

describe("chapter 1", () => {
  it("awards the clasp once the reader reaches it, and keeps it after re-entry", () => {
    let state = createInitialState();
    expect(state.questItems).not.toContain("brenor_clasp");
    state = reduce(state, {
      type: "readingProgress",
      sceneId: "prologue",
      blockId: "p:12",
    });
    expect(state.questItems).toContain("brenor_clasp");
    const again = reduce(state, { type: "continue" });
    expect(again.questItems.filter((id) => id === "brenor_clasp")).toHaveLength(1);
  });

  it("commits only one last question and selects the matching route", () => {
    let state = playToQuestion();
    expect(state.sceneId).toBe("prologue");
    state = reduce(state, { type: "choose", choiceId: "choose_b" });
    expect(state.selectedRoute).toBe("b");
    expect(state.visited).toContain("b_briefing");
    expect(state.visited).toContain("b_equipment");
    expect(state.sceneId).toBe("b_equipment");
    const blocked = reduce(state, { type: "choose", choiceId: "choose_a" });
    expect(blocked.selectedRoute).toBe("b");
    expect(blocked.sceneId).toBe("b_equipment");
    const replay = reduce(
      { ...state, sceneId: "prologue" },
      { type: "choose", choiceId: "choose_a" },
    );
    expect(replay.selectedRoute).toBe("b");
    expect(replay.sceneId).toBe("prologue");
  });
});

describe("equipment", () => {
  it("requires exactly six items, including duplicates, then departs once", () => {
    let state = playToQuestion();
    state = reduce(state, { type: "choose", choiceId: "choose_a" });
    expect(state.visited).toContain("a_briefing");
    expect(state.visited).not.toContain("b_briefing");
    expect(state.sceneId).toBe("a_equipment");
    expect(state.questItems).toContain("fortress_map");
    expect(state.questItems).not.toContain("cooperation_order");
    for (const id of ["a_equipment", "b_equipment", "c_equipment"] as const) {
      const text = (SCENE_BY_ID[id]?.paragraphs ?? []).join("\n");
      expect(text).toContain("От тези запаси мога да ти отпусна шест неща");
      expect(text).not.toContain("Разполагаш с осем места");
      expect(text).not.toContain("Преди да продължиш, запиши");
      expect(text).not.toContain("сюжетни предмети");
      expect(SCENE_BY_ID[id]?.closingParagraphs?.[0] ?? "").toContain(
        "Подреждаш товара",
      );
    }

    state = reduce(state, { type: "draft", itemId: "herbal_kit", delta: 2 });
    state = reduce(state, { type: "draft", itemId: "antidote", delta: 2 });
    state = reduce(state, { type: "draft", itemId: "smoke_vial", delta: 1 });
    expect(canConfirmLoadout(state.draftLoadout)).toBe(false);
    state = reduce(state, { type: "draft", itemId: "smoke_vial", delta: 1 });
    expect(occupiedSlots(state.draftLoadout)).toBe(6);
    expect(canConfirmLoadout(state.draftLoadout)).toBe(true);
    const capped = changeDraft(state.draftLoadout, "herbal_kit", 1);
    expect(capped.herbal_kit).toBe(2);
    const stacked = changeDraft({}, "herbal_kit", 6);
    expect(stacked.herbal_kit).toBe(6);
    const overStack = changeDraft(stacked, "herbal_kit", 1);
    expect(overStack.herbal_kit).toBe(6);
    const extra = changeDraft(state.draftLoadout, "leg_trap", 1);
    expect(occupiedSlots(extra)).toBe(6);
    expect(canConfirmLoadout(extra)).toBe(true);

    state = reduce(state, { type: "confirmLoadout" });
    expect(state.equipmentConfirmed).toBe(true);
    expect(occupiedSlots(state.inventory)).toBe(6);
    expect(state.visited).toContain("a_arrival");
    expect(state.sceneId).toBe("a_arrival");

    const again = reduce(state, { type: "confirmLoadout" });
    expect(occupiedSlots(again.inventory)).toBe(6);
    expect(again.sceneId).toBe("a_arrival");
  });

  it("rejects five or seven selected units", () => {
    let state = playToQuestion();
    state = reduce(state, { type: "choose", choiceId: "choose_c" });
    state = reduce(state, { type: "draft", itemId: "rope_hook", delta: 1 });
    state = reduce(state, { type: "draft", itemId: "leg_trap", delta: 2 });
    state = reduce(state, { type: "draft", itemId: "signal_flare", delta: 2 });
    expect(canConfirmLoadout(state.draftLoadout)).toBe(false);
    expect(reduce(state, { type: "confirmLoadout" }).equipmentConfirmed).toBe(
      false,
    );
    state = reduce(state, { type: "draft", itemId: "fire_mix", delta: 1 });
    expect(occupiedSlots(state.draftLoadout)).toBe(6);
    expect(canConfirmLoadout(state.draftLoadout)).toBe(true);
    const seven = changeDraft(state.draftLoadout, "antidote", 1);
    expect(occupiedSlots(seven)).toBe(6);
    expect(changeDraft({}, "lockpicks", 1).lockpicks).toBe(1);
    expect(changeDraft({ lockpicks: 1 }, "lockpicks", 1).lockpicks).toBe(1);
  });

  it("takes two copies, reduces to one, returns an item, and frees a slot at 6/6", () => {
    let state = playToQuestion();
    state = reduce(state, { type: "choose", choiceId: "choose_a" });
    state = reduce(state, { type: "setDraft", itemId: "herbal_kit", qty: 2 });
    expect(state.draftLoadout.herbal_kit).toBe(2);
    state = reduce(state, { type: "draft", itemId: "herbal_kit", delta: -1 });
    expect(state.draftLoadout.herbal_kit).toBe(1);
    state = reduce(state, { type: "setDraft", itemId: "antidote", qty: 2 });
    state = reduce(state, { type: "setDraft", itemId: "smoke_vial", qty: 2 });
    state = reduce(state, { type: "setDraft", itemId: "fire_mix", qty: 1 });
    expect(occupiedSlots(state.draftLoadout)).toBe(6);
    const blocked = reduce(state, {
      type: "setDraft",
      itemId: "signal_flare",
      qty: 1,
    });
    expect(blocked.draftLoadout.signal_flare).toBeUndefined();
    state = reduce(state, { type: "setDraft", itemId: "smoke_vial", qty: 0 });
    expect(state.draftLoadout.smoke_vial).toBeUndefined();
    expect(occupiedSlots(state.draftLoadout)).toBe(4);
    state = reduce(state, { type: "setDraft", itemId: "signal_flare", qty: 2 });
    expect(occupiedSlots(state.draftLoadout)).toBe(6);
  });

  it("gives the written order only on the mill route", () => {
    let state = playToQuestion();
    state = reduce(state, { type: "choose", choiceId: "choose_b" });
    expect(state.sceneId).toBe("b_equipment");
    expect(state.questItems).toContain("cooperation_order");
  });
});

describe("route destinations", () => {
  it("opens the matching arrival after packing", () => {
    const paths = [
      ["choose_a", "a_equipment", "a_arrival"],
      ["choose_b", "b_equipment", "b_arrival"],
      ["choose_c", "c_equipment", "c_arrival"],
    ] as const;
    for (const [choiceId, equipment, destination] of paths) {
      let state = playToQuestion();
      state = reduce(state, { type: "choose", choiceId });
      expect(state.sceneId).toBe(equipment);
      state = packSix(state);
      expect(state.visited).toContain(destination);
      expect(state.sceneId).toBe(destination);
    }
  });
});

describe("approved hut and mill branches", () => {
  it("plays A1, A2 and A3 independently after the hut arrival", () => {
    for (const choiceId of ["a1", "a2", "a3"] as const) {
      let state = playToQuestion();
      state = reduce(state, { type: "choose", choiceId: "choose_a" });
      state = packSix(state);
      state = reduce(state, { type: "choose", choiceId });
      expect(state.sceneId).toBe(choiceId);
      expect(state.visited).toContain(choiceId);
      expect(
        ["a1", "a2", "a3"].filter((id) => id !== choiceId && state.visited.includes(id)),
      ).toEqual([]);
    }
  });

  it("keeps Kalian's Varden hearing in B1 and drops the stone-cross directions", () => {
    const b1 = SCENE_BY_ID.b1?.paragraphs.join("\n") ?? "";
    expect(b1).toContain(
      "Постът е бил нападнат. Един от войниците успя да се измъкне и стигна до Варден. Каза ни, че е видял как Орвен отваря страничната порта и пуска въоръжени мъже вътре.",
    );
    expect(b1).toContain("— Това ни разказа войникът. Трябва да разбера защо.");
    expect(b1).toContain("А на нас казаха, че имало крадци по пътя.");
    expect(b1).toContain("Че по пътя имало обири.");
    expect(b1).not.toContain("каруцарите каза, че постът е нападнат");
    expect(b1).toContain(
      "Същият войник каза, че вечерта преди нападението е видял Орвен тук с двама мъже в сиви плащове.",
    );
    expect(b1).toContain("Знаете ли разклона за брода?");
    expect(b1).toContain("Илина посочва разклона за брода");
    expect(b1).not.toContain("каменния кръст");
    const b2 = SCENE_BY_ID.b2?.paragraphs.join("\n") ?? "";
    expect(b2).toContain("по пътя нападали каруцари");
    expect(b2).not.toContain("постът е нападнат и цивилните");
    expect(b2).toContain("не е говорил с Орвен от няколко дни");
    const prologue = SCENE_BY_ID.prologue?.paragraphs.join("\n") ?? "";
    expect(prologue).toContain("Северният пост е нападнат");
    expect(prologue).toContain("Командир Бренор ми я даде");
    expect(prologue).toContain("Повикайте дежурния офицер");
    expect(prologue).toContain("Тогава ме пусни напред");
    expect(prologue).not.toContain("Поряза ме по ръката");
    expect(prologue).not.toContain("Стрелата ме улучи");
    expect(prologue).not.toContain("ферма");
    expect(prologue).not.toContain("Имаше ли други нападатели при решетката?");
    expect(prologue).not.toContain("Оттогава ли пътуваш?");
    expect(prologue).not.toContain("Ще тръгна по следата му");
    const arrival = SCENE_BY_ID.c_arrival?.paragraphs.join("\n") ?? "";
    expect(arrival).toContain("На каменния ръб зад решетката лежи мъж");
    const c1 = SCENE_BY_ID.c1?.paragraphs.join("\n") ?? "";
    expect(c1).toContain("склада за храна");
    expect(c1).toContain("липсващ хляб");
    expect(c1).toContain("Чуваш дрънчене на ключове.");
    expect(c1).toContain("вратата към канала");
    expect(c1).not.toContain("откритият улей на оттока");
    expect(c1).toContain("Тази сутрин го чух — казва Тарен");
    expect(c1).toContain("Кулата е от другата страна на двора");
    expect(c1).toContain("никой от тях не е отварял капака");
    expect(c1).not.toContain("пролуката на капака");
    expect(c1).not.toContain("Знаят, че двама липсваме");
    expect(c1).not.toContain("светец");
    expect(c1).not.toContain("реликва");
    expect(SCENE_BY_ID.c1?.choices?.map((choice) => choice.label)).toEqual(
      expect.arrayContaining([
        "Ще потърсиш път през двора към старата оръжейна и Алден.",
      ]),
    );
    expect(SCENE_BY_ID.c1?.choices?.map((choice) => choice.label).join("\n")).not.toContain(
      "сух изход и старата оръжейна",
    );
    expect(prologue).toContain("пореза над левия лакът");
    expect(prologue).toContain("Убих го. Конят му беше вързан наблизо");
    expect(SCENE_BY_ID.a_briefing?.paragraphs.join("\n") ?? "").toContain(
      "Подготовката на отряда вече е наредена",
    );
    expect(SCENE_BY_ID.b_briefing?.paragraphs.join("\n") ?? "").toContain(
      "Подготовката на отряда вече е наредена",
    );
    expect(SCENE_BY_ID.c_briefing?.paragraphs.join("\n") ?? "").toContain(
      "Подготовката на отряда вече е наредена",
    );
    expect(SCENE_BY_ID.a_briefing?.paragraphs.join("\n") ?? "").not.toContain(
      "Началникът ти разрешава да разузнаеш",
    );
    expect(SCENE_BY_ID.c_arrival?.paragraphs.join("\n") ?? "").toContain(
      "Спомняш си разказа на вестоносеца за нападателя при решетката",
    );
    expect(SCENE_BY_ID.c_arrival?.paragraphs.join("\n") ?? "").not.toContain(
      "Спомняш си думите на вестоносеца за човека, когото е срещнал тук",
    );
    const b3 = SCENE_BY_ID.b3?.paragraphs.join("\n") ?? "";
    expect(b3).toContain("От разклона за брода нагоре. Покрай заслона.");
    expect(b3).not.toContain("каменния кръст");
    expect(b3).not.toContain("Да не слизат към поста");
    expect(SCENE_BY_ID.b3?.choices?.map((choice) => choice.label)).toEqual([
      "Ще се измъкнеш през люка, преди Севар да се върне.",
      "Ще потърсиш нареждането от Орвен в стаята.",
    ]);
    expect(b1).toContain("осем чувала");
    expect(b1).toContain("разписка за два");
    expect(SCENE_BY_ID.b1?.choices?.map((choice) => choice.id)).toEqual([
      "b1a",
      "b1b",
      "b1c",
    ]);
    expect(SCENE_BY_ID.b1?.choices?.find((choice) => choice.id === "b1a")?.unwritten).toBe(
      false,
    );
    expect(SCENE_BY_ID.b1?.choices?.find((choice) => choice.id === "b1b")?.unwritten).toBe(
      false,
    );
    expect(SCENE_BY_ID.b1?.choices?.find((choice) => choice.id === "b1c")?.unwritten).toBe(
      false,
    );
    expect(SCENE_BY_ID.a3?.choices?.map((choice) => choice.id)).toEqual([
      "a3a",
      "a3b",
    ]);
  });

  it("plays B1, B2 and B3 independently and does not leak the other mill talks", () => {
    const talks = {
      b1: "Илина",
      b2: "Севар",
      b3: "нареждането от Орвен",
    } as const;
    for (const choiceId of ["b1", "b2", "b3"] as const) {
      let state = playToQuestion();
      state = reduce(state, { type: "choose", choiceId: "choose_b" });
      state = packSix(state);
      expect(SCENE_BY_ID.b_arrival?.paragraphs.join(" ")).not.toContain("Илина");
      state = reduce(state, { type: "choose", choiceId });
      expect(state.sceneId).toBe(choiceId);
      const text = SCENE_BY_ID[choiceId]?.paragraphs.join(" ") ?? "";
      expect(text).toContain(talks[choiceId]);
      for (const other of ["b1", "b2", "b3"] as const) {
        if (other === choiceId) continue;
        expect(state.visited).not.toContain(other);
      }
    }
  });

  it("plays C1, C2 and C3 independently after the bridge arrival", () => {
    const tells = {
      c1: "От нощта на нападението",
      c2: "кръпка от по-светла кожа",
      c3: "Листовете са изрязани",
    } as const;
    const leaks = {
      c1: ["кръпка от по-светла кожа", "Листовете са изрязани", "Подай ми торбата"],
      c2: ["От нощта на нападението", "Сержант Алден"],
      c3: ["кръпка от по-светла кожа", "Мерик"],
    } as const;
    for (const choiceId of ["c1", "c2", "c3"] as const) {
      let state = playToQuestion();
      state = reduce(state, { type: "choose", choiceId: "choose_c" });
      state = packSix(state);
      expect(state.sceneId).toBe("c_arrival");
      expect(SCENE_BY_ID.c_arrival?.choices?.every((choice) => !choice.unwritten)).toBe(
        true,
      );
      state = reduce(state, { type: "choose", choiceId });
      expect(state.sceneId).toBe(choiceId);
      const text = SCENE_BY_ID[choiceId]?.paragraphs.join(" ") ?? "";
      expect(text).toContain(tells[choiceId]);
      for (const leak of leaks[choiceId]) {
        expect(text).not.toContain(leak);
      }
      for (const other of ["c1", "c2", "c3"] as const) {
        if (other === choiceId) continue;
        expect(state.visited).not.toContain(other);
      }
      if (choiceId === "c1") {
        const opened = reduce(state, { type: "choose", choiceId: "c1a" });
        expect(opened.sceneId).toBe("c1a");
        expect(opened.decisions.some((entry) => entry.choiceId === "c1a")).toBe(
          true,
        );
      } else {
        const pending = reduce(state, {
          type: "choose",
          choiceId: `${choiceId}a`,
        });
        expect(pending.sceneId).toBe(choiceId);
        expect(
          pending.decisions.some((entry) => entry.choiceId === `${choiceId}a`),
        ).toBe(false);
      }
      expect(state.questItems).not.toContain("cooperation_order");
    }
  });

  it("does not commit pending continuations or spend items", () => {
    let state = playToQuestion();
    state = reduce(state, { type: "choose", choiceId: "choose_a" });
    state = packSix(state);
    state = reduce(state, { type: "choose", choiceId: "a1" });
    expect(state.sceneId).toBe("a1");
    const opened = reduce(state, { type: "choose", choiceId: "a1c" });
    expect(opened.sceneId).toBe("a1c");
    expect(opened.decisions.some((entry) => entry.choiceId === "a1c")).toBe(
      true,
    );
    expect(opened.inventory.smoke_vial ?? 0).toBe(state.inventory.smoke_vial ?? 0);
    const rasp = reduce(opened, { type: "choose", choiceId: "a1c_rasp" });
    expect(rasp.encounter?.branch).toBe("rasp");
    expect(occupiedSlots(rasp.inventory)).toBe(occupiedSlots(opened.inventory));
  });
});

describe("persistence", () => {
  it("restores scene, route and inventory without duplicating awards", () => {
    let state = playToQuestion();
    state = reduce(state, { type: "choose", choiceId: "choose_c" });
    state = packSix(state);
    const raw = JSON.stringify(serialize(state));
    const loaded = readSave(raw);
    expect(loaded?.sceneId).toBe("c_arrival");
    expect(loaded?.selectedRoute).toBe("c");
    expect(loaded?.equipmentConfirmed).toBe(true);
    expect(loaded?.questItems.filter((id) => id === "brenor_clasp")).toHaveLength(
      1,
    );
    expect(readSave("{not json")).toBeNull();
    const resumed = reduce(loaded!, { type: "choose", choiceId: "c1" });
    expect(resumed.sceneId).toBe("c1");
    expect(resumed.visited).not.toContain("c2");
  });

  it("does not silently load an older save schema", () => {
    const state = createInitialState();
    const raw = JSON.stringify({
      version: 2,
      savedAt: "2026-01-01T00:00:00.000Z",
      state,
    });
    expect(parseSave(raw)).toBeNull();
  });
});

describe("inventory helpers", () => {
  it("enforces capacity, consumes single-use items, and heals without exceeding max", () => {
    const first = addItem({}, "rope_hook", 8);
    expect(first.ok).toBe(true);
    const over = addItem(first.ok ? first.inventory : {}, "leg_trap", 1);
    expect(over.ok).toBe(false);

    const packed = addItem({}, "herbal_kit", 1);
    expect(packed.ok).toBe(true);
    const used = consume(packed.ok ? packed.inventory : {}, "herbal_kit");
    expect(used.ok).toBe(true);
    expect(used.ok ? occupiedSlots(used.inventory) : -1).toBe(0);
    expect(consume({}, "rope_hook").ok).toBe(false);

    expect(heal(22, 6, 24)).toBe(24);
    expect(heal(10, 4, 24)).toBe(14);
  });
});

describe("combat foundation", () => {
  it("deals two damage to the higher total and none on a tie", () => {
    const win = resolveAttack(6, 1, () => 0.99);
    expect(win.damageToEnemy).toBe(2);
    expect(win.damageToPlayer).toBe(0);
    const tie = resolveAttack(6, 6, () => 0);
    expect(tie.damageToEnemy).toBe(0);
    expect(tie.damageToPlayer).toBe(0);
  });
});
