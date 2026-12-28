import { useState } from "react";
import { usePhone } from "@/components/phone/usePhone";
import { STARTING_CATALOG } from "@/content/items";
import { applyCast } from "@/content/cast";
import { UI } from "@/content/ui";
import { BALANCE } from "@/content/balance";
import {
  maxDraftQty,
  occupiedSlots,
  qtyOf,
} from "@/engine/inventory";
import type { ItemId } from "@/engine/types";
import { useGame } from "@/game/GameProvider";
import { ParchmentDialog } from "@/components/book/ParchmentDialog";
import { ItemIcon } from "./ItemIcon";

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
  const compact = usePhone();
  /** On a phone the use of a thing opens under its name. */
  const [readId, setReadId] = useState<ItemId | null>(null);

  function changeQty(itemId: ItemId, delta: number) {
    dispatch({ type: "draft", itemId, delta });
  }

  function confirm() {
    if (!ready) return;
    dispatch({ type: "confirmLoadout" });
    onClose();
  }

  const footerLabel = ready
    ? UI.continue
    : used === 0
      ? UI.pickStart.replace("{n}", String(remaining))
      : remaining === 1
        ? UI.pickMoreOne
        : UI.pickMore.replace("{n}", String(remaining));

  const footer = (
    <div className="eq-list-foot">
      <button
        type="button"
        className={ready ? "combat-primary" : "combat-primary waiting"}
        disabled={!ready}
        onClick={confirm}
      >
        {footerLabel}
      </button>
    </div>
  );

  return (
    <ParchmentDialog
      open={open && !state.equipmentConfirmed}
      onClose={onClose}
      returnFocus={returnFocus}
      title={UI.supplies}
      kicker={UI.selectedOf.replace("{x}", String(used))}
      className={compact ? "eq-list-dialog is-compact" : "eq-list-dialog"}
      fit="list"
      footer={footer}
    >
      <ul className="eq-list" aria-label={UI.supplies}>
        {STARTING_CATALOG.map((item) => {
          const qty = qtyOf(state.draftLoadout, item.id);
          const maxQty = maxDraftQty(item.id);
          const canIncrease = qty < maxQty && used < BALANCE.startingItemCount;
          const canDecrease = qty > 0;
          return (
            <li
              key={item.id}
              className={["eq-list-row", qty > 0 ? "is-taken" : "", compact && item.id === readId ? "is-read" : ""]
                .filter(Boolean)
                .join(" ")}
            >
              <ItemIcon id={item.id} className="eq-list-art" />
              <div className="eq-list-copy">
                {compact ? (
                  <button type="button" className="eq-list-open" aria-expanded={item.id === readId}
                    onClick={() => setReadId(item.id === readId ? null : item.id)}>
                    <span className="eq-list-name">{applyCast(item.name)}</span>
                    {item.id === readId ? (
                      <span className="eq-list-desc">{applyCast(item.description)}</span>
                    ) : null}
                  </button>
                ) : (
                  <>
                    <h3 className="eq-list-name">{applyCast(item.name)}</h3>
                    <p className="eq-list-desc">{applyCast(item.description)}</p>
                  </>
                )}
              </div>
              <div className="eq-item-qty" data-qty="true">
                <button
                  type="button"
                  className="eq-qty"
                  aria-label={`${UI.minus} ${applyCast(item.name)}`}
                  disabled={!canDecrease}
                  onClick={() => changeQty(item.id, -1)}
                >
                  −
                </button>
                <span className="eq-item-count">{qty}</span>
                <button
                  type="button"
                  className="eq-qty"
                  aria-label={`${UI.plus} ${applyCast(item.name)}`}
                  disabled={!canIncrease}
                  onClick={() => changeQty(item.id, 1)}
                >
                  +
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </ParchmentDialog>
  );
}
