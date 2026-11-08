import { A1A } from "@/content/a1a";
import { UI } from "@/content/ui";
import { qtyOf } from "@/engine/inventory";
import type { A1aGuardId, GameState } from "@/engine/types";
import { useGame } from "@/game/GameProvider";

function nameOf(id: "kalian" | A1aGuardId): string {
  if (id === "kalian") return UI.kalian;
  return id === "g1" ? UI.guard1 : UI.guard2;
}

function guardNote(state: GameState, id: A1aGuardId): string {
  const guard = state.encounter?.guards[id];
  if (!guard) return "";
  if (guard.held) return UI.heldGuard;
  if (guard.hp <= 0) return UI.down;
  if (!guard.active && guard.joinsAtRound) {
    return UI.arrivesRound.replace("{n}", String(guard.joinsAtRound));
  }
  return `${guard.hp}/${A1A.guardHp}`;
}

export function EncounterPanel({ readOnly }: { readOnly: boolean }) {
  const { state, dispatch } = useGame();
  const encounter = state.encounter;
  if (!encounter || encounter.id !== "a1a") return null;

  const active = (["g1", "g2"] as const).filter(
    (id) => encounter.guards[id].active && encounter.guards[id].hp > 0,
  );
  const inCombat = encounter.phase === "combat";
  const roundOpen = inCombat && encounter.lastResolvedRound !== encounter.round;
  const canHealKalian = encounter.phase === "victory" && state.health < state.maxHealth;
  const canHerbal =
    canHealKalian && qtyOf(state.inventory, "herbal_kit") > 0;
  const canFood =
    canHealKalian &&
    qtyOf(state.inventory, "trail_food") > 0 &&
    !state.foodUsedThisTravel;
  const canTreat =
    encounter.phase === "victory" &&
    encounter.derenStatus === "new_injury" &&
    !encounter.derenTreated &&
    qtyOf(state.inventory, "herbal_kit") > 0;
  const canCloth =
    encounter.phase === "victory" &&
    encounter.derenStatus === "new_injury" &&
    !encounter.derenTreated &&
    !encounter.clothAid;

  return (
    <section className="encounter-panel">
      <p className="folio-kicker">
        {UI.round.replace("{n}", String(encounter.round))}
      </p>
      <p className="folio-p" style={{ marginTop: "0.35rem" }}>
        {UI.kalian}: {state.health}/{state.maxHealth} · {UI.combat}:{" "}
        {state.combatSkill}
      </p>
      <p className="folio-p">
        {UI.guard1}: {guardNote(state, "g1")}
      </p>
      <p className="folio-p">
        {UI.guard2}: {guardNote(state, "g2")}
      </p>

      {encounter.lastRound ? (
        <div className="encounter-log">
          {(encounter.lastRound.participants ?? []).map((entry) => (
            <p key={`${encounter.lastRound?.round}-${entry.id}`} className="folio-p">
              {nameOf(entry.id)}: {UI.die} {entry.die} + {entry.skill} = {entry.total}
            </p>
          ))}
          {(encounter.lastRound.hits ?? []).length === 0 ? (
            <p className="folio-p">{UI.noHit}</p>
          ) : (
            encounter.lastRound.hits.map((hit, index) => (
              <p key={`${hit.from}-${hit.to}-${index}`} className="folio-p">
                {hit.to === "kalian"
                  ? `${nameOf(hit.from)} ${UI.hitKalian.replace("{n}", String(hit.amount))}`
                  : `${nameOf(hit.from)} ${UI.hitGuard
                      .replace("{n}", String(hit.amount))
                      .replace("{name}", nameOf(hit.to))}`}
              </p>
            ))
          )}
        </div>
      ) : null}

      {inCombat ? (
        <>
          <p className="folio-status">{UI.chooseTarget}</p>
          <ul className="choice-list">
            {(roundOpen ? active : (["g1", "g2"] as const).filter((id) => encounter.guards[id].hp > 0 && !encounter.guards[id].held)).map(
              (id) => (
              <li key={id}>
                <button
                  type="button"
                  className={
                    encounter.selectedTarget === id
                      ? "choice-btn chosen"
                      : "choice-btn"
                  }
                  disabled={readOnly}
                  aria-pressed={encounter.selectedTarget === id}
                  onClick={() => dispatch({ type: "encounterSelect", guardId: id })}
                >
                  {UI.target}: {nameOf(id)}
                </button>
              </li>
            ))}
            <li>
              <button
                type="button"
                className="choice-btn"
                disabled={readOnly || !roundOpen || !encounter.selectedTarget}
                onClick={() => dispatch({ type: "encounterResolve" })}
              >
                {UI.throwDice}
              </button>
            </li>
          </ul>
        </>
      ) : null}

      {encounter.phase === "victory" ? (
        <ul className="choice-list">
          {canHerbal ? (
            <li>
              <button
                type="button"
                className="choice-btn"
                disabled={readOnly}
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
                disabled={readOnly}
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
                disabled={readOnly}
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
                disabled={readOnly}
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
