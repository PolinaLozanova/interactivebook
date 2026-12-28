import { applyCast } from "@/content/cast";
import { CATALOG } from "@/content/items";
import { UI } from "@/content/ui";
import { qtyOf } from "@/engine/inventory";
import { useGame } from "@/game/GameProvider";
import { ItemIcon } from "@/components/equipment/ItemIcon";

export function EquipmentPanel({
  onOpen,
}: {
  onOpen: (origin: HTMLElement) => void;
}) {
  const { state } = useGame();
  if (state.equipmentConfirmed) {
    const packed = CATALOG.filter((item) => qtyOf(state.inventory, item.id) > 0);
    return (
      <section className="eq-panel">
        <p className="folio-kicker">{UI.backpack}</p>
        {packed.length ? (
          <ul className="eq-summary-grid" role="list" aria-label={UI.backpack}>
            {packed.map((item) => {
              const qty = qtyOf(state.inventory, item.id);
              return (
                <li key={item.id} className="pack-tile eq-summary-slot" title={applyCast(item.name)}>
                  <ItemIcon id={item.id} />
                  <span className="sr-only">{applyCast(item.name)}</span>
                  {qty > 1 ? <span className="pack-tile-badge">×{qty}</span> : null}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="folio-p">{UI.emptyPack}</p>
        )}
      </section>
    );
  }

  return (
    <section className="eq-panel">
      <button
        type="button"
        className="choice-btn is-primary"
        onClick={(event) => onOpen(event.currentTarget)}
      >
        {UI.chooseGear}
      </button>
    </section>
  );
}
