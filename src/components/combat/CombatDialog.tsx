import { useEffect, useRef, useState } from "react";
import { ParchmentDialog } from "@/components/book/ParchmentDialog";
import { DiamondMark, HeraldicShield } from "@/components/book/HeraldicShield";
import { IvoryDie } from "@/components/book/IvoryDie";
import {
  combatTitle,
  combatantName,
  COMBAT_STATS,
  damageOn,
  dieLine,
  guardStatus,
  isGuardSelectable,
  rollBadges,
  roundLines,
  statusKind,
  visibleGuardIds,
  type RollBadge,
} from "@/content/combat";
import { UI } from "@/content/ui";
import { classifyB2bRoll } from "@/content/b2b";
import {
  a1aDerenConsequence,
  b2bShowHideChoices,
  canUseB1aSmoke,
  livingActive,
  needsDerenCheck,
  preCombatParagraphs,
} from "@/engine/encounter";
import type { A1aGuardId, A1aRoundLog, GameState } from "@/engine/types";
import { useGame } from "@/game/GameProvider";

type Reveal = "idle" | "rolling" | "totals" | "damage" | "done";

function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function logKeyOf(log: A1aRoundLog | null): string {
  if (!log) return "";
  return `${log.round}-${log.participants.map((entry) => `${entry.id}:${entry.die}`).join(",")}`;
}

function useReveal(log: A1aRoundLog | null, roundOpen: boolean, open: boolean): Reveal {
  const [reveal, setReveal] = useState<Reveal>("idle");
  const baseline = useRef("");
  const logKey = logKeyOf(log);

  useEffect(() => {
    if (!open) return;
    baseline.current = log && !roundOpen ? logKey : "";
    setReveal(log && !roundOpen ? "done" : "idle");
  }, [open]);

  useEffect(() => {
    if (!open) return;
    if (!log || roundOpen) {
      setReveal("idle");
      return;
    }
    if (logKey === baseline.current) {
      setReveal("done");
      return;
    }
    baseline.current = logKey;
    if (prefersReducedMotion()) {
      setReveal("done");
      return;
    }
    setReveal("rolling");
    const stagger = Math.max(0, (log.participants.length - 1) * 80);
    const timers = [
      window.setTimeout(() => setReveal("totals"), 500 + stagger),
      window.setTimeout(() => setReveal("damage"), 900 + stagger),
      window.setTimeout(() => setReveal("done"), 1250 + stagger),
    ];
    return () => timers.forEach((id) => window.clearTimeout(id));
  }, [logKey, roundOpen, open, log]);

  return reveal;
}

function useSavedDie(value: number | undefined, open: boolean): "idle" | "rolling" | "done" {
  const [phase, setPhase] = useState<"idle" | "rolling" | "done">("idle");
  const baseline = useRef<number | undefined>(undefined);

  useEffect(() => {
    if (!open) return;
    baseline.current = value;
    setPhase(value != null ? "done" : "idle");
  }, [open]);

  useEffect(() => {
    if (!open) return;
    if (value == null) {
      setPhase("idle");
      return;
    }
    if (baseline.current === value) {
      setPhase("done");
      return;
    }
    baseline.current = value;
    if (prefersReducedMotion()) {
      setPhase("done");
      return;
    }
    setPhase("rolling");
    const timer = window.setTimeout(() => setPhase("done"), 500);
    return () => window.clearTimeout(timer);
  }, [value, open]);

  return phase;
}

export function CombatDialog({
  open,
  onClose,
  onResumeStory,
  returnFocus,
}: {
  open: boolean;
  onClose: () => void;
  onResumeStory?: () => void;
  returnFocus: HTMLElement | null;
}) {
  const { state, dispatch } = useGame();
  const encounter = state.encounter;
  const listenReady = Boolean(encounter && b2bShowHideChoices(state));
  const pendingDeren = Boolean(
    encounter && (needsDerenCheck(encounter) || listenReady),
  );
  const roundOpen = Boolean(
    encounter &&
      encounter.combatStarted &&
      encounter.phase === "combat" &&
      encounter.lastResolvedRound !== encounter.round,
  );
  const reveal = useReveal(encounter?.lastRound ?? null, roundOpen, open && !pendingDeren);
  const derenPhase = useSavedDie(encounter?.derenRoll, open && pendingDeren);
  const quietDone = Boolean(
    encounter?.branch === "quiet" && encounter.aftermathRevealed,
  );
  useEffect(() => {
    if (!open || !quietDone || !onResumeStory) return;
    onResumeStory();
  }, [open, quietDone, onResumeStory]);
  useEffect(() => {
    if (!open || !listenReady || derenPhase !== "done" || !onResumeStory) {
      return;
    }
    onResumeStory();
  }, [open, listenReady, derenPhase, onResumeStory]);
  const busy = reveal === "rolling" || reveal === "totals" || reveal === "damage";
  const showResult = reveal === "totals" || reveal === "damage" || reveal === "done";
  const showDamage = reveal === "damage" || reveal === "done";

  if (!open || !encounter) return null;

  const liveLog =
    encounter.lastRound && encounter.lastRound.round === encounter.round
      ? encounter.lastRound
      : null;
  const resolvedThisRound =
    encounter.lastResolvedRound === encounter.round && Boolean(liveLog);
  const targetId = roundOpen
    ? encounter.selectedTarget
    : resolvedThisRound
      ? liveLog?.targetId
      : null;
  const previous = (encounter.rounds ?? []).filter(
    (entry) => !liveLog || entry.round !== liveLog.round,
  );
  const derenLine =
    encounter.combatStarted &&
    encounter.derenRoll != null &&
    encounter.id !== "a2a" &&
    encounter.id !== "a2b" &&
    encounter.id !== "b1a" &&
    !encounter.id.startsWith("b1b_") &&
    encounter.id !== "b2a" &&
    encounter.id !== "b2b"
      ? `${UI.derenCheck}: ${encounter.derenRoll}. ${a1aDerenConsequence(encounter) ?? ""}`
      : null;

  return (
    <ParchmentDialog
      open={open}
      onClose={onClose}
      returnFocus={returnFocus}
      title={combatTitle(encounter)}
      kicker={
        pendingDeren
          ? encounter.id === "a1c" ||
            encounter.id === "a2a" ||
            encounter.id === "a2b" ||
            encounter.id === "b1a" ||
            encounter.id === "b1b_strike" ||
            encounter.id === "b1b_wait" ||
            encounter.id === "b2a" ||
            encounter.id === "b2b"
            ? undefined
            : UI.derenCheck
          : UI.round.replace("{n}", String(encounter.round))
      }
    >
      {pendingDeren ? (
        <DerenCheck
          encounter={encounter}
          phase={derenPhase}
          onRoll={() => dispatch({ type: "encounterDeren" })}
          onBegin={() => {
            if (listenReady) {
              onResumeStory?.();
              return;
            }
            dispatch({ type: "encounterBegin" });
          }}
        />
      ) : (
        <>
          <div className="combat-grid">
            <CombatantCard
              name={UI.kalian}
              shield="lion"
              hp={displayHp(state, liveLog, "kalian", showDamage)}
              max={state.maxHealth}
              skill={state.combatSkill}
              participant={liveLog?.participants.find((entry) => entry.id === "kalian")}
              damage={showDamage ? damageOn(liveLog, "kalian") : 0}
              badges={
                showResult && resolvedThisRound ? rollBadges(liveLog, "kalian") : []
              }
              showDice={showResult && resolvedThisRound}
              rolling={reveal === "rolling"}
              delay={0}
              compact
            />
            <div className="combat-split" aria-hidden="true">
              <DiamondMark />
            </div>
            <div className="combat-foes">
              {visibleGuardIds(encounter).map((id, index) => (
                <CombatantCard
                  key={id}
                  name={combatantName(id, encounter)}
                  shield="tower"
                  hp={displayHp(state, liveLog, id, showDamage)}
                  max={COMBAT_STATS.guardHp}
                  skill={COMBAT_STATS.guardSkill}
                  status={statusForReveal(encounter, id, liveLog, showDamage)}
                  kind={kindForReveal(encounter, id, liveLog, showDamage)}
                  selected={targetId === id}
                  selectable={isGuardSelectable(encounter, id) && !busy}
                  participant={liveLog?.participants.find((entry) => entry.id === id)}
                  damage={showDamage ? damageOn(liveLog, id) : 0}
                  badges={
                    showResult && resolvedThisRound
                      ? rollBadges(liveLog, id)
                      : []
                  }
                  showDice={
                    showResult &&
                    resolvedThisRound &&
                    Boolean(liveLog?.participants.some((entry) => entry.id === id))
                  }
                  rolling={
                    reveal === "rolling" &&
                    Boolean(liveLog?.participants.some((entry) => entry.id === id))
                  }
                  delay={(index + 1) * 80}
                  onSelect={() => dispatch({ type: "encounterSelect", guardId: id })}
                />
              ))}
            </div>
          </div>

          <div
            className={
              reveal === "done" && resolvedThisRound && liveLog
                ? "combat-summary"
                : "combat-summary muted"
            }
            aria-live="polite"
          >
            {reveal === "done" && resolvedThisRound && liveLog ? (
              <>
                {roundLines(liveLog, encounter).map((line) => (
                  <p key={line}>{line}</p>
                ))}
                {encounter.phase === "victory" ? <p>{UI.combatWin}</p> : null}
                {encounter.phase === "defeat" ? <p>{UI.combatLoss}</p> : null}
              </>
            ) : busy ? null : livingActive(encounter).length > 1 &&
              !encounter.selectedTarget ? (
              <p>{UI.chooseTarget}</p>
            ) : null}
          </div>

          <details className="combat-help">
            <summary>{UI.combatHelpTitle}</summary>
            <p>{UI.combatHelp}</p>
          </details>

          <div className="combat-foot">
            <details className="combat-journal">
              <summary>{UI.combatLog}</summary>
              {derenLine ? <p>{derenLine}</p> : null}
              {previous.map((entry) => (
                <p key={entry.round}>
                  {UI.round.replace("{n}", String(entry.round))}:{" "}
                  {roundLines(entry, encounter).join(" ")}
                </p>
              ))}
            </details>
            <div className="combat-actions">
              {encounter.phase === "combat" && roundOpen ? (
                <>
                  <button
                    type="button"
                    className="combat-primary"
                    disabled={busy || !encounter.selectedTarget}
                    onClick={() => dispatch({ type: "encounterResolve" })}
                  >
                    {UI.throwDice}
                  </button>
                  {canUseB1aSmoke(state) ? (
                    <button
                      type="button"
                      className="combat-primary"
                      disabled={busy || !encounter.selectedTarget}
                      onClick={() =>
                        dispatch({
                          type: "encounterResolve",
                          itemId: "smoke_vial",
                        })
                      }
                    >
                      {UI.useSmokeBag}
                    </button>
                  ) : null}
                </>
              ) : null}
              {encounter.phase === "combat" &&
              encounter.lastResolvedRound === encounter.round &&
              reveal === "done" ? (
                <button
                  type="button"
                  className="combat-primary"
                  onClick={() => dispatch({ type: "encounterAdvance" })}
                >
                  {UI.nextRound}
                </button>
              ) : null}
              {(encounter.phase === "victory" || encounter.phase === "defeat") &&
              reveal === "done" ? (
                <button
                  type="button"
                  className="combat-primary"
                  onClick={() => {
                    if (onResumeStory) {
                      onResumeStory();
                      return;
                    }
                    dispatch({ type: "encounterReveal" });
                    onClose();
                  }}
                >
                  {UI.backToStory}
                </button>
              ) : null}
            </div>
          </div>
        </>
      )}
    </ParchmentDialog>
  );
}

function DerenCheck({
  encounter,
  phase,
  onRoll,
  onBegin,
}: {
  encounter: NonNullable<GameState["encounter"]>;
  phase: "idle" | "rolling" | "done";
  onRoll: () => void;
  onBegin: () => void;
}) {
  const rolled = encounter.derenRoll != null;
  const showText = rolled && phase === "done";
  const cellarParry = encounter.id === "a1c";
  const sceneRoll =
    encounter.id === "a2a" ||
    encounter.id === "a2b" ||
    encounter.id === "b1a" ||
    encounter.id === "b1b_strike" ||
    encounter.id === "b1b_wait" ||
    encounter.id === "b2b";
  const hideListen =
    encounter.id === "b2b" &&
    encounter.derenRoll != null &&
    classifyB2bRoll(encounter.derenRoll) === "high";
  const lines = hideListen ? [] : preCombatParagraphs(encounter);
  const prompt = cellarParry
    ? UI.parryPrompt
    : sceneRoll
      ? rolled
        ? null
        : UI.a2RollPrompt
      : UI.derenPrompt;
  return (
    <section className="deren-check">
      {prompt ? <p className="deren-prompt">{prompt}</p> : null}
      <div className="deren-result">
        <IvoryDie
          value={rolled ? encounter.derenRoll : undefined}
          rolling={phase === "rolling"}
        />
        {showText ? (
          <p className="deren-face">
            {UI.die} {encounter.derenRoll}
          </p>
        ) : null}
      </div>
      {showText
        ? lines.map((line) => (
            <p key={line} className="combat-summary" aria-live="polite">
              {line}
            </p>
          ))
        : null}
      <div className="combat-actions deren-actions">
        {!rolled ? (
          <button type="button" className="combat-primary" onClick={onRoll}>
            {encounter.id === "b2b"
              ? UI.toRoll
              : cellarParry || sceneRoll
                ? UI.throwDice
                : UI.throwForDeren}
          </button>
        ) : hideListen ? null : (
          <button
            type="button"
            className="combat-primary"
            disabled={phase !== "done"}
            onClick={onBegin}
          >
            {encounter.branch === "quiet" ? UI.readOn : UI.startCombat}
          </button>
        )}
      </div>
    </section>
  );
}

function statusForReveal(
  encounter: NonNullable<GameState["encounter"]>,
  id: A1aGuardId,
  log: A1aRoundLog | null,
  showAfter: boolean,
): string | null {
  const status = guardStatus(encounter, id);
  if (!log || showAfter) return status;
  const before = log.guardHp?.[id]?.before ?? 0;
  if (before > 0 && status === UI.combatDown) return null;
  return status;
}

function kindForReveal(
  encounter: NonNullable<GameState["encounter"]>,
  id: A1aGuardId,
  log: A1aRoundLog | null,
  showAfter: boolean,
): ReturnType<typeof statusKind> {
  const kind = statusKind(encounter, id);
  if (!log || showAfter) return kind;
  const before = log.guardHp?.[id]?.before ?? 0;
  if (before > 0 && kind === "down") return null;
  return kind;
}

function displayHp(
  state: GameState,
  log: A1aRoundLog | null | undefined,
  id: "kalian" | A1aGuardId,
  showAfter: boolean,
): number {
  if (id === "kalian") {
    if (log?.kalianHp) return showAfter ? log.kalianHp.after : log.kalianHp.before;
    return state.health;
  }
  const snap = log?.guardHp?.[id];
  if (snap) return showAfter ? snap.after : snap.before;
  return state.encounter?.guards[id].hp ?? 0;
}

function CombatantCard({
  name,
  shield,
  hp,
  max,
  skill,
  status,
  kind,
  selected,
  selectable,
  participant,
  damage,
  badges = [],
  showDice,
  rolling,
  delay = 0,
  compact,
  onSelect,
}: {
  name: string;
  shield: "lion" | "tower";
  hp: number;
  max: number;
  skill: number;
  status?: string | null;
  kind?: ReturnType<typeof statusKind>;
  selected?: boolean;
  selectable?: boolean;
  participant?: A1aRoundLog["participants"][number];
  damage: number;
  badges?: RollBadge[];
  showDice: boolean;
  rolling: boolean;
  delay?: number;
  compact?: boolean;
  onSelect?: () => void;
}) {
  const inner = (
    <>
      <div className="combat-card-top">
        <HeraldicShield kind={shield} />
        <div className="combat-card-copy">
          <div className="combat-name-row">
            <p className="combat-name">{name}</p>
            {selected ? <span className="combat-target-badge">{UI.target}</span> : null}
          </div>
          {status ? <p className={`combat-status ${kind ?? ""}`}>{status}</p> : null}
          <div className="combat-hp-row">
            <p className="combat-hp-label">
              {UI.health} {hp} / {max}
            </p>
            {damage > 0 ? (
              <span className="combat-delta" aria-live="polite">
                {UI.hpChangeLoss.replace("{n}", String(damage))}
              </span>
            ) : null}
          </div>
          <div className="combat-bar" aria-hidden="true">
            <span style={{ width: `${Math.max(0, Math.min(100, (hp / max) * 100))}%` }} />
          </div>
          <p className="combat-xp">
            {UI.combatXp} {skill}
          </p>
          {rolling || (showDice && participant) ? (
            <div className="combat-dice">
              <IvoryDie value={participant?.die} rolling={rolling} delay={delay} />
              {showDice && participant ? (
                <span>
                  {dieLine(participant.die, participant.skill, participant.total)}
                </span>
              ) : null}
              {showDice && badges.length ? (
                <span className="combat-badges">
                  {badges.map((badge) => (
                    <span
                      key={`${badge.kind}-${badge.label}`}
                      className={`combat-badge ${badge.kind}`}
                    >
                      {badge.label}
                    </span>
                  ))}
                </span>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </>
  );

  const className = [
    "combat-card",
    compact ? "compact" : "",
    selected ? "selected" : "",
    kind ? `inactive ${kind}` : "",
  ]
    .filter(Boolean)
    .join(" ");

  if (selectable && onSelect) {
    return (
      <button
        type="button"
        className={className}
        onClick={onSelect}
        aria-pressed={selected}
      >
        {inner}
      </button>
    );
  }
  return <div className={className}>{inner}</div>;
}
