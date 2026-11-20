import { useEffect, useMemo, useState } from "react";
import {
  BASE_GEAR,
  CATALOG,
  CATALOG_BY_ID,
  GEAR_CONFISCATED_FLAG,
  QUEST_BY_ID,
} from "@/content/items";
import { UI } from "@/content/ui";
import { BALANCE } from "@/content/balance";
import { occupiedSlots, qtyOf } from "@/engine/inventory";
import type { CatalogItem, ItemId } from "@/engine/types";
import { useGame } from "@/game/GameProvider";
import { ParchmentDialog } from "./book/ParchmentDialog";
import { ItemIcon } from "./equipment/ItemIcon";

/** One catalog entry per occupied slot — matches the 8-slot capacity. */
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
  const slots = useMemo(() => carriedSlots(pack), [pack]);
  const firstFilled = slots.find((item) => item != null)?.id ?? null;
  const gearHidden = state.flags.includes(GEAR_CONFISCATED_FLAG);
  const [selectedId, setSelectedId] = useState<ItemId | null>(firstFilled);

  useEffect(() => {
    if (selectedId && qtyOf(pack, selectedId) > 0) return;
    setSelectedId(firstFilled);
  }, [pack, selectedId, firstFilled]);

  const selected = selectedId ? CATALOG_BY_ID[selectedId] : undefined;
  const selectedQty = selectedId ? qtyOf(pack, selectedId) : 0;

  return (
    <ParchmentDialog
      open
      onClose={onClose}
      returnFocus={returnFocus}
      title={UI.backpack}
      kicker={`${UI.slots}: ${used} / ${BALANCE.backpackSlots}`}
      className="pack-dialog"
    >
      <div className="pack-sheet">
        <div className="pack-stats" aria-live="polite">
          <span className="pack-stat">
            <span className="pack-stat-label">{UI.health}</span>
            <span className="pack-stat-value">
              {state.health} / {state.maxHealth}
            </span>
          </span>
          <span className="pack-stat">
            <span className="pack-stat-label">{UI.combat}</span>
            <span className="pack-stat-value">{state.combatSkill}</span>
          </span>
          <span className="pack-stat">
            <span className="pack-stat-label">{UI.will}</span>
            <span className="pack-stat-value">{state.willpower}</span>
          </span>
        </div>

        <div className="pack-layout">
          <div className="pack-main">
            <section className="pack-board" aria-label={UI.backpack}>
              {slots.map((item, index) =>
                item ? (
                  <button
                    key={`${item.id}-${index}`}
                    type="button"
                    className={[
                      "pack-tile",
                      item.id === selectedId ? "is-active" : "",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                    aria-pressed={item.id === selectedId}
                    aria-label={item.name}
                    onClick={() => setSelectedId(item.id)}
                  >
                    <ItemIcon id={item.id} />
                  </button>
                ) : (
                  <div key={`empty-${index}`} className="pack-tile is-empty">
                    <span className="eq-slot-empty">{UI.emptySlot}</span>
                  </div>
                ),
              )}
            </section>

            {gearHidden ? null : (
              <section className="pack-section">
                <h3 className="pack-heading">{UI.baseGear}</h3>
                <ul className="pack-plain">
                  {BASE_GEAR.map((item) => (
                    <li key={item.id}>{item.name}</li>
                  ))}
                </ul>
              </section>
            )}

            <section className="pack-section">
              <h3 className="pack-heading">{UI.quest}</h3>
              {state.questItems.length === 0 ? (
                <p className="pack-empty">{UI.emptyQuest}</p>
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

          <aside
            className={[
              "pack-detail",
              selected && selectedQty > 0 ? "" : "is-empty",
            ]
              .filter(Boolean)
              .join(" ")}
            aria-live="polite"
          >
            {selected && selectedQty > 0 ? (
              <>
                <ItemIcon id={selected.id} large className="pack-detail-art" />
                <h3 className="pack-detail-name">{selected.name}</h3>
                {selectedQty > 1 ? (
                  <p className="pack-detail-qty">×{selectedQty}</p>
                ) : null}
                <p className="pack-detail-copy">{selected.description}</p>
              </>
            ) : (
              <p className="pack-empty">{UI.emptyPack}</p>
            )}
          </aside>
        </div>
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
