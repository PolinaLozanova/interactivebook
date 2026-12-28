import { useEffect, useMemo, useRef, useState } from "react";
import {
  BASE_GEAR,
  CATALOG,
  CATALOG_BY_ID,
  GEAR_CONFISCATED_FLAG,
  QUEST_BY_ID,
} from "@/content/items";
import { applyCast } from "@/content/cast";
import { canInspectQuestItem, type InspectableQuestId } from "@/content/questInspection";
import { UI } from "@/content/ui";
import { BALANCE } from "@/content/balance";
import { occupiedSlots, qtyOf } from "@/engine/inventory";
import type { CatalogItem, ItemId } from "@/engine/types";
import { useGame } from "@/game/GameProvider";
import { ParchmentDialog } from "./book/ParchmentDialog";
import { ItemIcon } from "./equipment/ItemIcon";
import { QuestItemInspection } from "./book/QuestItemInspection";

/** One catalog entry per occupied slot - matches the 8-slot capacity. */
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
  const [inspectId, setInspectId] = useState<InspectableQuestId | null>(null);
  const inspection = inspectId && canInspectQuestItem(state, inspectId) ? inspectId : null;
  const lastInspected = useRef<InspectableQuestId | null>(null);
  const backButton = useRef<HTMLButtonElement>(null);
  const inspectButtons = useRef<Partial<Record<InspectableQuestId, HTMLButtonElement | null>>>({});

  useEffect(() => {
    if (inspection) backButton.current?.focus({ preventScroll: true });
    else if (lastInspected.current) {
      inspectButtons.current[lastInspected.current]?.focus();
      lastInspected.current = null;
    }
  }, [inspection]);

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
      onBack={inspection ? () => setInspectId(null) : undefined}
      returnFocus={returnFocus}
      title={inspection ? applyCast(QUEST_BY_ID[inspection]!.name) : UI.backpack}
      kicker={inspection ? undefined : `${UI.slots}: ${used} / ${BALANCE.backpackSlots}`}
      className={inspection ? "pack-dialog quest-inspection-dialog" : "pack-dialog"}
      fit
      footer={inspection ? (
        <button ref={backButton} className="choice-btn quest-inspection-back" type="button" onClick={() => setInspectId(null)}>
          Обратно към раницата
        </button>
      ) : undefined}
    >
      {inspection ? <QuestItemInspection key={inspection} id={inspection} /> : <div className="pack-sheet">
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
        </div>

        <div className="pack-layout">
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
                  aria-label={applyCast(item.name)}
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
                <h3 className="pack-detail-name">{applyCast(selected.name)}</h3>
                {selectedQty > 1 ? (
                  <p className="pack-detail-qty">×{selectedQty}</p>
                ) : null}
                <p className="pack-detail-copy">{applyCast(selected.description)}</p>
              </>
            ) : (
              <p className="pack-empty">{UI.emptyPack}</p>
            )}
          </aside>

          <div className="pack-main">
            {gearHidden ? null : (
              <section className="pack-section">
                <h3 className="pack-heading">{UI.baseGear}</h3>
                <ul className="pack-plain">
                  {BASE_GEAR.map((item) => (
                    <li key={item.id}>{applyCast(item.name)}</li>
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
                        {item && canInspectQuestItem(state, id) ? (
                          <button type="button" className="pack-quest-name pack-quest-inspect"
                            ref={(element) => { inspectButtons.current[id] = element; }}
                            aria-label={`Разгледай: ${applyCast(item.name)}`}
                            onClick={() => { lastInspected.current = id; setInspectId(id); }}>
                            {applyCast(item.name)}
                          </button>
                        ) : <span className="pack-quest-name">{item ? applyCast(item.name) : ""}</span>}
                        {item ? ` - ${applyCast(item.description)}` : null}
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </div>
        </div>
      </div>}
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
