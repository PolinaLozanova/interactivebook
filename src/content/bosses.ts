import type { GameState } from "@/engine/types";
import { heal } from "@/engine/inventory";
import { A1A } from "./a1a";

export type BossKind = "edrian" | "vael_man" | "vael_spirit";

export type BossItemId =
  | "smoke_vial"
  | "herbal_kit"
  | "fire_mix"
  | "steel_mirror"
  | "record"
  | "seal";

export const EDRIAN = {
  hp: 14,
  skill: 6,
  damage: 4,
  cutSkill: 7,
  cutDamage: 5,
} as const;

export const VAEL_MAN = { hp: 12, skill: 6, damage: 3 } as const;

export const VAEL_SPIRIT = {
  hp: 18,
  skill: 7,
  damage: 3,
  woundedHp: 14,
  scatteredDamage: 2,
} as const;

export const BOSS_OPENING = 4;
export const BOSS_FIRE = 4;

/** The warned rite round still stops the rite. The lid opens only after it ends. */
export const RITE_WARN_ROUND = 8;

export const BOSS_FIRE_LINE = "Сместа го залива, преди да е замахнал.";

export function isEdrianId(id: string | undefined): id is "edrian" | "rite_edrian" {
  return id === "edrian" || id === "rite_edrian";
}

export function isBossId(id: string | undefined): id is "edrian" | "rite_edrian" | "vael" {
  return isEdrianId(id) || id === "vael";
}

export function humanVael(flags: readonly string[]): boolean {
  // Edran carries the transfer. Once he falls in time, nothing else is needed.
  return flags.includes("edran_cut") && !flags.includes("rite_open");
}

export function vaelKind(flags: readonly string[]): BossKind {
  return humanVael(flags) ? "vael_man" : "vael_spirit";
}

export function addFlag(state: GameState, flag: string): GameState {
  if (state.flags.includes(flag)) return state;
  return { ...state, flags: [...state.flags, flag] };
}

export function knowsSeal(state: GameState): boolean {
  return (
    state.flags.includes("saw_seal") ||
    state.flags.includes("alden_seal") ||
    state.questItems.includes("seal_sketch")
  );
}

export function bossStats(input: {
  kind: BossKind;
  flags: readonly string[];
  round: number;
  enraged?: boolean;
  mirror?: boolean;
}): { hp: number; skill: number; damage: number } {
  if (input.kind === "edrian") {
    return {
      hp: EDRIAN.hp,
      skill: input.enraged ? EDRIAN.cutSkill : EDRIAN.skill,
      damage: input.enraged ? EDRIAN.cutDamage : EDRIAN.damage,
    };
  }
  if (input.kind === "vael_man") {
    return {
      hp: VAEL_MAN.hp,
      skill: Math.max(1, VAEL_MAN.skill - (input.mirror ? 2 : 0)),
      damage: VAEL_MAN.damage,
    };
  }
  let skill: number = VAEL_SPIRIT.skill;
  if (input.flags.includes("brenor_refused") && input.round > 2) skill -= 1;
  if (input.mirror) skill -= 2;
  return {
    hp: input.flags.includes("seal_delayed") ? VAEL_SPIRIT.woundedHp : VAEL_SPIRIT.hp,
    skill: Math.max(1, skill),
    damage: input.flags.includes("circle_scattered")
      ? VAEL_SPIRIT.scatteredDamage
      : VAEL_SPIRIT.damage,
  };
}

/** Blood Edran has already lost at the rite: only for preparations carried out, and each is told in the text. */
export function ritePreparations(state: GameState): number {
  return [
    // The two guards at the coffin run to the gate and Kalian strikes first.
    state.flags.includes("marten_signaled"),
    // The mix thrown at the rite. One used in the night duel is already in `edrianHp`.
    state.decisions.some((entry) => entry.sceneId === "rite" && entry.choiceId === "rite_fire"),
    // Brenor's refusal breaks his concentration.
    state.flags.includes("brenor_refused"),
  ].filter(Boolean).length;
}

export function openingBlow(kind: BossKind, flags: readonly string[]): number {
  if (kind !== "vael_spirit") return 0;
  if (flags.includes("met_alden") || flags.includes("brenor_freed")) return BOSS_OPENING;
  return 0;
}

const EDRAN_STROKES = [
  "Той сече с все сила и те изтласква от ковчега.",
  "Острието му минава ниско. Отскачаш в последния миг.",
  "Той поглежда към слънцето и замахва отново.",
];

export function bossRoundNote(input: {
  atRite: boolean;
  kind: BossKind;
  enraged: boolean;
  action?: BossItemId;
  /** Hits on the seal, this one included. */
  sealHits?: number;
  round?: number;
  flags: readonly string[];
}): string | undefined {
  const lines: string[] = [];
  if (input.action === "seal") {
    lines.push((input.sealHits ?? 0) >= 2
      ? "Печатът се пропуква по фугата. Капакът няма да се отвори докрай."
      : "Печатът изпуква. Той се хвърля да го прикрие и не удря.");
  } else if (input.action === "record") {
    lines.push("Чете собствения си печат и не вдига ръка.");
  } else if (input.action === "smoke_vial") {
    lines.push("Димът скрива и двама ви. В този ход никой не удря.");
  } else if (input.action === "herbal_kit") {
    lines.push("Притискаш билките към раната и не замахваш.");
  } else if (input.kind === "edrian") {
    if (input.atRite) lines.push(input.enraged ? EDRAN_STROKES[(input.round ?? 0) % EDRAN_STROKES.length]! : "Той пази ковчега.");
    else lines.push(input.enraged ? "Той пристъпва напред и замахва с все сила." : "Той ти прегражда пътя към ковчега.");
  } else if (input.kind === "vael_spirit") {
    lines.push(
      input.flags.includes("circle_scattered")
        ? "Кръгът е разбит. Дъхът не стига до него."
        : input.flags.includes("marten_signaled")
          ? "Той поема дъх и пристъпва към теб."
          : "Кръгът поема дъх с него.",
    );
  }
  if (input.action === "steel_mirror") {
    lines.push("Светлината го кара да присвие очи.");
  }
  return lines.length ? lines.join(" ") : undefined;
}

export function availableBossActions(state: GameState): BossItemId[] {
  return visibleBossActions(state).filter((id) => !bossHerbsLocked(state, id));
}

export function bossHerbalGain({ health, maxHealth }: Pick<GameState, "health" | "maxHealth">): number {
  return heal(health, A1A.herbalHeal, maxHealth) - health;
}

export function bossHerbsLocked(state: GameState, id: BossItemId): boolean {
  return id === "herbal_kit" && state.health >= state.maxHealth;
}

export function visibleBossActions(state: GameState): BossItemId[] {
  const encounter = state.encounter;
  if (!encounter || !isBossId(encounter.id)) return [];
  if (encounter.phase !== "combat" || !encounter.combatStarted) return [];
  if (encounter.lastResolvedRound === encounter.round) return [];
  const kind = encounter.bossKind;
  const actions: BossItemId[] = [];
  const qty = (id: "herbal_kit" | "smoke_vial" | "fire_mix" | "steel_mirror") =>
    state.inventory[id] ?? 0;
  if (qty("herbal_kit") >= 1) actions.push("herbal_kit");
  if (qty("smoke_vial") >= 1) actions.push("smoke_vial");
  if (encounter.round === 1 && !encounter.bossFireUsed && qty("fire_mix") >= 1) {
    actions.push("fire_mix");
  }
  if (
    (kind === "vael_man" || kind === "vael_spirit") &&
    !encounter.bossMirrorUsed &&
    qty("steel_mirror") >= 1
  ) {
    actions.push("steel_mirror");
  }
  if (kind === "vael_man" && !encounter.bossRecordUsed && state.flags.includes("order_known")) {
    actions.push("record");
  }
  if (kind === "edrian" && knowsSeal(state) && !sealSpent(state)) {
    actions.push("seal");
  }
  return actions;
}

const ACTION_HELP: Record<BossItemId, string> = {
  herbal_kit: "Билките заместват твоя удар.",
  smoke_vial: "Димът спира и двама ви за един ход.",
  fire_mix: "Огнената смес улучва преди първия ход.",
  steel_mirror: "Огледалото отслабва следващия му удар, а ти пак замахваш.",
  record: "Покажеш ли заповедта, той не удря в този ход.",
  seal: "Ударът по печата замества твоя. Печатът поддава чак при втория.",
};

export const COMPARE_HELP = "Сравняваш зар и боен опит с неговия. По-високият сбор нанася щетата на ударилия. При равенство няма удар.";

export function bossActionHelp(id: BossItemId): string {
  return ACTION_HELP[id];
}

/** The rules of the duel, then only what the reader can use right now. */
export function bossHelp(state: GameState): string {
  return [
    COMPARE_HELP,
    ...visibleBossActions(state).map((id) => ACTION_HELP[id]),
  ].join(" ");
}

/** A broken seal cannot be broken again, and an open lid no longer needs one. */
function sealSpent(state: GameState): boolean {
  return state.flags.includes("rite_open") || state.flags.includes("seal_delayed");
}

/** The seal stays on the page once it is spent, locked and with the reason. */
export function sealLockNote(state: GameState): string | null {
  const encounter = state.encounter;
  if (!encounter || encounter.bossKind !== "edrian" || !encounter.bossAtRite) return null;
  if (encounter.phase !== "combat" || !encounter.combatStarted) return null;
  if (encounter.lastResolvedRound === encounter.round) return null;
  if (!sealSpent(state) || !knowsSeal(state)) return null;
  if (!state.flags.includes("rite_open")) return "Печатът вече е повреден.";
  return "Капакът е отворен. Печатът вече не хваща фугата.";
}

export function bossAlert(state: GameState): string | null {
  const encounter = state.encounter;
  if (!encounter || !isBossId(encounter.id) || encounter.phase !== "combat") return null;
  if (encounter.lastResolvedRound === encounter.round) return null;
  const lines: string[] = [];
  // Said once, after the first blow that wounds him. It holds until the end.
  const wounds = encounter.rounds.filter((round) => round.hits.some((hit) => hit.from === "kalian")).length;
  const justHit = encounter.lastRound?.hits.some((hit) => hit.from === "kalian");
  if (encounter.bossKind === "edrian" && encounter.bossEnraged && wounds === 1 && justHit) {
    lines.push(encounter.bossAtRite
      ? "Той стиска зъби и вдига меча по-високо. Отсега ударите му са по-тежки."
      : "Той стиска меча с две ръце. Отсега ударите му са по-тежки.");
  }
  if (
    encounter.bossKind === "edrian" &&
    encounter.bossSealHits === 1 &&
    !state.flags.includes("seal_delayed") &&
    !state.flags.includes("rite_open")
  ) {
    lines.push("Печатът е нащърбен. С още един удар по него ще забавиш отварянето.");
  }
  if (encounter.bossKind === "edrian" && state.flags.includes("rite_open")) {
    lines.push(
      knowsSeal(state)
        ? "Капакът се е отворил. Ударът вече няма да спре обреда. Печатът вече не хваща фугата."
        : "Капакът се е отворил. Ударът вече няма да спре обреда.",
    );
  }
  if (
    encounter.bossKind === "vael_spirit" &&
    encounter.round === 1 &&
    !state.flags.includes("circle_scattered") &&
    !state.flags.includes("marten_signaled")
  ) {
    lines.push("Кръгът поема дъх с него.");
  }
  return lines.length ? lines.join(" ") : null;
}

/** Rounds left before the lid opens. Null when no clock is running. */
export function riteRoundsLeft(state: GameState): number | null {
  const encounter = state.encounter;
  if (!encounter || encounter.bossKind !== "edrian" || !encounter.bossAtRite) return null;
  if (encounter.phase !== "combat" || !encounter.combatStarted) return null;
  if (state.flags.includes("seal_delayed") || state.flags.includes("rite_open")) return null;
  const resolved = encounter.lastResolvedRound === encounter.round;
  return Math.max(0, RITE_WARN_ROUND - encounter.round + (resolved ? 0 : 1));
}

export function riteClock(state: GameState): string | null {
  const duel = state.encounter;
  if (
    duel?.bossKind === "edrian" && duel.bossAtRite && duel.phase === "combat" && duel.combatStarted &&
    state.flags.includes("seal_delayed") && !state.flags.includes("rite_open")
  ) {
    return "Печатът е повреден и капакът няма да се отвори с пълния мрак. Ходовете вече не се броят. Повали Едран, за да спреш обреда.";
  }
  const left = riteRoundsLeft(state);
  if (left === null) return null;
  const hp = state.encounter?.guards.g1.hp ?? 0;
  if (left === 1 && hp > A1A.kalianDamage) {
    return "Последен ход преди пълния мрак. С един удар няма да го повалиш.";
  }
  if (left === 1) return "Последен ход преди пълния мрак. Повалиш ли Едран сега, още можеш да спреш обреда.";
  return `Ходове до пълния мрак: ${left}. Повали Едран дотогава, за да спреш обреда.`;
}

export function canRetreatBoss(state: GameState): boolean {
  const encounter = state.encounter;
  if (!encounter || !isBossId(encounter.id)) return false;
  if (encounter.phase !== "combat" || !encounter.combatStarted) return false;
  if (state.health <= 0) return false;
  if (encounter.bossKind === "vael_spirit") {
    return state.flags.includes("met_alden") || state.flags.includes("deren_with");
  }
  return true;
}
