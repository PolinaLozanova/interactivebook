import {
  BASE_GEAR,
  CATALOG_BY_ID,
  GEAR_CONFISCATED_FLAG,
  QUEST_BY_ID,
} from "@/content/items";
import { UI } from "@/content/ui";
import { BALANCE } from "@/content/balance";
import { occupiedSlots } from "@/engine/inventory";
import { useGame } from "@/game/GameProvider";

export function Backpack({ onClose }: { onClose: () => void }) {
  const { state } = useGame();
  const used = occupiedSlots(
    state.equipmentConfirmed ? state.inventory : state.draftLoadout,
  );
  const pack = state.equipmentConfirmed ? state.inventory : state.draftLoadout;
  const entries = Object.entries(pack).filter(([, qty]) => qty > 0);

  return (
    <div
      className="fixed inset-0 z-30 grid place-items-end bg-black/70 sm:place-items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pack-title"
    >
      <div className="max-h-[90dvh] w-full overflow-y-auto rounded-t-2xl border border-line bg-panel p-5 sm:max-w-lg sm:rounded-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="pack-title" className="font-serif text-2xl text-paper">
              {UI.backpack}
            </h2>
            <p className="mt-1 text-sm text-muted">
              {UI.slots}: {used} / {BALANCE.backpackSlots}
            </p>
            <p className="mt-1 text-sm text-muted">
              {UI.health}: {state.health}/{state.maxHealth} · {UI.combat}:{" "}
              {state.combatSkill} · {UI.will}: {state.willpower}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-11 cursor-pointer rounded-lg px-3 text-sm text-muted hover:text-paper"
          >
            {UI.close}
          </button>
        </div>

        <SlotRow used={used} total={BALANCE.backpackSlots} />

        <ul className="mt-4 grid gap-3">
          {entries.length === 0 ? (
            <li className="text-sm text-muted">{UI.emptyPack}</li>
          ) : (
            entries.map(([id, qty]) => {
              const item = CATALOG_BY_ID[id];
              if (!item) return null;
              return (
                <li key={id} className="rounded-lg border border-line bg-raised px-3 py-3">
                  <p className="font-semibold text-paper">
                    {item.name}
                    {qty > 1 ? ` × ${qty}` : ""}
                  </p>
                  <p className="mt-1 text-sm leading-relaxed text-muted">
                    {item.description}
                  </p>
                  <p className="mt-2 text-xs text-bronze-dim">{UI.noUseHere}</p>
                </li>
              );
            })
          )}
        </ul>

        <h3 className="mt-6 text-sm font-semibold text-bronze">{UI.baseGear}</h3>
        <ul className="mt-2 text-sm text-paper">
          {state.flags.includes(GEAR_CONFISCATED_FLAG)
            ? null
            : BASE_GEAR.map((item) => (
                <li key={item.id}>{item.name}</li>
              ))}
        </ul>

        <h3 className="mt-6 text-sm font-semibold text-bronze">{UI.quest}</h3>
        <ul className="mt-2 grid gap-2">
          {state.questItems.length === 0 ? (
            <li className="text-sm text-muted">{UI.emptyQuest}</li>
          ) : (
            state.questItems.map((id) => {
              const item = QUEST_BY_ID[id];
              return (
                <li key={id} className="text-sm leading-relaxed text-paper">
                  <span className="font-semibold">{item?.name}</span>
                  {item ? ` — ${item.description}` : null}
                </li>
              );
            })
          )}
        </ul>
      </div>
    </div>
  );
}

export function SlotRow({ used, total }: { used: number; total: number }) {
  return (
    <div className="mt-4 flex gap-1.5" aria-hidden="true">
      {Array.from({ length: total }, (_, index) => (
        <span
          key={index}
          className={[
            "h-3 flex-1 rounded-sm",
            index < used ? "bg-bronze" : "bg-line",
          ].join(" ")}
        />
      ))}
    </div>
  );
}
