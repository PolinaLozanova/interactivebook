import { rollOn } from "./prologue_fixture";
import { readPrologue, readToTheGate, PROLOGUE_SCENES } from "./prologue_fixture";
import { legacyRouteFixture } from "./legacy_route_fixture";
import { describe, expect, it } from "vitest";
import { applyCast } from "@/content/cast";
import approvedPrologue from "../../docs/Prolog_obsht_razkaz_i_Cursor_2026-11-22.md?raw";
import { kilnsParagraphs } from "@/content/kilns";
import { CATALOG, QUEST_BY_ID } from "@/content/items";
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
import { buildStream, revealLinearContinuations } from "./reading";
import { createInitialState } from "./state";
import { serialize, readSave, parseSave } from "./persistence";
import { resolveAttack } from "./combat";

function playToPreparation() {
  return readPrologue();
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
    expect(CONTENT_VERSION).toBe("2027-01-02-captive");
    expect(SCENES).toHaveLength(241);
    expect(SCENES.map((scene) => scene.id)).toEqual(
      expect.arrayContaining(["c1", "c2", "c3", "b3_accounts", "b3a_follow_cart", "b3b_rework"]),
    );
    expect(SCENES.every((scene) => scene.kind !== "unwritten")).toBe(true);
  });

  it("introduces Ilina after Sevar says what he saw and rejects retired B2 saves", () => {
    const opening = (SCENE_BY_ID.b2_sevar?.paragraphs ?? []).map(applyCast);
    expect(opening).toContain("— Искам да попитам за капитан Орвен. От Варден съм. Казвам се Калиан.");
    expect(opening.find((line) => line.includes("Илина"))).toContain("Илина ме помоли");
    const saved = serialize({
      ...createInitialState(),
      sceneId: "kilns",
      selectedRoute: "b",
      visited: ["prologue", "b_arrival", "b2", "b2a", "kilns"],
      decisions: [
        { sceneId: "b_arrival", choiceId: "b2" },
        { sceneId: "b2", choiceId: "b2a" },
      ],
      questItems: ["cooperation_order", "mill_envoy_note"],
    });

    const restored = parseSave(JSON.stringify(saved));
    expect(restored).toBeNull();
  });

  it("does not load the retired mill scenes or their quest items", () => {
    const retired = ["b1", "b2", "b3", "b1a", "b1b", "b1b_strike", "b1b_wait", "b1b_smoke", "b1c", "b2a", "b2b", "b3a", "b3a_kilns", "b3b"];
    for (const id of retired) expect(SCENE_BY_ID[id]).toBeUndefined();
    for (const id of ["mill_receipt", "mill_waybill", "mill_orven_order", "mill_envoy_note"]) expect(QUEST_BY_ID[id]).toBeUndefined();
  });

  it("keeps the wounded man unnamed in V2 and the cart from the kilns awaited in A2", () => {
    const a2 = SCENE_BY_ID.a2?.paragraphs.join("\n") ?? "";
    const c2 = SCENE_BY_ID.c2?.paragraphs.join("\n") ?? "";
    expect(a2).toContain("— От пещите да бяха пратили някого досега.");
    expect(a2).not.toContain("Докато дойде заповед");
    expect(c2).toContain("го извадихте изпод кулата");
    expect(c2).not.toMatch(/Бренор|жрец|каменната врата|Белите ръкавици/i);
    const approachInfirmary = SCENE_BY_ID.c2?.choices?.find((choice) => choice.id === "c2a");
    const askWoman = SCENE_BY_ID.c2?.choices?.find((choice) => choice.id === "c2b");
    expect(approachInfirmary?.label).toContain("за да разпиташ човека, когото са извадили изпод кулата");
    expect(approachInfirmary?.unwritten).toBe(false);
    expect(approachInfirmary?.to).toBe("c2a");
    expect(askWoman?.label).toContain("ще я заговориш насаме");
    expect(askWoman?.label).not.toContain("чий е плащът");
  });
});

describe("common prologue", () => {
  it("reads one testimony and opens one preparation without a final question", () => {
    const state = playToPreparation();
    expect(state.visited).toEqual(PROLOGUE_SCENES);
    expect(state.sceneId).toBe("prologue_equipment");
    expect(state.selectedRoute).toBeNull();
    expect(state.decisions).toEqual([
      { sceneId: "prologue", choiceId: "spar_tell" },
      { sceneId: "prologue_rider", choiceId: "ask_brenor" },
      { sceneId: "prologue_apron", choiceId: "apron_ask" },
    ]);
    expect(state.flags).toEqual(["story_roll:prologue_clasp:6"]);
    const stream = buildStream(state);
    expect(stream.filter((block) => block.kind === "equipment")).toHaveLength(1);
    expect(stream.filter((block) => block.kind === "choices").map((block) => block.sceneId)).toEqual(["prologue", "prologue_rider", "prologue_apron"]);
    expect(stream.some((block) => block.kind === "paragraph" && block.text === "Поглеждаш картата.")).toBe(false);
    // The small choice and the roll at the gate (30 December) sit inside the approved text. So does the man in the apron (31 December).
    const later = ["Младежът разтрива рамото", "— И как да стоя", "Навън скърцат вериги."];
    // 1 January: two talks about the stableman, before the messenger speaks and after he dies.
    const talk = [...SCENE_BY_ID.prologue_news!.paragraphs.slice(1, 9), ...SCENE_BY_ID.prologue_news!.paragraphs.slice(41, 58)].map(applyCast);
    const prose = stream.flatMap((block) => block.kind === "paragraph" && !block.sceneId.startsWith("prologue_apron") && block.sceneId !== "prologue_spar_told" &&
      !later.some((start) => block.text.startsWith(start)) && !talk.includes(block.text) &&
      !["Как ще постъпиш?", "— Последно го видях…", "Закопчалката се изплъзва от плата.", "Свиваш пръсти навреме и я задържаш."].includes(block.text)
      ? [block.text.replace("— А Бренор? Жив ли е?", "— А Бренор?").replace("Раненият се закашля", "Мъжът се закашля").replace("Двамата войници внасят ранения вестоносец в лечебницата и го слагат на леглото. Докато", "Настаняват го до лечебницата. Докато")] : []);
    const approved = approvedPrologue.split("## Готов сюжетен текст")[1]!
      .split("## Граници и приемственост")[0]!.trim().split(/\r?\n\s*\r?\n/);
    const clasp = prose.findIndex((line) => line === approved[0]);
    expect(clasp).toBe(12);
    const end = prose.findIndex((line) => line === approved.at(-1));
    // 30 December: the clasp waits on the table, and the voice behind the door is told more plainly.
    const same = (line: string) => !/^(— Носи вест от Северния|Отваря вратата и нарежда|— С това можеш да поискаш|Оставаш със закопчалката|Семейството ти загина|Бренор те отгледа|Вземаш закопчалката)/.test(line);
    expect(prose.slice(clasp, end + 1).filter(same)).toEqual(approved.filter(same));
    expect(prose.filter((line) => line.includes("Мъжът издъхва."))).toHaveLength(1);
    expect(prose.join("\n")).toContain("Оттам видях двете каруци да отбиват по стария горски път при каменния стълб.");
    expect(prose.join("\n")).not.toContain("Остава ти време само за един въпрос");
    for (const choiceId of ["choose_a", "choose_b", "choose_c"]) {
      expect(reduce(state, { type: "choose", choiceId })).toEqual(state);
    }
  });

  it("awards the clasp once the reader reaches it, and keeps it after re-entry", () => {
    let state = readToTheGate();
    expect(state.questItems).not.toContain("brenor_clasp");
    state = reduce(state, {
      type: "readingProgress",
      sceneId: "prologue_rider",
      blockId: "p:8",
    });
    expect(state.questItems).toContain("brenor_clasp");
    const again = reduce(state, { type: "continue" });
    expect(again.questItems.filter((id) => id === "brenor_clasp")).toHaveLength(1);
  });
});

describe("equipment", () => {
  it("requires exactly six items, including duplicates, then departs once", () => {
    let state = playToPreparation();
    expect(state.sceneId).toBe("prologue_equipment");
    for (const id of ["prologue_equipment", "a_equipment", "b_equipment", "c_equipment"] as const) {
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
    expect(state.visited).toEqual(PROLOGUE_SCENES);
    expect(state.sceneId).toBe("prologue_equipment");
    expect(state.selectedRoute).toBeNull();

    const packed = buildStream(state);
    expect(packed.at(-3)).toMatchObject({
      kind: "paragraph",
      sceneId: "prologue_equipment",
      text: "Поглеждаш картата.",
    });
    expect(packed.at(-2)).toMatchObject({ kind: "paragraph", text: "Накъде ще тръгнеш?" });
    expect(packed.at(-1)).toMatchObject({ kind: "choices", sceneId: "prologue_equipment" });
    expect(reduce(state, { type: "advance" })).toEqual(state);
    const again = reduce(state, { type: "confirmLoadout" });
    expect(occupiedSlots(again.inventory)).toBe(6);
    expect(again.sceneId).toBe("prologue_equipment");
  });

  it("rejects five or seven selected units", () => {
    let state = playToPreparation();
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
    let state = playToPreparation();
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

  it("records the shared knowledge and three plot items once", () => {
    const state = playToPreparation();
    const read = reduce(state, { type: "readingProgress", sceneId: "prologue_equipment", blockId: "p:0" });
    expect([...read.questItems].sort()).toEqual(["brenor_clasp", "cooperation_order", "fortress_map"]);
    expect(read.flags).toEqual(expect.arrayContaining(["brenor_seen_bound", "orven_named", "knows_third_arch"]));
    const reread = reduce(read, { type: "readingProgress", sceneId: "prologue_equipment", blockId: "p:0" });
    expect(reread.questItems).toEqual(read.questItems);
    expect(reread.flags).toEqual(read.flags);
  });
});

describe("route destinations", () => {
  it.each([
    ["a", "По стария горски път. Ще тръгнеш по следите на Бренор."],
    ["b", "Към старата мелница. Ще провериш срещата на Орвен с двамата мъже в сиви плащове."],
    ["c", "Към Северния пост. Ще потърсиш оцелели, за да разбереш кои са нападателите и какво са искали."],
  ])("opens only route %s from the packed prologue", (route, label) => {
    const choiceId = `choose_${route}`;
    const packed = packSix(playToPreparation());
    expect(
      applyCast(
        SCENE_BY_ID[packed.sceneId]?.choices?.find((choice) => choice.id === choiceId)?.label ?? "",
      ),
    ).toBe(label);
    const chosen = reduce(packed, { type: "choose", choiceId });
    expect(chosen.selectedRoute).toBe(route);
    expect(chosen.sceneId).toBe(`${route}_arrival`);
    expect(chosen.visited).toEqual([...PROLOGUE_SCENES, `${route}_arrival`]);
    const journey = buildStream(chosen).filter(
      (block) => block.kind === "paragraph" && block.text.includes("Привечер спираш да напоиш коня"),
    );
    expect(journey).toHaveLength(1);
    expect(journey[0]?.sceneId).toBe(`${route}_arrival`);
    expect(chosen.inventory).toEqual(packed.inventory);
    expect(chosen.questItems).toEqual(packed.questItems);
    expect(chosen.flags).toEqual(packed.flags);
  });

  it("opens the matching arrival after packing", () => {
    const paths = [
      ["choose_a", "a_equipment", "a_arrival"],
      ["choose_b", "b_equipment", "b_arrival"],
      ["choose_c", "c_equipment", "c_arrival"],
    ] as const;
    for (const [choiceId, equipment, destination] of paths) {
      let state = legacyRouteFixture(choiceId);
      expect(state.sceneId).toBe(equipment);
      state = packSix(state);
      expect(state.visited).toContain(destination);
      expect(state.sceneId).toBe(destination);
      const journey = buildStream(state).filter(
        (block) => block.kind === "paragraph" && block.text.includes("Привечер спираш да напоиш коня"),
      );
      expect(journey).toHaveLength(1);
      expect(journey[0]?.sceneId).toBe(equipment);
    }
  });
});

describe("approved hut and mill branches", () => {
  it("plays A1, A2 and A3 independently after the hut arrival", () => {
    for (const choiceId of ["a1", "a2", "a3"] as const) {
      let state = legacyRouteFixture("choose_a");
      state = packSix(state);
      state = reduce(state, { type: "choose", choiceId });
      expect(state.sceneId).toBe(choiceId);
      expect(state.visited).toContain(choiceId);
      expect(
        ["a1", "a2", "a3"].filter((id) => id !== choiceId && state.visited.includes(id)),
      ).toEqual([]);
    }
  });



  it("keeps the approved prologue and post hearing isolated", () => {
    const prologue = applyCast([...SCENE_BY_ID.prologue_rider!.paragraphs, ...SCENE_BY_ID.prologue_news!.paragraphs].join("\n"));
    expect(prologue).toContain("Северният пост е нападнат");
    expect(prologue).toContain("Командир Бренор ми я даде");
    expect(prologue).toContain("да повика дежурния офицер");
    expect(prologue).toContain("Аз ще тръгна преди тях.");
    expect(prologue).not.toContain("Поряза ме по ръката");
    expect(prologue).not.toContain("Стрелата ме улучи");
    expect(prologue).not.toContain("ферма");
    expect(prologue).not.toContain("Имаше ли други нападатели при решетката?");
    expect(prologue).not.toContain("Оттогава ли пътуваш?");
    expect(prologue).not.toContain("Ще тръгна по следата му");
    const arrival = applyCast(SCENE_BY_ID.c_arrival?.paragraphs.join("\n") ?? "");
    expect(arrival).toContain("На каменния ръб зад решетката лежи мъж");
    expect(arrival).toContain("Пленникът в кулата още ли мълчи?");
    expect(arrival).not.toContain("Сержант Алден");
    const c1 = applyCast(SCENE_BY_ID.c1?.paragraphs.join("\n") ?? "");
    expect(c1).toContain("склада за храна");
    expect(c1).toContain("липсващ хляб");
    expect(c1).toContain("Чуваш дрънчене на ключове.");
    expect(c1).toContain("вратата към канала");
    expect(c1).not.toContain("откритият улей на оттока");
    expect(c1).toContain("Тази сутрин го чух — казва Тарен");
    expect(c1).toContain("Кулата е от другата страна на двора");
    expect(c1).toContain("Знаеш ли кого държат в кулата?");
    expect(c1).toContain("никой от тях не е отварял капака");
    expect(c1).not.toContain("пролуката на капака");
    expect(c1).not.toContain("Знаят, че двама липсваме");
    expect(c1).not.toContain("светец");
    expect(c1).not.toContain("реликва");
    expect(SCENE_BY_ID.c1?.choices?.map((choice) => applyCast(choice.label))).toEqual(
      expect.arrayContaining([
        "Ще потърсиш път през двора към старата оръжейна и Алден.",
      ]),
    );
    expect(SCENE_BY_ID.c1?.choices?.map((choice) => applyCast(choice.label)).join("\n")).not.toContain(
      "сух изход и старата оръжейна",
    );
    expect(prologue).toContain("пореза над левия му лакът");
    expect(prologue).toMatch(/успях да го убия. Изкачих се по брега. Оттам видях двете каруци .*? После взех коня му/);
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
  });

  it("plays B1, B2 and B3 independently and does not leak the other mill talks", () => {
    const talks = {
      b1: "Илина",
      b2: "Севар",
      b3: "Севар, кога ще дойдат за овеса?",
    } as const;
    const destinations = { b1: "b1_ilina", b2: "b2_sevar", b3: "b3_accounts" } as const;
    for (const choiceId of ["b1", "b2", "b3"] as const) {
      let state = legacyRouteFixture("choose_b");
      state = packSix(state);
      expect(applyCast(SCENE_BY_ID.b_arrival?.paragraphs.join(" ") ?? "")).not.toContain("Илина");
      state = reduce(state, { type: "choose", choiceId });
      expect(state.sceneId).toBe(destinations[choiceId]);
      const text = applyCast(SCENE_BY_ID[state.sceneId]?.paragraphs.join(" ") ?? "");
      expect(text).toContain(talks[choiceId]);
      for (const other of ["b1", "b2", "b3"] as const) {
        if (other === choiceId) continue;
        expect(state.visited).not.toContain(destinations[other]);
      }
    }
  });

  it("plays C1, C2 and C3 independently after the bridge arrival", () => {
    const tells = {
      c1: "От нощта на нападението",
      c2: "го извадихте изпод кулата",
      c3: "Аз слизам под кулата",
    } as const;
    const leaks = {
      c1: ["го извадихте изпод кулата", "Листовете са изрязани", "Подай ми торбата"],
      c2: ["От нощта на нападението", "Сержант Алден", "кръпка от по-светла кожа"],
      c3: ["го извадихте изпод кулата", "Мерик", "каруца", "Алден", "книгата"],
    } as const;
    for (const choiceId of ["c1", "c2", "c3"] as const) {
      let state = legacyRouteFixture("choose_c");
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
      } else if (choiceId === "c3") {
        expect(SCENE_BY_ID.c3?.choices?.map(({ id, unwritten }) => [id, unwritten])).toEqual([
          ["c3a", false], ["c3b", false],
        ]);
        const delivery = reduce(state, { type: "choose", choiceId: "c3b" });
        expect(SCENE_BY_ID.c3b?.paragraphs[1]).toBe("— Карайте каруцата до склада!");
        expect(delivery.visited.slice(-5)).toEqual(["c3b", "c3b_armory", "c3b_escape", "kilns", "kilns_guard"]);
        const deliveryAtKilns = kilnsParagraphs(delivery).join(" ");
        expect(deliveryAtKilns).toContain("Варден вече знае за нападението");
        expect(deliveryAtKilns).not.toContain("Ако стигне до Варден");
        const savedDelivery = parseSave(JSON.stringify(serialize(delivery)))!.state;
        expect(savedDelivery.visited).toEqual(delivery.visited);
        const armory = reduce(savedDelivery, {
          type: "readingProgress", sceneId: "c3b_armory", blockId: "p:0",
        });
        expect(armory.confiscatedInventory).toEqual(state.inventory);
        expect(armory.inventory).toEqual({});
        const escaped = reduce(armory, {
          type: "readingProgress", sceneId: "c3b_escape", blockId: "p:3",
        });
        expect(escaped.inventory).toEqual(state.inventory);
        expect(escaped.confiscatedInventory).toEqual({});
        const tower = reduce(state, { type: "choose", choiceId: "c3a" });
        expect(tower.sceneId).toBe("c3a");
        const captured = rollOn(reduce(tower, {
          type: "choose",
          choiceId: "c3a_wait",
        }));
        expect(captured.sceneId).toBe("c2c_cell");
        expect(captured.visited.slice(-4)).toEqual(["c3a_wait", "c3a_fight", "c3a_lost", "c2c_cell"]);
        const resumed = parseSave(JSON.stringify(serialize(captured)))!.state;
        const capturedText = buildStream(resumed).flatMap((block) =>
          block.kind === "paragraph" ? [block.text] : []).join(" ");
        expect(capturedText).toContain("Като го доведоха, Орвен се сети откъде го познава.");
        expect(capturedText).not.toContain("Като го докараха, Орвен го позна.");
        const oldWait = {
          ...captured,
          visited: [...state.visited, "c3b", "c2c_cell"],
          decisions: [...state.decisions, { sceneId: "c3", choiceId: "c3b" }],
        };
        const migrated = parseSave(JSON.stringify({
          ...serialize(oldWait), contentVersion: "2026-11-25-shared-cell",
        }))!.state;
        expect(migrated.visited).toEqual(captured.visited.filter((id) => id !== "c3a_fight"));
        expect(migrated.decisions).toEqual(captured.decisions);
        const kilns = reduce(tower, { type: "choose", choiceId: "c3a_follow" });
        expect(kilns.visited).toContain("c3a_follow");
        expect(kilns.sceneId).toBe("kilns_guard");
        const textAtKilns = kilnsParagraphs(kilns).join(" ");
        expect(textAtKilns).toContain("Един човек се измъкна от поста");
        expect(textAtKilns).not.toContain("заместника си");
      }
      expect(state.questItems).not.toContain("cooperation_order");
    }
  });

  it("carries each infirmary escape to its own kiln outcome", () => {
    const arrival = packSix(legacyRouteFixture("choose_c"));
    const storehouse = reduce(arrival, { type: "choose", choiceId: "c2" });
    const infirmary = reduce(storehouse, { type: "choose", choiceId: "c2a" });
    expect(infirmary.questItems).not.toContain("seal_sketch");
    const bridge = reduce(revealLinearContinuations(infirmary), {
      type: "readingProgress", sceneId: "c2a_escape", blockId: "choices",
    });
    expect(bridge.sceneId).toBe("c2a_escape");
    expect(bridge.questItems).toContain("seal_sketch");
    for (const choiceId of ["c2a_foot", "c2a_horse"] as const) {
      const route = reduce(bridge, { type: "choose", choiceId });
      const kilns = reduce(revealLinearContinuations(route), {
        type: "readingProgress", sceneId: "kilns", blockId: "p:0",
      });
      const intercepted = choiceId === "c2a_horse";
      expect(kilns.sceneId).toBe("kilns_guard");
      expect(kilns.questItems.includes("post_courier_report")).toBe(intercepted);
      const resumed = parseSave(JSON.stringify(serialize(kilns)));
      expect(resumed?.state.questItems).toEqual(kilns.questItems);
      const paragraphs = kilnsParagraphs(kilns).join(" ");
      expect(paragraphs.includes("Още няма вест от поста")).toBe(intercepted);
      expect(paragraphs.includes("избягал с листа")).toBe(!intercepted);
      expect(paragraphs.includes("Ако стигне до Варден, ще доведе помощ.")).toBe(!intercepted);
    }
  });

  it("does not commit pending continuations or spend items", () => {
    let state = legacyRouteFixture("choose_a");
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
  it("keeps the bookmark of a save from the previous literary edition", () => {
    const cursor = { sceneId: "prologue", blockId: "p:3", word: 0 };
    const raw = { ...serialize(createInitialState(), { cursor, fontScale: 100 }) };
    raw.contentVersion = "2026-12-27-literary-edit-3";
    expect(parseSave(JSON.stringify(raw))?.presentation.cursor).toEqual(cursor);
  });

  it("restores scene, route and inventory without duplicating awards", () => {
    let state = legacyRouteFixture("choose_c");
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

  it("resets only the cursor into replaced prologue prose on old content", () => {
    const original = serialize(createInitialState());
    const old = {
      ...original,
      contentVersion: "2026-11-22-northern-post-armory",
      presentation: {
        ...original.presentation,
        cursor: { sceneId: "prologue", blockId: "choices", word: 0 },
      },
    };
    const restored = parseSave(JSON.stringify(old));
    expect(restored?.state.questItems).toEqual([]);
    expect(restored?.presentation.cursor).toEqual(original.presentation?.cursor);
  });

  it.each([
    ["prologue", "p:3", "p:3"],
    ["a_arrival", "p:0", "p:1"],
    ["b_arrival", "p:2", "p:3"],
    ["c_arrival", "p:1", "p:3"],
  ])("keeps the same passage when updating a saved cursor in %s", (sceneId, before, after) => {
    const cursor = { sceneId, blockId: before, word: 2 };
    const save = serialize(createInitialState(), { cursor, fontScale: 118 });
    const restored = parseSave(JSON.stringify({
      ...save,
      contentVersion: "2026-11-22-common-prologue-timing",
    }));
    expect(restored?.presentation.cursor).toEqual({ ...cursor, blockId: after });
  });

  it("does not grant the clasp on reload before the reader reaches it", () => {
    expect(readSave(JSON.stringify(serialize(createInitialState())))?.questItems).toEqual([]);
  });

  it("walks a save from before the choice at the gate through it", () => {
    const now = readPrologue();
    const old = {
      ...now,
      visited: ["prologue", "prologue_equipment"],
      decisions: [],
      flags: [],
    };
    const raw = { ...serialize(old, { cursor: { sceneId: "prologue", blockId: "p:48", word: 2 }, fontScale: 100 }), contentVersion: "2026-12-28-echoes-1" };
    const loaded = parseSave(JSON.stringify(raw))!;
    expect(loaded.state.visited).toEqual(PROLOGUE_SCENES);
    expect(loaded.state.sceneId).toBe("prologue_equipment");
    expect(loaded.presentation.cursor).toEqual({ sceneId: "prologue_news", blockId: "p:36", word: 2 });
    expect(SCENE_BY_ID.prologue_news!.paragraphs[36]).toContain("Мъжът издъхва.");
    expect(parseSave(JSON.stringify(serialize(loaded.state)))!.state.visited).toEqual(PROLOGUE_SCENES);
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
