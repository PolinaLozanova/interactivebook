import type { GameState } from "@/engine/types";

/**
 * 1 January 2027: on the second night a steersman comes aboard. Whoever coughs fights him in front of everybody,
 * so from there on the man with the gloves has seen Kalian's face, whichever way the fight went.
 */
export function seenOnBoat(state: Pick<GameState, "visited">): boolean {
  return state.visited.includes("boat_found_fight");
}

const TURNED = "Лодката се влачи накриво в тесния завой. Откъм брега изскачат въоръжени хора. Един вика на другите да хванат въжетата";
const OUT = "Излизаш изпод платнището, когато сержантът повдига края му.";
const ROPE = "Още вчера разви въжето";
const REACHES = "Сержантът ти протяга ръка";

function ambush(source: readonly string[], state: GameState): string[] {
  if (seenOnBoat(state)) {
    const opening = state.visited.includes("boat_found_lost")
      ? `${TURNED}. Кормчията се обръща към виковете и ботушът му се отмества от ръката ти. Ритваш го в коляното и той пада през борда. Изправяш се с меча в ръка.`
      : `${TURNED}, а гребците обръщат глави, преди да разберат какво става.`;
    return source.filter((text) => text !== OUT).map((text, at) => (at === 0 ? opening : text));
  }
  if (!state.visited.includes("boat_last_held")) return [...source];
  const told = source.map((text, at) => at === 0
    ? `${text} Кормчията пуска веслото и скача във водата.`
    : text.startsWith(ROPE) ? `Измъкваш се изпод платнището. ${text}` : text);
  const reaches = told.findIndex((text) => text.startsWith(REACHES));
  return state.visited.includes("boat_search_ok") && !told.includes(OUT) && reaches >= 0
    ? [...told.slice(0, reaches), OUT, ...told.slice(reaches)]
    : told;
}

const CHECKS_SEAM = "Мъжът с белите ръкавици минава покрай ковчега и опипва фугата на капака. Кимва на двамата";
const KNOWS_FACE = "Мъжът с белите ръкавици минава покрай ковчега и опипва фугата на капака. Погледът му обхожда лицата и спира на твоето. Познава те от лодката. Казва нещо на един от стражите и той тръгва към теб. Отстъпваш зад едно семейство и навеждаш глава, докато стражът подмине. Мъжът с ръкавиците вече кимва на двамата";

/** What the last night on the boat changes in the scenes after it. */
export function afterTheBoat(sceneId: string, source: readonly string[], state: GameState): string[] {
  if (sceneId === "boat_ambush") return ambush(source, state);
  if (!seenOnBoat(state)) return [...source];
  if (sceneId === "ambush_coffin_bad") return source.map((text) => text.replace(" Мъжът без два пръста вижда лицето ти.", ""));
  if (sceneId === "rite") return source.map((text) => text.replace(CHECKS_SEAM, KNOWS_FACE));
  if (sceneId === "edrian") return [...source, "— Ти си оня от лодката — казва. — Още не си ми казал кой си."];
  return [...source];
}
