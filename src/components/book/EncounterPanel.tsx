import { UI } from "@/content/ui";
import {
  encounterIsResolved,
  encounterMarkerLabel,
} from "@/content/combat";
import { reduce, type Action } from "@/engine/game";
import { qtyOf } from "@/engine/inventory";
import { cursorAfterHutCare } from "@/engine/reading";
import { useGame } from "@/game/GameProvider";

export function EncounterMarker({
  onOpenCombat,
}: {
  onOpenCombat: (origin: HTMLElement) => void;
}) {
  const { state } = useGame();
  const encounter = state.encounter;
  if (
    !encounter ||
    (encounter.id !== "a1a" && encounter.id !== "a1b" && encounter.id !== "a1c")
  ) {
    return null;
  }

  if (encounterIsResolved(encounter)) {
    const label = encounterMarkerLabel(encounter);
    return (
      <div className="encounter-marker" role="separator" aria-label={label}>
        <CrossedSwords />
        <p className="encounter-marker-label">{label}</p>
      </div>
    );
  }

  return (
    <section className="encounter-panel">
      <button
        type="button"
        className="choice-btn"
        onClick={(event) => onOpenCombat(event.currentTarget)}
      >
        {UI.toCombat}
      </button>
    </section>
  );
}

export function EncounterHealPanel() {
  const { state, dispatch, setCursor } = useGame();

  function applyCare(action: Action) {
    const after = reduce(state, action);
    dispatch(action);
    const cursor = cursorAfterHutCare(state, after);
    if (cursor) setCursor(cursor.sceneId, cursor.blockId, cursor.word);
  }
  const encounter = state.encounter;
  if (
    !encounter ||
    (encounter.id !== "a1a" && encounter.id !== "a1b" && encounter.id !== "a1c")
  ) {
    return null;
  }

  const revealed = encounter.aftermathRevealed;
  const canHealKalian =
    revealed && encounter.phase === "victory" && state.health < state.maxHealth;
  const canHerbal = canHealKalian && qtyOf(state.inventory, "herbal_kit") > 0;
  const canFood =
    canHealKalian &&
    qtyOf(state.inventory, "trail_food") > 0 &&
    !state.foodUsedThisTravel;
  const canTreat =
    revealed &&
    encounter.phase === "victory" &&
    encounter.derenStatus === "new_injury" &&
    !encounter.derenTreated &&
    qtyOf(state.inventory, "herbal_kit") > 0;
  const canCloth =
    revealed &&
    encounter.phase === "victory" &&
    encounter.derenStatus === "new_injury" &&
    !encounter.derenTreated &&
    !encounter.clothAid;

  if (!canHerbal && !canFood && !canTreat && !canCloth) return null;

  return (
    <section className="encounter-panel">
      <ul className="choice-list">
        {canHerbal ? (
          <li>
            <button
              type="button"
              className="choice-btn"
              onClick={() =>
                applyCare({
                  type: "encounterHeal",
                  itemId: "herbal_kit",
                  target: "kalian",
                })
              }
            >
              {UI.useHerbal}
            </button>
          </li>
        ) : null}
        {canFood ? (
          <li>
            <button
              type="button"
              className="choice-btn"
              onClick={() =>
                applyCare({
                  type: "encounterHeal",
                  itemId: "trail_food",
                  target: "kalian",
                })
              }
            >
              {UI.useFood}
            </button>
          </li>
        ) : null}
        {canTreat ? (
          <li>
            <button
              type="button"
              className="choice-btn"
              onClick={() =>
                applyCare({
                  type: "encounterHeal",
                  itemId: "herbal_kit",
                  target: "deren",
                })
              }
            >
              {UI.treatDeren}
            </button>
          </li>
        ) : null}
        {canCloth ? (
          <li>
            <button
              type="button"
              className="choice-btn"
              onClick={() => applyCare({ type: "encounterCloth" })}
            >
              {UI.clothDeren}
            </button>
          </li>
        ) : null}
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
