import { A1A } from "@/content/a1a";
import { UI } from "@/content/ui";
import type { A1aEncounter, A1aGuardId, A1aRoundLog } from "@/engine/types";

export function combatTitle(encounter: A1aEncounter): string {
  if (encounter.id === "b3a") {
    return encounter.combatStarted
      ? UI.combatTitleRoad
      : UI.combatTitleChase;
  }
  if (encounter.id === "b3b") {
    return UI.combatTitleOrder;
  }
  if (
    encounter.id === "b1a" ||
    encounter.id.startsWith("b1b_") ||
    encounter.id === "b2a" ||
    encounter.id === "b2b"
  ) {
    return UI.combatTitleMill;
  }
  if (encounter.id === "a1b" || encounter.id === "a1c") {
    return UI.combatTitleCellar;
  }
  return UI.combatTitleHut;
}

export function combatOutcomeLabel(encounter: A1aEncounter): string {
  return encounter.phase === "defeat" ? UI.combatLoss : UI.combatWin;
}

export function encounterMarkerLabel(encounter: A1aEncounter): string {
  return UI.combatMarker
    .replace("{title}", combatTitle(encounter))
    .replace("{outcome}", combatOutcomeLabel(encounter));
}

export function encounterOpenLabel(encounter: A1aEncounter): string {
  if (
    (encounter.id === "b2b" ||
      encounter.id === "b3a" ||
      encounter.id === "b3b") &&
    !encounter.combatStarted &&
    encounter.derenRoll == null
  ) {
    return UI.toRoll;
  }
  if (encounter.branch === "quiet") return UI.readOn;
  return UI.toCombat;
}

export function encounterIsResolved(encounter: A1aEncounter): boolean {
  return encounter.phase === "victory" || encounter.phase === "defeat";
}

export function combatantName(
  id: "kalian" | A1aGuardId,
  encounter?: A1aEncounter | null,
): string {
  if (id === "kalian") return UI.kalian;
  if (encounter?.id === "a2a") {
    if (encounter.branch === "bow") return UI.crossbowman;
    return id === "g1" ? UI.escort : UI.cellarGuard;
  }
  if (encounter?.id === "a2b") {
    return id === "g1" ? UI.roomGuard : UI.crossbowman;
  }
  if (
    encounter?.id === "b1a" ||
    encounter?.id.startsWith("b1b_") ||
    encounter?.id === "b2a" ||
    encounter?.id === "b2b" ||
    encounter?.id === "b3a" ||
    encounter?.id === "b3b"
  ) {
    return UI.envoy;
  }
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
  return (["g1", "g2"] as const).filter((id) => {
    const guard = encounter.guards[id];
    if (guard.held) return false;
    if (
      !guard.active &&
      guard.hp <= 0 &&
      guard.joinsAtRound == null &&
      !guard.trapped
    ) {
      return false;
    }
    return true;
  });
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
  encounter?: A1aEncounter | null,
): string {
  return UI.tieNoHit
    .replace("{a}", String(kalian.total))
    .replace("{b}", String(other.total))
    .replace("{left}", combatantName(kalian.id, encounter))
    .replace("{right}", combatantName(other.id, encounter));
}

export function roundLines(
  log: A1aRoundLog,
  encounter?: A1aEncounter | null,
): string[] {
  const lines: string[] = [];
  const nameOf = (id: "kalian" | A1aGuardId) => combatantName(id, encounter);
  const kalian = actorOf(log, "kalian");
  const target = actorOf(log, log.targetId);
  const kalianHit = log.hits
    .filter((entry) => entry.from === "kalian")
    .reduce((sum, entry) => sum + entry.amount, 0);
  if (kalianHit) {
    lines.push(UI.roundSummaryHitOnly.replace("{hit}", String(kalianHit)));
  } else if (kalian && target && kalian.total === target.total) {
    lines.push(tieLine(kalian, target, encounter));
  }

  for (const participant of log.participants) {
    if (participant.id === "kalian") continue;
    const hit = log.hits.find((entry) => entry.from === participant.id);
    if (hit) {
      lines.push(
        UI.guardHits
          .replace("{name}", nameOf(participant.id))
          .replace("{n}", String(hit.amount)),
      );
      continue;
    }
    if (
      kalian &&
      participant.id !== log.targetId &&
      participant.total === kalian.total
    ) {
      lines.push(tieLine(kalian, participant, encounter));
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

export type RollBadge = {
  kind: "dealt" | "taken" | "tie";
  label: string;
};

function hitAmount(
  log: A1aRoundLog,
  from: "kalian" | A1aGuardId,
  to: "kalian" | A1aGuardId,
): number {
  return log.hits
    .filter((entry) => entry.from === from && entry.to === to)
    .reduce((sum, entry) => sum + entry.amount, 0);
}

export function rollBadges(
  log: A1aRoundLog | null | undefined,
  id: "kalian" | A1aGuardId,
): RollBadge[] {
  if (!log) return [];
  const self = actorOf(log, id);
  if (!self) return [];
  const badges: RollBadge[] = [];

  if (id === "kalian") {
    const dealt = log.hits
      .filter((entry) => entry.from === "kalian")
      .reduce((sum, entry) => sum + entry.amount, 0);
    const taken = log.hits
      .filter((entry) => entry.to === "kalian")
      .reduce((sum, entry) => sum + entry.amount, 0);
    if (dealt) {
      badges.push({
        kind: "dealt",
        label: UI.badgeDealt.replace("{n}", String(dealt)),
      });
    }
    if (taken) {
      badges.push({
        kind: "taken",
        label: UI.badgeTaken.replace("{n}", String(taken)),
      });
    }
    const tied = log.participants.some(
      (entry) =>
        entry.id !== "kalian" &&
        entry.total === self.total &&
        hitAmount(log, "kalian", entry.id) === 0 &&
        hitAmount(log, entry.id, "kalian") === 0,
    );
    if (tied) {
      badges.push({ kind: "tie", label: UI.badgeTie });
    }
    return badges;
  }

  const taken = hitAmount(log, "kalian", id);
  const dealt = hitAmount(log, id, "kalian");
  const kalian = actorOf(log, "kalian");
  if (dealt) {
    badges.push({
      kind: "dealt",
      label: UI.badgeDealt.replace("{n}", String(dealt)),
    });
  }
  if (taken) {
    badges.push({
      kind: "taken",
      label: UI.badgeTaken.replace("{n}", String(taken)),
    });
  }
  if (
    !dealt &&
    !taken &&
    kalian &&
    self.total === kalian.total
  ) {
    badges.push({ kind: "tie", label: UI.badgeTie });
  }
  return badges;
}

export const COMBAT_STATS = {
  guardHp: A1A.guardHp,
  guardSkill: A1A.guardSkill,
} as const;
