import { CATALOG } from "@/content/items";
import { UI } from "@/content/ui";
import { qtyOf } from "@/engine/inventory";
import { useGame } from "@/game/GameProvider";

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
        <ul className="choice-list">
          {packed.map((item) => (
            <li key={item.id} className="folio-p">
              {item.name}
              {qtyOf(state.inventory, item.id) > 1
                ? ` × ${qtyOf(state.inventory, item.id)}`
                : ""}
            </li>
          ))}
        </ul>
      </section>
    );
  }

  return (
    <section className="eq-panel">
      <button
        type="button"
        className="choice-btn"
        onClick={(event) => onOpen(event.currentTarget)}
      >
        {UI.chooseGear}
      </button>
    </section>
  );
}
