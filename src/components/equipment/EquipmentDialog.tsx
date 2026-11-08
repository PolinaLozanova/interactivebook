import { CATALOG } from "@/content/items";
import { UI } from "@/content/ui";
import { BALANCE } from "@/content/balance";
import { occupiedSlots, qtyOf } from "@/engine/inventory";
import type { CatalogItem, ItemId } from "@/engine/types";
import { useGame } from "@/game/GameProvider";
import { ParchmentDialog } from "@/components/book/ParchmentDialog";

const ICONS: Record<string, string> = {
  herbal_kit: "✚",
  antidote: "⚗",
  smoke_vial: "☁",
  fire_mix: "🔥",
  rope_hook: "⚓",
  lockpicks: "🗝️",
  leg_trap: "⌘",
  steel_mirror: "◻",
  trail_food: "🍞",
  signal_flare: "✦",
};

function packSlots(draft: Record<ItemId, number>): Array<CatalogItem | null> {
  const slots: Array<CatalogItem | null> = Array.from(
    { length: BALANCE.backpackSlots },
    () => null,
  );
  let index = 0;
  for (const item of CATALOG) {
    const qty = qtyOf(draft, item.id);
    for (let count = 0; count < qty && index < slots.length; count += 1) {
      slots[index] = item;
      index += 1;
    }
  }
  return slots;
}

export function EquipmentDialog({
  open,
  onClose,
  returnFocus,
}: {
  open: boolean;
  onClose: () => void;
  returnFocus: HTMLElement | null;
}) {
  const { state, dispatch } = useGame();
  const used = occupiedSlots(state.draftLoadout);
  const ready = used === BALANCE.startingItemCount;
  const slots = packSlots(state.draftLoadout);

  function confirm() {
    if (!ready) return;
    dispatch({ type: "confirmLoadout" });
    onClose();
  }

  return (
    <ParchmentDialog
      open={open && !state.equipmentConfirmed}
      onClose={onClose}
      returnFocus={returnFocus}
      title={UI.supplies}
      kicker={UI.selectedOf.replace("{x}", String(used))}
    >
      <div className="eq-dialog-grid">
        <section className="eq-catalog" aria-label={UI.supplies}>
          {CATALOG.map((item) => {
            const qty = qtyOf(state.draftLoadout, item.id);
            return (
              <div key={item.id} className="eq-item">
                <div>
                  <p className="eq-item-name">
                    <span className="eq-item-icon" aria-hidden="true">
                      {ICONS[item.id] ?? "•"}
                    </span>
                    {item.name}
                  </p>
                  <p className="eq-item-copy">{item.description}</p>
                  <p className="eq-item-meta">
                    {item.kind === "consumable" ? UI.consumable : UI.reusable}
                  </p>
                </div>
                <div className="eq-item-qty" data-qty="true">
                  <button
                    type="button"
                    className="eq-qty"
                    aria-label={`${UI.minus} ${item.name}`}
                    disabled={qty === 0}
                    onClick={() =>
                      dispatch({ type: "draft", itemId: item.id, delta: -1 })
                    }
                  >
                    −
                  </button>
                  <span className="eq-item-count">{qty}</span>
                  <button
                    type="button"
                    className="eq-qty"
                    aria-label={`${UI.plus} ${item.name}`}
                    disabled={used >= BALANCE.startingItemCount}
                    onClick={() =>
                      dispatch({ type: "draft", itemId: item.id, delta: 1 })
                    }
                  >
                    +
                  </button>
                </div>
              </div>
            );
          })}
        </section>
        <section className="eq-pack" aria-label={UI.backpack}>
          <p className="eq-pack-title">{UI.backpack}</p>
          <p className="eq-item-meta">
            {UI.slots}: {used} / {BALANCE.backpackSlots}
          </p>
          <div className="eq-pack-grid">
            {slots.map((item, index) =>
              item ? (
                <button
                  key={`${item.id}-${index}`}
                  type="button"
                  className="eq-pack-slot filled"
                  onClick={() =>
                    dispatch({ type: "draft", itemId: item.id, delta: -1 })
                  }
                  aria-label={`${UI.minus} ${item.name}`}
                >
                  <span className="eq-item-icon" aria-hidden="true">
                    {ICONS[item.id] ?? "•"}
                  </span>
                  {item.name}
                </button>
              ) : (
                <div key={`empty-${index}`} className="eq-pack-slot" />
              ),
            )}
          </div>
        </section>
      </div>
      <div className="combat-actions eq-dialog-actions">
        <p className="eq-dialog-count">
          {UI.selectedOf.replace("{x}", String(used))}
        </p>
        <button
          type="button"
          className="combat-primary"
          disabled={!ready}
          onClick={confirm}
        >
          {UI.depart}
        </button>
      </div>
    </ParchmentDialog>
  );
}
