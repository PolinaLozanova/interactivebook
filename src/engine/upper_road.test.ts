import { describe, expect, it } from "vitest";
import { CATALOG } from "@/content/items";
import { SCENE_BY_ID, SCENES } from "@/content/scenes";
import {
  UPPER_ROAD_SCENE_ID,
  UPPER_ROAD_TEXT,
  derenAccompanies,
} from "@/content/upper_road";
import { reduce } from "./game";
import { serialize, readSave } from "./persistence";
import {
  advanceReading,
  buildStream,
  canUnlockForward,
  revealLinearContinuations,
} from "./reading";
import { createInitialState } from "./state";

function faces(...dice: number[]) {
  let index = 0;
  return () => ((dice[index++] ?? 1) - 0.5) / 6;
}

function packItems(state: ReturnType<typeof createInitialState>, ids: string[]) {
  let next = state;
  for (const id of ids) {
    next = reduce(next, { type: "draft", itemId: id, delta: 1 });
  }
  return reduce(next, { type: "confirmLoadout" });
}

function playToA1(ids: string[]) {
  let state = revealLinearContinuations(createInitialState());
  state = reduce(state, { type: "choose", choiceId: "choose_a" });
  state = packItems(state, ids);
  return reduce(state, { type: "choose", choiceId: "a1" });
}

const smokePack = [
  "herbal_kit",
  "trail_food",
  "smoke_vial",
  "fire_mix",
  "rope_hook",
  "lockpicks",
];
const trapPack = [
  "herbal_kit",
  "trail_food",
  "leg_trap",
  "fire_mix",
  "rope_hook",
  "lockpicks",
];
const a1cPack = CATALOG.slice(0, 6).map((item) => item.id);

function enterA1a() {
  return reduce(playToA1(smokePack), { type: "choose", choiceId: "a1a" });
}

function enterA1b() {
  return reduce(playToA1(trapPack), { type: "choose", choiceId: "a1b" });
}

function enterA1c() {
  return reduce(playToA1(a1cPack), { type: "choose", choiceId: "a1c" });
}

function takeDitch(die: number) {
  let next = reduce(enterA1a(), { type: "choose", choiceId: "a1a_ditch" });
  next = reduce(next, { type: "encounterDeren", random: faces(die) });
  return reduce(next, { type: "encounterBegin" });
}

function takeA1bTrap() {
  return reduce(enterA1b(), { type: "choose", choiceId: "a1b_trap" });
}

function takeA1cRasp() {
  return reduce(enterA1c(), { type: "choose", choiceId: "a1c_rasp" });
}

function takeA1cSword(die: number) {
  let next = reduce(enterA1c(), { type: "choose", choiceId: "a1c_sword" });
  next = reduce(next, { type: "encounterDeren", random: faces(die) });
  return reduce(next, { type: "encounterBegin" });
}

function killGuard(
  state: ReturnType<typeof createInitialState>,
  guardId: "g1" | "g2",
  extraDice: number[] = [],
) {
  let next = state;
  if (next.encounter && !next.encounter.combatStarted) {
    next = reduce(next, { type: "encounterBegin" });
  }
  if (
    next.encounter &&
    next.encounter.phase === "combat" &&
    next.encounter.lastResolvedRound === next.encounter.round
  ) {
    next = reduce(next, { type: "encounterAdvance" });
  }
  next = reduce(next, { type: "encounterSelect", guardId });
  next = reduce(next, {
    type: "encounterResolve",
    random: faces(6, 1, ...extraDice),
  });
  return next;
}

function winDitchHold() {
  let state = takeDitch(5);
  state = killGuard(state, "g1");
  state = killGuard(state, "g1");
  return reduce(state, { type: "encounterReveal" });
}

function winDitchWound() {
  let state = takeDitch(2);
  state = killGuard(state, "g1");
  state = killGuard(state, "g1");
  state = killGuard(state, "g2");
  state = killGuard(state, "g2");
  return reduce(state, { type: "encounterReveal" });
}

function winDitchDead() {
  let state = takeDitch(1);
  state = killGuard(state, "g1");
  state = killGuard(state, "g1");
  state = killGuard(state, "g2");
  state = killGuard(state, "g2");
  return reduce(state, { type: "encounterReveal" });
}

function winA1bTrap() {
  let state = takeA1bTrap();
  state = killGuard(state, "g2");
  state = killGuard(state, "g2");
  return reduce(state, { type: "encounterReveal" });
}

function winA1cRaspEarly() {
  let state = takeA1cRasp();
  state = {
    ...state,
    encounter: state.encounter && {
      ...state.encounter,
      guards: {
        ...state.encounter.guards,
        g1: { ...state.encounter.guards.g1, hp: 4 },
      },
    },
  };
  state = killGuard(state, "g1");
  return reduce(state, { type: "encounterReveal" });
}

function winA1cSwordDead() {
  let state = takeA1cSword(1);
  state = killGuard(state, "g1");
  state = killGuard(state, "g1", [1]);
  state = killGuard(state, "g2");
  state = killGuard(state, "g2");
  return reduce(state, { type: "encounterReveal" });
}

function toRoad(state: ReturnType<typeof createInitialState>) {
  return advanceReading(state);
}

function paragraphsOf(
  state: ReturnType<typeof createInitialState>,
  sceneId: string,
) {
  return buildStream(state)
    .filter(
      (block) =>
        block.kind === "paragraph" &&
        block.sceneId === sceneId &&
        "text" in block,
    )
    .map((block) => ("text" in block ? block.text : ""));
}

function expectedRoad(withCompanion: boolean) {
  return [
    ...UPPER_ROAD_TEXT.opening,
    ...(withCompanion ? UPPER_ROAD_TEXT.withDeren : UPPER_ROAD_TEXT.alone),
    ...UPPER_ROAD_TEXT.arrival,
  ];
}

const FAMILY_MARK = "Баща ми бележеше";

describe("upper road from hut victories", () => {
  it("keeps kiln choices unpublished and uses the approved shared copy", () => {
    const scene = SCENE_BY_ID[UPPER_ROAD_SCENE_ID];
    expect(SCENES.some((entry) => entry.id === UPPER_ROAD_SCENE_ID)).toBe(true);
    expect(scene?.paragraphs).toEqual([...UPPER_ROAD_TEXT.opening]);
    expect(scene?.choices?.map((choice) => choice.label)).toEqual([
      "Приближаваш се до каруцата, за да провериш дали е същата.",
      "Заобикаляш навеса, за да видиш какво отварят.",
    ]);
    expect(scene?.choices?.every((choice) => choice.unwritten)).toBe(true);
    expect(SCENE_BY_ID.a1a?.continueTo).toBe(UPPER_ROAD_SCENE_ID);
    expect(SCENE_BY_ID.a1b?.continueTo).toBe(UPPER_ROAD_SCENE_ID);
    expect(SCENE_BY_ID.a1c?.continueTo).toBe(UPPER_ROAD_SCENE_ID);
  });

  it("opens the road after A1a, A1b and A1c victories with Deren accompanying", () => {
    for (const revealed of [
      winDitchHold(),
      winDitchWound(),
      winA1bTrap(),
      winA1cRaspEarly(),
    ]) {
      expect(canUnlockForward(revealed), revealed.encounter?.id).toBe(true);
      expect(derenAccompanies(revealed), revealed.encounter?.id).toBe(true);
      const road = toRoad(revealed);
      expect(road.sceneId).toBe(UPPER_ROAD_SCENE_ID);
      expect(road.visited).toContain(UPPER_ROAD_SCENE_ID);
      expect(paragraphsOf(road, UPPER_ROAD_SCENE_ID)).toEqual(expectedRoad(true));
      expect(paragraphsOf(road, UPPER_ROAD_SCENE_ID)).not.toContain(
        UPPER_ROAD_TEXT.alone[0],
      );
      expect(paragraphsOf(road, UPPER_ROAD_SCENE_ID).join(" ")).not.toContain(
        FAMILY_MARK,
      );
      expect(road.flags).toContain("kiln_lead");
      expect(road.encounter?.id).toBe(revealed.encounter?.id);
      expect(canUnlockForward(road)).toBe(false);
    }
  });

  it("uses the solo fork after Deren dies on A1a and A1c", () => {
    for (const revealed of [winDitchDead(), winA1cSwordDead()]) {
      expect(derenAccompanies(revealed), revealed.encounter?.id).toBe(false);
      const road = toRoad(revealed);
      expect(paragraphsOf(road, UPPER_ROAD_SCENE_ID)).toEqual(expectedRoad(false));
      expect(paragraphsOf(road, UPPER_ROAD_SCENE_ID)).not.toContain(
        UPPER_ROAD_TEXT.withDeren[0],
      );
      expect(road.flags).toContain("deren_dead");
    }
  });

  it("does not open the road from defeat or before aftermath", () => {
    let fighting = takeDitch(5);
    expect(canUnlockForward(fighting)).toBe(false);
    expect(toRoad(fighting).sceneId).toBe("a1a");

    fighting = killGuard(fighting, "g1");
    fighting = killGuard(fighting, "g1");
    expect(fighting.encounter?.phase).toBe("victory");
    expect(canUnlockForward(fighting)).toBe(false);
    expect(toRoad(fighting).sceneId).toBe("a1a");

    let dead = takeDitch(5);
    dead = { ...dead, health: 3 };
    dead = reduce(dead, { type: "encounterSelect", guardId: "g1" });
    dead = reduce(dead, { type: "encounterResolve", random: faces(1, 6) });
    expect(dead.encounter?.phase).toBe("defeat");
    const revealed = reduce(dead, { type: "encounterReveal" });
    expect(canUnlockForward(revealed)).toBe(false);
    expect(toRoad(revealed).sceneId).toBe("a1a");
    expect(revealed.visited).not.toContain(UPPER_ROAD_SCENE_ID);
  });

  it("restores the road passage on reload without reapplying healing or inventory", () => {
    let state = winDitchHold();
    state = { ...state, health: 20 };
    state = reduce(state, {
      type: "encounterHeal",
      itemId: "herbal_kit",
      target: "kalian",
    });
    expect(state.health).toBe(24);
    expect(state.inventory.herbal_kit ?? 0).toBe(0);
    const road = toRoad(state);
    const saved = readSave(JSON.stringify(serialize(road)))!;
    expect(saved.sceneId).toBe(UPPER_ROAD_SCENE_ID);
    expect(paragraphsOf(saved, UPPER_ROAD_SCENE_ID)).toEqual(expectedRoad(true));
    expect(saved.health).toBe(24);
    expect(saved.inventory.herbal_kit ?? 0).toBe(0);
    expect(saved.inventory).toEqual(road.inventory);
    const again = reduce(saved, {
      type: "encounterHeal",
      itemId: "herbal_kit",
      target: "kalian",
    });
    expect(again.health).toBe(24);
    expect(again.inventory.herbal_kit ?? 0).toBe(0);
    expect(again.inventory.trail_food).toBe(saved.inventory.trail_food);
  });
});
