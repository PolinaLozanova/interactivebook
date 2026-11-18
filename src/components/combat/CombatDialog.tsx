import { useEffect, useRef, useState } from "react";
import { ParchmentDialog } from "@/components/book/ParchmentDialog";
import { DiamondMark, HeraldicShield } from "@/components/book/HeraldicShield";
import { IvoryDie } from "@/components/book/IvoryDie";
import {
  combatTitle,
  combatantName,
  COMBAT_STATS,
  damageOn,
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
import { classifyB3aRoll } from "@/content/b3a";
import {
  a1aDerenConsequence,
  b2bShowHideChoices,
  b3aShowChaseChoices,
  canUseB1aSmoke,
  needsDerenCheck,
  preCombatParagraphs,
} from "@/engine/encounter";
import type { A1aGuardId, A1aRoundLog, GameState } from "@/engine/types";
import { useGame } from "@/game/GameProvider";
import { getAudio } from "@/audio/audio";

type Reveal = "idle" | "rolling" | "totals" | "damage" | "done";

const DIE_STAGGER_MS = 100;
const DIE_TUMBLE_MS = 500;
const CHIP_MS = 180;
const BAR_MS = 400;

function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function rollSchedule(count: number): { dice: number; chips: number; done: number } {
  const dice = Math.min(
    DIE_TUMBLE_MS + Math.max(0, count - 1) * DIE_STAGGER_MS,
    1500 - CHIP_MS - BAR_MS,
  );
  return { dice, chips: dice + CHIP_MS, done: dice + CHIP_MS + BAR_MS };
}

function logKeyOf(log: A1aRoundLog | null): string {
  if (!log) return "";
  return `${log.round}-${log.participants.map((entry) => `${entry.id}:${entry.die}`).join(",")}`;
}

function useReveal(log: A1aRoundLog | null, roundOpen: boolean, open: boolean): Reveal {
  const [reveal, setReveal] = useState<Reveal>("idle");
  const played = useRef("");
  const logKey = logKeyOf(log);
  const diceCount = Math.max(1, log?.participants.length ?? 1);
  const seen = useRef({ logKey, roundOpen, hasLog: Boolean(log) });
  seen.current = { logKey, roundOpen, hasLog: Boolean(log) };

  useEffect(() => {
    if (!open) return;
    const current = seen.current;
    played.current = current.hasLog && !current.roundOpen ? current.logKey : "";
    setReveal(current.hasLog && !current.roundOpen ? "done" : "idle");
  }, [open]);

  useEffect(() => {
    if (!open) return;
    if (!logKey || roundOpen) {
      setReveal("idle");
      return;
    }
    if (played.current === logKey) {
      setReveal("done");
      return;
    }
    if (prefersReducedMotion()) {
      played.current = logKey;
      setReveal("done");
      getAudio().playEffect("diceRoll");
      getAudio().playEffect("hit");
      return;
    }
    setReveal("rolling");
    getAudio().playEffect("diceRoll");
    const schedule = rollSchedule(diceCount);
    const timers = [
      window.setTimeout(() => setReveal("totals"), schedule.dice),
      window.setTimeout(() => {
        setReveal("damage");
        getAudio().playEffect("hit");
      }, schedule.chips),
      window.setTimeout(() => {
        played.current = logKey;
        setReveal("done");
      }, schedule.done),
    ];
    return () => timers.forEach((id) => window.clearTimeout(id));
  }, [logKey, roundOpen, open, diceCount]);

  return reveal;
}

function useRoundCrossfade(
  round: number | undefined,
  open: boolean,
): { phase: "steady" | "out" | "in"; label: number | undefined } {
  const [phase, setPhase] = useState<"steady" | "out" | "in">("steady");
  const [label, setLabel] = useState(round);
  const shown = useRef(round);

  useEffect(() => {
    if (!open || round == null) {
      shown.current = round;
      setLabel(round);
      setPhase("steady");
      return;
    }
    if (shown.current == null || shown.current === round) {
      shown.current = round;
      setLabel(round);
      return;
    }
    if (prefersReducedMotion()) {
      shown.current = round;
      setLabel(round);
      setPhase("steady");
      return;
    }
    setPhase("out");
    const swap = window.setTimeout(() => {
      shown.current = round;
      setLabel(round);
      setPhase("in");
    }, 140);
    const end = window.setTimeout(() => setPhase("steady"), 320);
    return () => {
      window.clearTimeout(swap);
      window.clearTimeout(end);
    };
  }, [round, open]);

  return { phase, label };
}

function useSavedDie(value: number | undefined, open: boolean): "idle" | "rolling" | "done" {
  const [phase, setPhase] = useState<"idle" | "rolling" | "done">("idle");
  const played = useRef<number | undefined>(undefined);

  useEffect(() => {
    if (!open) return;
    played.current = value;
    setPhase(value != null ? "done" : "idle");
  }, [open]);

  useEffect(() => {
    if (!open) return;
    if (value == null) {
      setPhase("idle");
      return;
    }
    if (played.current === value) {
      setPhase("done");
      return;
    }
    if (prefersReducedMotion()) {
      played.current = value;
      setPhase("done");
      getAudio().playEffect("diceRoll");
      return;
    }
    setPhase("rolling");
    getAudio().playEffect("diceRoll");
    const timer = window.setTimeout(() => {
      played.current = value;
      setPhase("done");
    }, DIE_TUMBLE_MS);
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
  const listenReady = Boolean(
    encounter && (b2bShowHideChoices(state) || b3aShowChaseChoices(state)),
  );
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
  const roundFade = useRoundCrossfade(encounter?.round, open && !pendingDeren);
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
  const armed = reveal !== "idle";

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
    encounter.id !== "b2b" &&
    encounter.id !== "b3a" &&
    encounter.id !== "b3b"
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
            encounter.id === "b2b" ||
            encounter.id === "b3a" ||
            encounter.id === "b3b"
            ? undefined
            : UI.derenCheck
          : (
            <span className={roundFade.phase === "out" ? "combat-round-fade is-out" : "combat-round-fade"}>
              {UI.round.replace("{n}", String(roundFade.label ?? encounter.round))}
            </span>
          )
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
            <div className="combat-side">
              <CombatantCard
                name={UI.kalian}
                shield="lion"
                hp={displayHp(state, liveLog, "kalian", showDamage)}
                max={state.maxHealth}
                skill={state.combatSkill}
                damage={armed ? damageOn(liveLog, "kalian") : 0}
                chipsVisible={showResult}
                chipsArriving={reveal === "totals"}
                badges={armed ? rollBadges(liveLog, "kalian") : []}
              />
              <DiceTable
                encounter={encounter}
                log={liveLog}
                rolling={reveal === "rolling"}
                showFaces={showResult && resolvedThisRound}
                swap={roundFade.phase === "out"}
              />
            </div>
            <div className="combat-split" aria-hidden="true">
              <DiamondMark />
            </div>
            <div className="combat-foes">
              {visibleGuardIds(encounter).map((id) => (
                <CombatantCard
                  key={id}
                  name={combatantName(id, encounter)}
                  shield="tower"
                  hp={displayHp(state, liveLog, id, showDamage)}
                  max={COMBAT_STATS.guardHp}
                  skill={COMBAT_STATS.guardSkill}
                  status={
                    statusForReveal(encounter, id, liveLog, showDamage) ??
                    (willFall(liveLog, id) ? UI.combatDown : null)
                  }
                  statusPending={!showDamage && willFall(liveLog, id)}
                  kind={kindForReveal(encounter, id, liveLog, showDamage)}
                  selected={targetId === id}
                  selectable={isGuardSelectable(encounter, id) && !busy}
                  damage={armed ? damageOn(liveLog, id) : 0}
                  chipsVisible={showResult}
                  chipsArriving={reveal === "totals"}
                  badges={
                    armed ? rollBadges(liveLog, id) : []
                  }
                  onSelect={() => dispatch({ type: "encounterSelect", guardId: id })}
                />
              ))}
            </div>
          </div>

          <div className="combat-summary" aria-live="polite">
            <p>{roundNarration(encounter, liveLog, reveal, resolvedThisRound)}</p>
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
              encounter.lastResolvedRound === encounter.round ? (
                <button
                  type="button"
                  className="combat-primary"
                  disabled={reveal !== "done"}
                  onClick={() => dispatch({ type: "encounterAdvance" })}
                >
                  {UI.nextRound}
                </button>
              ) : null}
              {(encounter.phase === "victory" || encounter.phase === "defeat") ? (
                <button
                  type="button"
                  className="combat-primary"
                  disabled={reveal !== "done"}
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
    encounter.id === "b2b" ||
    encounter.id === "b3a" ||
    encounter.id === "b3b";
  const hideListen =
    (encounter.id === "b2b" &&
      encounter.derenRoll != null &&
      classifyB2bRoll(encounter.derenRoll) === "high") ||
    (encounter.id === "b3a" &&
      encounter.derenRoll != null &&
      classifyB3aRoll(encounter.derenRoll) === "high");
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
            {encounter.id === "b2b" ||
            encounter.id === "b3a" ||
            encounter.id === "b3b"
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

function roundNarration(
  encounter: NonNullable<GameState["encounter"]>,
  log: A1aRoundLog | null,
  reveal: Reveal,
  resolved: boolean,
): string {
  if (reveal === "rolling" || reveal === "totals" || reveal === "damage") {
    return UI.diceRolling;
  }
  if (reveal === "done" && resolved && log) {
    const lines = roundLines(log, encounter);
    if (encounter.phase === "victory") lines.push(UI.combatWonLine);
    if (encounter.phase === "defeat") lines.push(UI.combatLostLine);
    return lines.join(" ");
  }
  if (encounter.selectedTarget) {
    return UI.rollAgainst.replace(
      "{name}",
      combatantName(encounter.selectedTarget, encounter),
    );
  }
  return UI.chooseTarget;
}

function willFall(log: A1aRoundLog | null, id: A1aGuardId): boolean {
  const snap = log?.guardHp?.[id];
  return Boolean(snap && snap.before > 0 && snap.after <= 0);
}

function diceIds(
  encounter: NonNullable<GameState["encounter"]>,
  log: A1aRoundLog | null,
): Array<"kalian" | A1aGuardId> {
  if (log?.participants.length) {
    const rolled = log.participants.map((entry) => entry.id);
    return ["kalian", ...rolled.filter((id) => id !== "kalian")];
  }
  const guards = visibleGuardIds(encounter).filter((id) => {
    const guard = encounter.guards[id];
    return guard.active && guard.hp > 0 && !guard.held && !guard.trapped;
  });
  return ["kalian", ...guards];
}

function DiceTable({
  encounter,
  log,
  rolling,
  showFaces,
  swap,
}: {
  encounter: NonNullable<GameState["encounter"]>;
  log: A1aRoundLog | null;
  rolling: boolean;
  showFaces: boolean;
  swap: boolean;
}) {
  const ids = diceIds(encounter, showFaces || rolling ? log : null);
  return (
    <div className={swap ? "combat-dice-table combat-round-fade is-out" : "combat-dice-table combat-round-fade"}>
      {ids.map((id, index) => {
        const participant = log?.participants.find((entry) => entry.id === id);
        const spinning = rolling && Boolean(participant);
        return (
          <figure key={id} className="combat-die">
            <IvoryDie
              value={showFaces || spinning ? participant?.die : undefined}
              rolling={spinning}
              delay={index * DIE_STAGGER_MS}
              duration={DIE_TUMBLE_MS}
            />
            <figcaption>{combatantName(id, encounter)}</figcaption>
          </figure>
        );
      })}
    </div>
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
  statusPending = false,
  kind,
  selected,
  selectable,
  damage,
  chipsVisible = false,
  chipsArriving = false,
  badges = [],
  onSelect,
}: {
  name: string;
  shield: "lion" | "tower";
  hp: number;
  max: number;
  skill: number;
  status?: string | null;
  statusPending?: boolean;
  kind?: ReturnType<typeof statusKind>;
  selected?: boolean;
  selectable?: boolean;
  damage: number;
  chipsVisible?: boolean;
  chipsArriving?: boolean;
  badges?: RollBadge[];
  onSelect?: () => void;
}) {
  const chipClass = chipsVisible ? (chipsArriving ? "shown" : "settled") : "";
  const inner = (
    <>
      <div className="combat-card-top">
        <HeraldicShield kind={shield} />
        <div className="combat-card-copy">
          <div className="combat-name-row">
            <p className="combat-name">{name}</p>
            <span className="combat-name-marks">
              {status && (statusPending || kind === "down") ? (
                <span
                  className={["combat-status", "down", statusPending ? "is-pending" : ""]
                    .filter(Boolean)
                    .join(" ")}
                  aria-hidden={statusPending}
                >
                  {status}
                </span>
              ) : null}
              {selected ? <span className="combat-target-badge">{UI.target}</span> : null}
            </span>
          </div>
          {status && !statusPending && kind !== "down" ? (
            <p className={`combat-status ${kind ?? ""}`}>{status}</p>
          ) : null}
          <div className="combat-hp-row">
            <p className="combat-hp-label">
              {UI.health} {hp} / {max}
            </p>
            {damage > 0 ? (
              <span className="combat-delta-slot">
                <span
                  className={["combat-delta", chipClass].filter(Boolean).join(" ")}
                  aria-hidden={!chipsVisible}
                >
                  {UI.hpChangeLoss.replace("{n}", String(damage))}
                </span>
              </span>
            ) : null}
          </div>
          <div className="combat-bar" aria-hidden="true">
            <span style={{ width: `${Math.max(0, Math.min(100, (hp / max) * 100))}%` }} />
          </div>
          <p className="combat-xp">
            {UI.combatXp} {skill}
          </p>
          {badges.length ? (
            <span className="combat-badges">
              {badges.map((badge) => (
                <span
                  key={`${badge.kind}-${badge.label}`}
                  className={["combat-badge", badge.kind, chipClass].filter(Boolean).join(" ")}
                  aria-hidden={!chipsVisible}
                >
                  {badge.label}
                </span>
              ))}
            </span>
          ) : null}
        </div>
      </div>
    </>
  );

  const className = [
    "combat-card",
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
