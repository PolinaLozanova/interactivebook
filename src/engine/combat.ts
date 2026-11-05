import { BALANCE } from "@/content/balance";

export type CombatRound = {
  playerRoll: number;
  enemyRoll: number;
  playerTotal: number;
  enemyTotal: number;
  damageToEnemy: number;
  damageToPlayer: number;
};

export function rollDie(random = Math.random): number {
  return 1 + Math.floor(random() * 6);
}

export function resolveAttack(
  playerSkill: number,
  enemySkill: number,
  random = Math.random,
): CombatRound {
  const playerRoll = rollDie(random);
  const enemyRoll = rollDie(random);
  const playerTotal = playerRoll + playerSkill;
  const enemyTotal = enemyRoll + enemySkill;
  let damageToEnemy = 0;
  let damageToPlayer = 0;
  if (playerTotal > enemyTotal) damageToEnemy = BALANCE.attackDamage;
  if (enemyTotal > playerTotal) damageToPlayer = BALANCE.attackDamage;
  return {
    playerRoll,
    enemyRoll,
    playerTotal,
    enemyTotal,
    damageToEnemy,
    damageToPlayer,
  };
}

export function chanceCheck(
  target: number,
  random = Math.random,
): { roll: number; success: boolean } {
  const roll = rollDie(random);
  return { roll, success: roll >= target };
}
