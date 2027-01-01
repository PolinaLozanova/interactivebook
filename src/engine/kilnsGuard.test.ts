import { describe, expect, it } from "vitest";
import { afterTheBoat } from "@/content/boatFight";
import { resolveParagraphs } from "@/content/finale";
import { callEdran } from "@/content/kilnsGuard";
import { SCENE_BY_ID } from "@/content/scenes";
import { reduce } from "./game";
import { parseSave, serialize } from "./persistence";
import { fightShort, readPrologue, rollOn } from "./prologue_fixture";
import { buildStream } from "./reading";
import type { GameState } from "./types";

const choose = (state: GameState, choiceId: string) => reduce(state, { type: "choose", choiceId, random: () => 0.9 });
const text = (state: GameState, ...ids: string[]) => buildStream(state)
  .flatMap((block) => block.kind === "paragraph" && (!ids.length || ids.includes(block.sceneId)) ? [block.text] : []).join("\n");

const resolvedText = (sceneId: string, state: GameState) => afterTheBoat(sceneId, resolveParagraphs(SCENE_BY_ID[sceneId]!, state), state).join("\n");

function atGuard(): GameState {
  let state = readPrologue();
  for (const itemId of ["antidote", "rope_hook", "lockpicks", "leg_trap", "signal_flare", "herbal_kit"]) state = reduce(state, { type: "draft", itemId, delta: 1 });
  state = reduce(state, { type: "confirmLoadout" });
  for (const id of ["choose_a", "a3", "a3a"]) state = choose(state, id);
  return state;
}
const seen = (state: GameState) => reduce(state, { type: "storyCheck", sceneId: "kilns_guard", random: () => 0 });

describe("the guard at the kilns", () => {
  it("keeps the guard after a save, and fights only when he is seen", () => {
    const loaded = parseSave(JSON.stringify(serialize(atGuard())))!.state;
    expect(loaded.sceneId).toBe("kilns_guard");
    expect(rollOn(loaded).sceneId).toBe("kilns_choice");
    expect(seen(loaded).encounter?.id).toBe("kilns_guard_fight");
  });

  it("goes on from either end of the fight, and never kills", () => {
    for (const win of [true, false]) {
      const after = fightShort({ ...seen(atGuard()), health: 2 }, win);
      expect(after.sceneId).toBe("kilns_choice");
      expect(after.visited).toContain(win ? "kilns_guard_won" : "kilns_guard_lost");
      expect(after.health).toBeGreaterThan(0);
    }
  });

  it("tells of Ivor as he was left, and then calls the man with the gloves by name", () => {
    const alive = text(choose(rollOn(atGuard()), "kilns_watch"), "kilns_watch");
    const dead = text(choose(fightShort(seen(atGuard())), "kilns_watch"), "kilns_watch");
    expect(alive).toContain("казва Ивор");
    expect(dead).toContain("И Ивор се махна");
    for (const watch of [alive, dead]) {
      const [before, after] = watch.split("Значи така се казваш, копелдак.");
      expect(before).toContain("Мъжът с ръкавиците");
      expect(after).not.toContain("ръкавиците");
      expect(after).toContain("Едран стои до рампата");
    }
  });

  it("does not know the name on the road of the carts", () => {
    expect(text(choose(rollOn(atGuard()), "kilns_low_building"))).not.toContain("Едран");
  });

  it("leaves the words of others alone", () => {
    expect(callEdran("— Пази се от мъжа с белите ръкавици — казва той.")).toBe("— Пази се от мъжа с белите ръкавици — казва той.");
    expect(callEdran("— Чакай — отвръща мъжът с ръкавиците. — Не сега.")).toBe("— Чакай — отвръща Едран. — Не сега.");
  });

  describe("the steersman", () => {
    const lastNight = () => {
      const day = reduce(choose(rollOn(atGuard()), "kilns_watch"), { type: "choose", choiceId: "kilns_boat" });
      expect(text(day, "boat_night")).toContain("Ивор не си е измислял");
      return reduce(day, { type: "choose", choiceId: "boat_hide" });
    };
    const cough = (state: GameState) => reduce(state, { type: "storyCheck", sceneId: "boat_last_night", random: () => 0 });

    it("hears nothing when the cough is held, and the ambush comes as before", () => {
      const quiet = rollOn(lastNight());
      expect(quiet.sceneId).toBe("boat_ambush");
      expect(text(quiet, "boat_ambush")).toContain("Кормчията пуска веслото и скача във водата.");
      expect(text(quiet, "boat_ambush")).toContain("Излизаш изпод платнището");
      expect(resolvedText("edrian", quiet)).not.toContain("оня от лодката");
    });

    it("fights him in front of everybody, and the man with the gloves knows the face afterwards", () => {
      const coughed = cough(lastNight());
      expect(coughed.encounter?.id).toBe("boat_found_fight");
      for (const win of [true, false]) {
        const after = fightShort({ ...coughed, health: 2 }, win);
        expect(after.sceneId).toBe("boat_ambush");
        expect(after.health).toBeGreaterThan(0);
        const told = text(after, "boat_ambush");
        expect(told).toContain("Лодката се влачи накриво");
        expect(told.includes("Изправяш се с меча")).toBe(!win);
        expect(told).not.toContain("изпод платнището");
        expect(resolvedText("edrian", after)).toContain("Ти си оня от лодката");
        expect(resolvedText("rite", after)).toContain("Познава те от лодката");
        expect(resolvedText("ambush_coffin_bad", after)).not.toContain("вижда лицето ти");
      }
    });
  });
});
