import { A1A } from "@/content/a1a";
import { UI } from "@/content/ui";
import type { A1aEncounter, A1aGuardId, A1aRoundLog } from "@/engine/types";

export function combatTitle(encounter: A1aEncounter): string {
  if (encounter.id === "a1a" || encounter.id === "a1b") return UI.combatTitleHut;
  return UI.combatTitleHut;
}

export function combatantName(id: "kalian" | A1aGuardId): string {
  if (id === "kalian") return UI.kalian;
  return id === "g1" ? UI.guard1 : UI.guard2;
}

export function guardStatus(encounter: A1aEncounter, id: A1aGuardId): string | null {
  const guard = encounter.guards[id];
  if (guard.trapped) return UI.combatTrapped;
  if (guard.held) return UI.combatHeld;
  if (guard.hp <= 0) return UI.combatDown;
  if (!guard.active && guard.joinsAtRound) {
    return UI.combatArrives.replace("{n}", String(guard.joinsAtRound));
  }
  return null;
}

export function isGuardSelectable(encounter: A1aEncounter, id: A1aGuardId): boolean {
  const guard = encounter.guards[id];
  return (
    encounter.phase === "combat" &&
    encounter.combatStarted &&
    encounter.lastResolvedRound !== encounter.round &&
    guard.active &&
    guard.hp > 0 &&
    !guard.held &&
    !guard.trapped
  );
}

export function visibleGuardIds(encounter: A1aEncounter): A1aGuardId[] {
  return (["g1", "g2"] as const).filter((id) => !encounter.guards[id].held);
}

export function dieFace(value: number): string {
  return ["", "⚀", "⚁", "⚂", "⚃", "⚄", "⚅"][Math.min(6, Math.max(1, value))] ?? "⚀";
}

export function dieLine(die: number, skill: number, total: number): string {
  return UI.dieCalc
    .replace("{die}", String(die))
    .replace("{skill}", String(skill))
    .replace("{total}", String(total));
}

export function statusKind(
  encounter: A1aEncounter,
  id: A1aGuardId,
): "held" | "arrives" | "down" | "trapped" | null {
  const guard = encounter.guards[id];
  if (guard.trapped) return "trapped";
  if (guard.held) return "held";
  if (guard.hp <= 0) return "down";
  if (!guard.active && guard.joinsAtRound) return "arrives";
  return null;
}

function actorOf(
  log: A1aRoundLog,
  id: "kalian" | A1aGuardId,
): A1aRoundLog["participants"][number] | undefined {
  return log.participants.find((entry) => entry.id === id);
}

function tieLine(
  kalian: A1aRoundLog["participants"][number],
  other: A1aRoundLog["participants"][number],
): string {
  return UI.tieNoHit
    .replace("{a}", String(kalian.total))
    .replace("{b}", String(other.total))
    .replace("{left}", combatantName(kalian.id))
    .replace("{right}", combatantName(other.id));
}

export function roundLines(log: A1aRoundLog): string[] {
  const lines: string[] = [];
  const kalian = actorOf(log, "kalian");
  const target = actorOf(log, log.targetId);
  const kalianHit = log.hits
    .filter((entry) => entry.from === "kalian")
    .reduce((sum, entry) => sum + entry.amount, 0);
  if (kalianHit) {
    lines.push(UI.roundSummaryHitOnly.replace("{hit}", String(kalianHit)));
  } else if (kalian && target && kalian.total === target.total) {
    lines.push(tieLine(kalian, target));
  }

  for (const participant of log.participants) {
    if (participant.id === "kalian") continue;
    const hit = log.hits.find((entry) => entry.from === participant.id);
    if (hit) {
      lines.push(
        UI.guardHits
          .replace("{name}", combatantName(participant.id))
          .replace("{n}", String(hit.amount)),
      );
      continue;
    }
    if (
      kalian &&
      participant.id !== log.targetId &&
      participant.total === kalian.total
    ) {
      lines.push(tieLine(kalian, participant));
    }
  }

  return lines.length ? lines : [UI.noHit];
}

export function roundSummary(log: A1aRoundLog): string {
  return roundLines(log).join(" ");
}

export function damageOn(
  log: A1aRoundLog | null | undefined,
  id: "kalian" | A1aGuardId,
): number {
  if (!log) return 0;
  return log.hits
    .filter((entry) => entry.to === id)
    .reduce((sum, entry) => sum + entry.amount, 0);
}

export const COMBAT_STATS = {
  guardHp: A1A.guardHp,
  guardSkill: A1A.guardSkill,
} as const;
