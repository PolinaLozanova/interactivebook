import { CATALOG } from "@/content/items";
import { UI } from "@/content/ui";
import { BALANCE } from "@/content/balance";
import { occupiedSlots, qtyOf } from "@/engine/inventory";
import type { CatalogItem, ItemId } from "@/engine/types";
import { useGame } from "@/game/GameProvider";
import { ParchmentDialog } from "@/components/book/ParchmentDialog";
import { ItemIcon } from "./ItemIcon";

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
  const remaining = BALANCE.startingItemCount - used;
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
                    <ItemIcon id={item.id} />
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
          <p className="eq-pack-note">{UI.packRoom}</p>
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
                  <ItemIcon id={item.id} />
                  <span>{item.name}</span>
                </button>
              ) : (
                <div key={`empty-${index}`} className="eq-pack-slot empty">
                  <span className="eq-slot-empty">{UI.emptySlot}</span>
                </div>
              ),
            )}
          </div>
        </section>
      </div>
      <div className="combat-actions eq-dialog-actions">
        <button
          type="button"
          className={ready ? "combat-primary" : "combat-primary waiting"}
          disabled={!ready}
          onClick={confirm}
        >
          {ready
            ? UI.depart
            : remaining === 1
              ? UI.pickMoreOne
              : UI.pickMore.replace("{n}", String(remaining))}
        </button>
      </div>
    </ParchmentDialog>
  );
}
