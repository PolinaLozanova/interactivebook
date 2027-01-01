import { A1A } from "@/content/a1a";
import { applyCast } from "@/content/cast";
import { isBossId, isEdrianId } from "@/content/bosses";
import { hitsLeft, isShortFightId, shortFight } from "@/content/shortFights";
import { UI } from "@/content/ui";
import type { A1aEncounter, A1aGuardId, A1aRoundLog } from "@/engine/types";

export function combatTitle(encounter: A1aEncounter): string {
  if (encounter.id === "c1a") {
    return encounter.branch === "forest"
      ? UI.combatTitleForest
      : UI.combatTitleDrain;
  }
  if (encounter.id === "a1b" || encounter.id === "a1c" || encounter.id === "c1c") {
    return UI.combatTitleCellar;
  }
  if (encounter.id === "prologue_spar") return UI.combatTitleSpar;
  if (encounter.id === "prologue_apron_fight") return UI.combatTitleApron;
  if (encounter.id === "kilns_guard_fight") return UI.combatTitleLog;
  if (encounter.id === "boat_found_fight") return UI.combatTitleStern;
  if (isEdrianId(encounter.id)) return encounter.bossAtRite || encounter.bossNamed ? UI.bossEdrian : UI.bossGloves;
  if (encounter.id === "vael") return UI.bossVael;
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
  if (id === "kalian") return applyCast(UI.kalian);
  if (encounter && isEdrianId(encounter.id)) {
    return applyCast(encounter.bossAtRite || encounter.bossNamed ? UI.bossEdrian : UI.bossGlovesName);
  }
  if (encounter?.id === "vael") return applyCast(UI.bossVael);
  if (encounter?.id === "c1c") return UI.ambushGuard;
  if (encounter?.id === "prologue_spar") return UI.recruit;
  if (encounter?.id === "prologue_apron_fight") return UI.apronMan;
  if (encounter?.id === "kilns_guard_fight") return UI.ivor;
  if (encounter?.id === "boat_found_fight") return UI.steersman;
  return id === "g1" ? UI.guard1 : UI.guard2;
}

/** What stands above the throw in a fight that ends on the second hit. */
export function shortFightRule(encounter: A1aEncounter): string | null {
  const fight = shortFight(encounter.id);
  if (!fight || encounter.phase !== "combat") return null;
  if (fight.wooden) return encounter.rounds.length ? null : UI.sparRule;
  const down = encounter.id === "kilns_guard_fight" || encounter.id === "boat_found_fight";
  if (hitsLeft(encounter) === 1) return down ? UI.downRuleLast : UI.apronRuleLast;
  return down ? UI.downRule : UI.apronRule;
}

export function touchesLeft(left: number): string {
  return left >= 2 ? UI.twoHitsLeft : left === 1 ? UI.oneHitLeft : UI.noHitsLeft;
}

export function guardStatus(encounter: A1aEncounter, id: A1aGuardId): string | null {
  const guard = encounter.guards[id];
  if (guard.trapped) return UI.combatTrapped;
  if (guard.held) return applyCast(UI.combatHeld);
  if (guard.hp <= 0) return shortFight(encounter.id)?.wooden ? UI.noHitsLeft : encounter.id === "c1c" ? UI.combatSubdued : UI.combatDown;
  if (!guard.active && isRaspYardGuard(encounter, id)) return UI.combatGuardOutside;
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

function isRaspYardGuard(encounter: A1aEncounter, id: A1aGuardId): boolean {
  return encounter.id === "a1c" && encounter.branch === "rasp" && id === "g2";
}

export function visibleGuardIds(encounter: A1aEncounter): A1aGuardId[] {
  if (encounter.id === "c1c" || isShortFightId(encounter.id) || isBossId(encounter.id)) return ["g1"];
  return (["g1", "g2"] as const).filter((id) => {
    const guard = encounter.guards[id];
    if (guard.held) return false;
    if (
      !guard.active &&
      guard.hp <= 0 &&
      guard.joinsAtRound == null &&
      !isRaspYardGuard(encounter, id) &&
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
  if (!guard.active && (guard.joinsAtRound || isRaspYardGuard(encounter, id))) return "arrives";
  return null;
}

function actorOf(
  log: A1aRoundLog,
  id: "kalian" | A1aGuardId,
): A1aRoundLog["participants"][number] | undefined {
  return log.participants.find((entry) => entry.id === id);
}

/** „между теб и …“ takes the oblique form of a common noun; a name stays as it is. */
function afterAnd(called: string): string {
  return ({
    [UI.bossGlovesName]: "мъжа с белите ръкавици",
    [UI.guard1]: "първия пазач",
    [UI.guard2]: "втория пазач",
    [UI.ambushGuard]: "пазача",
    [UI.recruit]: "новобранеца",
    [UI.apronMan]: "мъжа с престилката",
    [UI.ivor]: "Ивор",
  } as Record<string, string>)[called] ?? called;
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
    .replace("{right}", afterAnd(combatantName(other.id, encounter)));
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
    lines.push(shortFight(encounter?.id)?.wooden ? UI.sparHit : UI.roundSummaryHitOnly.replace("{hit}", String(kalianHit)));
  } else if (kalian && target && kalian.total === target.total) {
    lines.push(tieLine(kalian, target, encounter));
  }

  for (const participant of log.participants) {
    if (participant.id === "kalian") continue;
    const hit = log.hits.find((entry) => entry.from === participant.id);
    if (hit) {
      lines.push(
        shortFight(encounter?.id)?.wooden ? UI.sparTaken : UI.guardHits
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

  if (!lines.length) lines.push(UI.noHit);
  if (log.note) lines.unshift(log.note);
  return lines;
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
    const taken = log.hits
      .filter((entry) => entry.to === "kalian")
      .reduce((sum, entry) => sum + entry.amount, 0);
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
