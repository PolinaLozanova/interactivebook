import { BALANCE } from "@/content/balance";

export type CombatRound = {
  playerRoll: number;
  enemyRoll: number;
  playerTotal: number;
  enemyTotal: number;
  damageToEnemy: number;
  damageToPlayer: number;
};

export type CombatActorId = string;

export type CombatRoll = {
  id: CombatActorId;
  die: number;
  skill: number;
  total: number;
};

export type CombatHit = {
  from: CombatActorId;
  to: CombatActorId;
  amount: number;
};

export type CombatEnemy = {
  id: CombatActorId;
  skill: number;
  damage: number;
};

export function rollDie(random = Math.random): number {
  return 1 + Math.floor(random() * 6);
}

export function resolveAttack(
  playerSkill: number,
  enemySkill: number,
  random = Math.random,
): CombatRound {
  const resolved = resolveEncounterRound({
    attacker: {
      id: "player",
      skill: playerSkill,
      damage: BALANCE.attackDamage,
    },
    targetId: "enemy",
    enemies: [{ id: "enemy", skill: enemySkill, damage: BALANCE.attackDamage }],
    random,
  });
  const player = resolved.participants[0]!;
  const enemy = resolved.participants[1]!;
  return {
    playerRoll: player.die,
    enemyRoll: enemy.die,
    playerTotal: player.total,
    enemyTotal: enemy.total,
    damageToEnemy: damageTaken(resolved.hits, "enemy"),
    damageToPlayer: damageTaken(resolved.hits, "player"),
  };
}

export function resolveEncounterRound(input: {
  attacker: { id: CombatActorId; skill: number; damage: number };
  targetId: CombatActorId;
  enemies: CombatEnemy[];
  random?: () => number;
  skipAttack?: boolean;
  skipEnemy?: boolean;
}): { participants: CombatRoll[]; hits: CombatHit[] } {
  const random = input.random ?? Math.random;
  const attackerDie = rollDie(random);
  const attackerTotal = attackerDie + input.attacker.skill;
  const participants: CombatRoll[] = [
    {
      id: input.attacker.id,
      die: attackerDie,
      skill: input.attacker.skill,
      total: attackerTotal,
    },
  ];
  const hits: CombatHit[] = [];

  for (const enemy of input.enemies) {
    const die = rollDie(random);
    const total = die + enemy.skill;
    participants.push({
      id: enemy.id,
      die,
      skill: enemy.skill,
      total,
    });
    if (
      !input.skipAttack &&
      enemy.id === input.targetId &&
      attackerTotal > total
    ) {
      hits.push({
        from: input.attacker.id,
        to: enemy.id,
        amount: input.attacker.damage,
      });
    }
    if (total > attackerTotal && !input.skipEnemy) {
      hits.push({
        from: enemy.id,
        to: input.attacker.id,
        amount: enemy.damage,
      });
    }
  }

  return { participants, hits };
}

export function chooseCombatTarget<Id extends string>(
  activeIds: readonly Id[],
  current: Id | null,
  joinedIds: readonly Id[] = [],
): Id | null {
  if (activeIds.length === 0) return null;
  if (activeIds.length === 1) return activeIds[0] ?? null;
  if (joinedIds.length > 0) return null;
  if (current && activeIds.includes(current)) return current;
  return null;
}

export function damageTaken(hits: CombatHit[], id: CombatActorId): number {
  return hits
    .filter((entry) => entry.to === id)
    .reduce((sum, entry) => sum + entry.amount, 0);
}

export function chanceCheck(
  target: number,
  random = Math.random,
): { roll: number; success: boolean } {
  const roll = rollDie(random);
  return { roll, success: roll >= target };
}
