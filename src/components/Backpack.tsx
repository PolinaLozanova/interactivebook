import { CATALOG, BASE_GEAR, CATALOG_BY_ID, GEAR_CONFISCATED_FLAG, QUEST_BY_ID } from "@/content/items";
import { UI } from "@/content/ui";
import { BALANCE } from "@/content/balance";
import { occupiedSlots, qtyOf } from "@/engine/inventory";
import type { CatalogItem, ItemId } from "@/engine/types";
import { useGame } from "@/game/GameProvider";
import { ParchmentDialog } from "./book/ParchmentDialog";
import { ItemIcon } from "./equipment/ItemIcon";

function carriedSlots(pack: Record<ItemId, number>): Array<CatalogItem | null> {
  const slots: Array<CatalogItem | null> = Array.from(
    { length: BALANCE.backpackSlots },
    () => null,
  );
  let index = 0;
  for (const item of CATALOG) {
    const qty = qtyOf(pack, item.id);
    for (let count = 0; count < qty && index < slots.length; count += 1) {
      slots[index] = item;
      index += 1;
    }
  }
  return slots;
}

export function Backpack({
  onClose,
  returnFocus,
}: {
  onClose: () => void;
  returnFocus: HTMLElement | null;
}) {
  const { state } = useGame();
  const pack = state.equipmentConfirmed ? state.inventory : state.draftLoadout;
  const used = occupiedSlots(pack);
  const slots = carriedSlots(pack);
  const entries = Object.entries(pack).filter(([, qty]) => qty > 0);
  const gearHidden = state.flags.includes(GEAR_CONFISCATED_FLAG);

  return (
    <ParchmentDialog
      open
      onClose={onClose}
      returnFocus={returnFocus}
      title={UI.backpack}
      kicker={`${UI.slots}: ${used} / ${BALANCE.backpackSlots}`}
    >
      <div className="pack-sheet">
        <p className="pack-stats">
          {UI.health}: {state.health} / {state.maxHealth} · {UI.combat}: {state.combatSkill} · {UI.will}: {state.willpower}
        </p>

        <div className="pack-board">
          {slots.map((item, index) =>
            item ? (
              <div key={`${item.id}-${index}`} className="eq-pack-slot filled">
                <ItemIcon id={item.id} />
                <span>{item.name}</span>
              </div>
            ) : (
              <div key={`empty-${index}`} className="eq-pack-slot empty">
                <span className="eq-slot-empty">{UI.emptySlot}</span>
              </div>
            ),
          )}
        </div>

        {entries.length === 0 ? (
          <p className="pack-stats">{UI.emptyPack}</p>
        ) : (
          <div>
            {entries.map(([id, qty]) => {
              const item = CATALOG_BY_ID[id];
              if (!item) return null;
              return (
                <div key={id} className="eq-item">
                  <div>
                    <p className="eq-item-name">
                      <ItemIcon id={item.id} />
                      {item.name}
                      {qty > 1 ? ` × ${qty}` : ""}
                    </p>
                    <p className="eq-item-copy">{item.description}</p>
                    <p className="eq-item-meta">{UI.noUseHere}</p>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {gearHidden ? null : (
          <section>
            <h3 className="pack-heading">{UI.baseGear}</h3>
            <ul className="pack-plain">
              {BASE_GEAR.map((item) => (
                <li key={item.id}>{item.name}</li>
              ))}
            </ul>
          </section>
        )}

        <section>
          <h3 className="pack-heading">{UI.quest}</h3>
          {state.questItems.length === 0 ? (
            <p className="pack-stats">{UI.emptyQuest}</p>
          ) : (
            <ul className="pack-plain pack-quest">
              {state.questItems.map((id) => {
                const item = QUEST_BY_ID[id];
                return (
                  <li key={id}>
                    <span className="pack-quest-name">{item?.name}</span>
                    {item ? ` — ${item.description}` : null}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </ParchmentDialog>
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
