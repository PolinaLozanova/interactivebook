import type { GameState } from "@/engine/types";

/**
 * 1 January 2027: whoever comes to the kilns free hears the guard Ivor, and may have to kill him.
 * Whoever then stays the night learns what the man with the gloves is called.
 * Everything that looks back at either is read from the scenes passed, so no road knows what it has not heard.
 */
export function metIvor(state: Pick<GameState, "visited">): boolean {
  return state.visited.includes("kilns_guard");
}

export function ivorIsDead(state: Pick<GameState, "visited">): boolean {
  return state.visited.includes("kilns_guard_after");
}

export function knowsEdran(state: Pick<GameState, "visited">): boolean {
  return metIvor(state) && state.visited.includes("kilns_watch");
}

const NAMED = /(?<![\p{L}])(?:(?:един )?мъж(?:ът|а)?|жрец(?:ът|а)|човек(?:ът|а)|онзи) с (?:белите |бели )?ръкавици(?:те)?(?![\p{L}])/giu;

/** The narrator says the name; people who speak keep their own words. */
export function callEdran(text: string): string {
  if (!/ръкавици/.test(text)) return text;
  // Dashes take turns: words, then who says them; or the other way round when the paragraph opens with the narrator.
  const narrator = text.startsWith("—") ? 2 : 0;
  return text.split(/( — )/).map((part, at) => (at % 4 === narrator ? part.replace(NAMED, "Едран") : part)).join("");
}

const WATCH_TALK_AFTER = "След пладне към рампата прииждат още хора";
const LEARNED = "Едран. Значи така се казваш, копелдак.";

function watchTalk(state: GameState): string[] {
  return [
    "Двама пазачи спират до навеса с ремъци през рамо.",
    ...(ivorIsDead(state)
      ? ["— И Ивор се махна. Стават трима.", "— Значи има ум в главата — отвръща другият, но тихо."]
      : ["— Трябваше да се махна с другите двама — казва Ивор.", "— Ако имаше ум в главата, щеше да го направиш — отвръща другият, но тихо."]),
    "— Тихо де. Ако те чуе Едран…",
    "Млъкват. Мъжът с ръкавиците минава покрай тях и двамата забиват поглед в земята. Чак когато се отдалечава, единият си поема дъх.",
    LEARNED,
  ];
}

function after(paragraphs: readonly string[], start: string, added: readonly string[]): string[] {
  const at = paragraphs.findIndex((text) => text.startsWith(start));
  return at < 0 ? [...paragraphs] : [...paragraphs.slice(0, at + 1), ...added, ...paragraphs.slice(at + 1)];
}

/** What the scenes after the kilns owe to the guard and to the name. */
export function withTheGuard(sceneId: string, source: readonly string[], state: GameState): string[] {
  if (!metIvor(state)) return [...source];
  let paragraphs = [...source];
  if (sceneId === "kilns_watch") {
    paragraphs = after(paragraphs, WATCH_TALK_AFTER, watchTalk(state));
    const learned = paragraphs.indexOf(LEARNED);
    return learned < 0 ? paragraphs : paragraphs.map((text, at) => (at > learned ? callEdran(text) : text));
  }
  if (sceneId === "boat_night") paragraphs.push("Значи Ивор не си е измислял, мамка му.");
  if (sceneId === "rite") {
    paragraphs = paragraphs.map((text) => text.endsWith("нарочно забавяш следващото вдишване.") ? `${text} Точно това разправяше Ивор.` : text);
  }
  const watched = state.visited.indexOf("kilns_watch");
  const here = state.visited.indexOf(sceneId as GameState["sceneId"]);
  if (watched < 0 || (here >= 0 && here <= watched)) return paragraphs;
  return paragraphs.map(callEdran);
}
