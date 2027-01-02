import { describe, expect, it } from "vitest";
import { withCaptiveGains } from "@/content/captiveGains";
import { resolveParagraphs } from "@/content/finale";
import { SCENE_BY_ID } from "@/content/scenes";
import { reduce } from "./game";
import { parseSave, serialize } from "./persistence";
import { fightShort, readPrologue } from "./prologue_fixture";
import { buildStream } from "./reading";
import type { GameState } from "./types";

const choose = (state: GameState, choiceId: string) => reduce(state, { type: "choose", choiceId, random: () => 0.9 });
const told = (sceneId: string, state: GameState) => withCaptiveGains(sceneId, resolveParagraphs(SCENE_BY_ID[sceneId]!, state), state).join("\n");
const options = (state: GameState) => buildStream(state).flatMap((block) => block.kind === "choices" && block.sceneId === state.sceneId ? [block] : []);

function road(...ids: string[]): GameState {
  let state = readPrologue();
  for (const itemId of ["antidote", "rope_hook", "lockpicks", "leg_trap", "signal_flare", "herbal_kit"]) state = reduce(state, { type: "draft", itemId, delta: 1 });
  state = reduce(state, { type: "confirmLoadout" });
  for (const id of ids) state = choose(state, id);
  return state;
}
const roll = (state: GameState, good: boolean) => reduce(state, { type: "storyCheck", sceneId: state.sceneId, random: () => good ? 0.99 : 0 });

const ROADS = [
  { name: "ford", ids: ["choose_a", "a3", "a3b"], cell: "a3b_kilns", flag: "boot_knife", fight: true },
  { name: "truth at the mill", ids: ["choose_b", "b1", "b1a_capture"], cell: "b1a_cell", flag: "saw_brenor", fight: true },
  { name: "waiting at the mill", ids: ["choose_b", "b2", "b2b_capture"], cell: "b2b_cell", flag: "horse_at_kilns", fight: false },
  { name: "under the eaves", ids: ["choose_c", "c2", "c2c"], cell: "c2c_cell", flag: "saw_seal", fight: false },
  { name: "until dawn", ids: ["choose_c", "c3", "c3a", "c3a_wait"], cell: "c2c_cell", flag: "horse_at_kilns", fight: true },
];

describe("what is won before the cell", () => {
  it.each(ROADS)("always ends in the cell, with or without the gain ($name)", ({ ids, cell, flag, fight }) => {
    const at = { ...road(...ids), health: 2 };
    for (const good of [true, false]) {
      const taken = fight ? fightShort(at, good) : roll(at, good);
      expect(taken.sceneId).toBe(cell);
      expect(taken.health).toBeGreaterThan(0);
      expect(taken.flags.includes(flag)).toBe(good);
      expect(parseSave(JSON.stringify(serialize(taken)))!.state.visited).toEqual(taken.visited);
    }
  });

  it("gives the knife in the boot a fight of its own", () => {
    const won = choose(choose(fightShort(road(...ROADS[0]!.ids), true), "cell_wait"), "cell_silent");
    expect(told("cell_murder", won)).toContain("да извадиш ножа от ботуша.");
    const hurt = roll(choose(won, "cell_fight_boot"), false);
    expect(hurt.visited).toContain("cell_fight_hurt");
    expect(won.health - hurt.health).toBe(4);
    const without = choose(choose(fightShort(road(...ROADS[0]!.ids), false), "cell_wait"), "cell_silent");
    expect(choose(without, "cell_fight_boot").sceneId).toBe(without.sceneId);
  });

  it("leaves his own horse for whoever waits for the questions", () => {
    const won = roll(road(...ROADS[2]!.ids), true);
    expect(told("b2b_cell", won)).toContain("твоят кон");
    let state = choose(choose(choose(won, "cell_wait"), "cell_silent"), "cell_slip");
    state = choose(state, SCENE_BY_ID.cell_gear!.choices![0]!.id);
    expect(state.sceneId).toBe("cell_leave");
    expect(told("cell_leave", state)).toContain("Конят ти още стои при коритото.");
    expect(options(state)).toHaveLength(1);
    expect(choose(state, "cell_tracks").sceneId).toBe("cell_leave");
    const rides = choose(state, "cell_own_horse");
    expect(rides.visited).toContain("cell_land_ride");
    expect(told("land_marten", rides)).toContain("избяга на кон");
  });

  it("remembers Brenor in the cart", () => {
    const won = fightShort(road(...ROADS[1]!.ids), true);
    expect(told("b1a_cell", won)).toContain("Развързват те");
    expect(told("cell_question", won)).toContain("Снощи го видя.");
  });
});
