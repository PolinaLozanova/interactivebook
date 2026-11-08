import { UI } from "@/content/ui";
import { qtyOf } from "@/engine/inventory";
import { useGame } from "@/game/GameProvider";

export function EncounterPanel({
  onOpenCombat,
}: {
  onOpenCombat: (origin: HTMLElement) => void;
}) {
  const { state, dispatch } = useGame();
  const encounter = state.encounter;
  if (!encounter || (encounter.id !== "a1a" && encounter.id !== "a1b")) {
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

  return (
    <section className="encounter-panel">
      {!revealed ? (
        <button
          type="button"
          className="choice-btn"
          onClick={(event) => onOpenCombat(event.currentTarget)}
        >
          {UI.toCombat}
        </button>
      ) : null}

      {revealed && encounter.phase === "victory" ? (
        <ul className="choice-list">
          {canHerbal ? (
            <li>
              <button
                type="button"
                className="choice-btn"
                onClick={() =>
                  dispatch({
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
                  dispatch({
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
                  dispatch({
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
                onClick={() => dispatch({ type: "encounterCloth" })}
              >
                {UI.clothDeren}
              </button>
            </li>
          ) : null}
        </ul>
      ) : null}
    </section>
  );
}
