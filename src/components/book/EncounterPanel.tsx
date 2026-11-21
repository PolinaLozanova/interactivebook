import { UI } from "@/content/ui";
import {
  encounterIsResolved,
  encounterMarkerLabel,
  encounterOpenLabel,
} from "@/content/combat";
import { reduce, type Action } from "@/engine/game";
import {
  c1aDrainCleared,
  hutCareLocked,
  hutCareOffered,
  hutCareUsed,
  isCombatEncounter,
  isHutEncounter,
  isMillEncounter,
  listHutCareOptions,
  needsDerenCheck,
} from "@/engine/encounter";
import { cursorAfterHutCare } from "@/engine/reading";
import type { GameState, HutCareId } from "@/engine/types";
import { useGame } from "@/game/GameProvider";

const CARE_LABEL: Record<HutCareId, string> = {
  herbal: UI.useHerbal,
  food: UI.useFood,
  treat: UI.treatDeren,
  cloth: UI.clothDeren,
};

function MarkerLabel({ label }: { label: string }) {
  return (
    <div className="encounter-marker" role="separator" aria-label={label}>
      <span className="encounter-marker-rule" aria-hidden="true" />
      <CrossedSwords />
      <p className="encounter-marker-label">{label}</p>
      <span className="encounter-marker-rule" aria-hidden="true" />
    </div>
  );
}

export function EncounterMarker({
  onOpenCombat,
  stage,
  state,
  mobile,
}: {
  onOpenCombat: (origin: HTMLElement) => void;
  stage?: "drain" | "forest";
  state: GameState;
  mobile?: boolean;
}) {
  const encounter = state.encounter;
  if (!isCombatEncounter(encounter)) {
    return null;
  }

  const resumeResult = mobile && encounterIsResolved(encounter) &&
    !encounter.aftermathRevealed &&
    (encounter.id !== "c1a" || (stage === "forest") === (encounter.branch === "forest"));

  if (resumeResult) {
    return (
      <section className="encounter-panel">
        <button type="button" className="choice-btn" onClick={(event) => onOpenCombat(event.currentTarget)}>
          {UI.readOn}
        </button>
      </section>
    );
  }

  if (encounter.id === "c1a" && stage === "drain") {
    if (c1aDrainCleared(state) || encounterIsResolved(encounter)) {
      const label = c1aDrainCleared(state)
        ? UI.combatMarker
            .replace("{title}", UI.combatTitleDrain)
            .replace("{outcome}", UI.combatWin)
        : encounterMarkerLabel(encounter);
      return <MarkerLabel label={label} />;
    }
  } else if (encounter.id === "c1a" && stage === "forest") {
    if (encounter.branch !== "forest") return null;
    if (encounterIsResolved(encounter)) {
      return <MarkerLabel label={encounterMarkerLabel(encounter)} />;
    }
  } else if (encounterIsResolved(encounter)) {
    return <MarkerLabel label={encounterMarkerLabel(encounter)} />;
  }

  if (encounter.id === "c1a" && stage === "forest" && encounter.branch !== "forest") {
    return null;
  }
  if (encounterIsResolved(encounter)) return null;

  const checkPending = needsDerenCheck(encounter) && encounter.derenRoll == null;

  return (
    <section className="encounter-panel">
      <button
        type="button"
        className="choice-btn"
        onClick={(event) => onOpenCombat(event.currentTarget)}
      >
        {mobile && encounterOpenLabel(encounter) === UI.toCombat
          ? UI.startCombat
          : encounterOpenLabel(encounter)}
        {checkPending ? (
          <span className="choice-pending">{UI.toCombatCheckHint}</span>
        ) : null}
      </button>
    </section>
  );
}

export function EncounterHealPanel({ state }: { state: GameState }) {
  const { state: liveState, dispatch, setCursor } = useGame();

  function applyCare(action: Action) {
    const after = reduce(state, action);
    dispatch(action);
    const cursor = cursorAfterHutCare(state, after);
    if (cursor) setCursor(cursor.sceneId, cursor.blockId, cursor.word);
  }
  const encounter = state.encounter;
  if (!encounter) return null;
  if (!isMillEncounter(encounter) && !isHutEncounter(state.encounter)) {
    return null;
  }

  const offered = hutCareOffered(state);
  if (!offered.length) return null;

  const usable = new Set(listHutCareOptions(state));
  const locked = state !== liveState || hutCareLocked(state);

  return (
    <section className="encounter-panel">
      <ul className="choice-list">
        {offered.map((id) => {
          const used = hutCareUsed(state, id);
          const disabled = used || locked || !usable.has(id);
          return (
            <li key={id}>
              <button
                type="button"
                className={used ? "choice-btn chosen" : "choice-btn"}
                disabled={disabled}
                aria-pressed={used}
                onClick={() => {
                  if (disabled) return;
                  if (id === "herbal") {
                    applyCare({
                      type: "encounterHeal",
                      itemId: "herbal_kit",
                      target: "kalian",
                    });
                    return;
                  }
                  if (id === "treat") {
                    applyCare({
                      type: "encounterHeal",
                      itemId: "herbal_kit",
                      target: "deren",
                    });
                    return;
                  }
                  applyCare({ type: "encounterCloth" });
                }}
              >
                {CARE_LABEL[id]}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function CrossedSwords() {
  return (
    <svg
      className="encounter-swords"
      viewBox="0 0 56 28"
      aria-hidden="true"
      focusable="false"
    >
      <g
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.35"
      >
        <path d="M10 22 L44 6" />
        <path d="M41.5 4.2 h6.4 v5.2" />
        <path d="M8.4 20.4 l-3.6 3.6" />
        <path d="M18 18.6 h7.2" />
        <path d="M46 22 L12 6" />
        <path d="M8.1 4.2 h6.4 v5.2" />
        <path d="M47.6 20.4 l3.6 3.6" />
        <path d="M30.8 18.6 h7.2" />
      </g>
    </svg>
  );
}
