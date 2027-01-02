import type { A1aEncounter } from "@/engine/types";

/** A fight that ends on the second hit, whoever takes it. Nobody dies in it: the story goes on from either side. */
type ShortFight = {
  foeHp: number;
  foeSkill: number;
  foeDamage: number;
  kalianDamage: number;
  /** So many hits on Kalian end it. */
  hitsToLose: number;
  won: string;
  lost: string;
  /** Wooden swords: no blood and no life is lost, the bars count what is left to the second hit. */
  wooden: boolean;
};

export const SHORT_FIGHTS = {
  prologue_spar: {
    foeHp: 2, foeSkill: 4, foeDamage: 1, kalianDamage: 1, hitsToLose: 2,
    won: "prologue_spar_won", lost: "prologue_spar_lost", wooden: true,
  },
  prologue_apron_fight: {
    foeHp: 8, foeSkill: 5, foeDamage: 3, kalianDamage: 4, hitsToLose: 2,
    won: "prologue_apron_won", lost: "prologue_apron_lost", wooden: false,
  },
  kilns_guard_fight: {
    foeHp: 8, foeSkill: 5, foeDamage: 3, kalianDamage: 4, hitsToLose: 2,
    won: "kilns_guard_won", lost: "kilns_guard_lost", wooden: false,
  },
  boat_found_fight: {
    foeHp: 8, foeSkill: 5, foeDamage: 3, kalianDamage: 4, hitsToLose: 2,
    won: "boat_found_won", lost: "boat_found_lost", wooden: false,
  },
  a3b_fight: {
    foeHp: 8, foeSkill: 5, foeDamage: 3, kalianDamage: 4, hitsToLose: 2,
    won: "a3b_won", lost: "a3b_lost", wooden: false,
  },
  b1a_fight: {
    foeHp: 8, foeSkill: 5, foeDamage: 3, kalianDamage: 4, hitsToLose: 2,
    won: "b1a_won", lost: "b1a_lost", wooden: false,
  },
  c3a_fight: {
    foeHp: 8, foeSkill: 5, foeDamage: 3, kalianDamage: 4, hitsToLose: 2,
    won: "c3a_won", lost: "c3a_lost", wooden: false,
  },
} as const satisfies Record<string, ShortFight>;

export type ShortFightId = keyof typeof SHORT_FIGHTS;

export function isShortFightId(id: string | null | undefined): id is ShortFightId {
  return id != null && Object.hasOwn(SHORT_FIGHTS, id);
}

export function shortFight(id: string | null | undefined): ShortFight | null {
  return isShortFightId(id) ? SHORT_FIGHTS[id] : null;
}

/** How many more hits Kalian can take before it ends. */
export function hitsLeft(encounter: A1aEncounter): number {
  const fight = shortFight(encounter.id);
  if (!fight) return 0;
  const taken = encounter.rounds.filter((round) => round.hits.some((hit) => hit.to === "kalian")).length;
  return Math.max(0, fight.hitsToLose - taken);
}

/** The fights that share one set of words: where it is, who he is, and whom the rules speak of. */
export const PLAIN_FOES: Readonly<Record<string, { title: string; name: string; of: string; picture: string }>> = {
  kilns_guard_fight: { title: "Бой зад дънера", name: "Ивор", of: "Ивор", picture: "duel-ivor" },
  boat_found_fight: { title: "Бой на кърмата", name: "Кормчията", of: "кормчията", picture: "duel-steersman" },
  a3b_fight: { title: "Бой при брода", name: "Мъжът с тоягата", of: "мъжа с тоягата", picture: "duel-clubman" },
  b1a_fight: { title: "Бой край каруцата", name: "Кочияшът", of: "кочияша", picture: "duel-coachman" },
  c3a_fight: { title: "Бой в падината", name: "Пазачът от склада", of: "пазача", picture: "duel-storeguard" },
};
