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
