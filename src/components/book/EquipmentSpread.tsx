import { useState } from "react";
import { CATALOG } from "@/content/items";
import { UI } from "@/content/ui";
import { BALANCE } from "@/content/balance";
import { occupiedSlots, qtyOf } from "@/engine/inventory";
import { useGame } from "@/game/GameProvider";

const ICONS: Record<string, string> = {
  herbal_kit: "✚",
  antivenom: "⚗",
  smoke_vial: "☁",
  fire_mix: "🔥",
  rope_hook: "⚓",
  lockpicks: "🗝️",
  snare: "⌘",
  steel_mirror: "◻",
  trail_rations: "🍞",
  signal_flare: "✦",
};

const PAGE_SIZE = 5;

export function EquipmentSpread({
  spread,
  readOnly,
}: {
  spread: boolean;
  readOnly: boolean;
}) {
  const { state, dispatch } = useGame();
  const source = state.equipmentConfirmed ? state.inventory : state.draftLoadout;
  const used = occupiedSlots(source);
  const ready = used === BALANCE.startingItemCount;
  const [page, setPage] = useState(0);
  const pages = Math.ceil(CATALOG.length / PAGE_SIZE);
  const slice = CATALOG.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE);
  const selected = CATALOG.filter((item) => qtyOf(source, item.id) > 0);

  const catalog = (
    <div className="folio-inner" style={{ overflow: "auto" }}>
      <p className="folio-kicker">{UI.supplies}</p>
      <p className="folio-p" style={{ fontSize: "0.95rem" }}>
        {UI.selectedOf.replace("{x}", String(used))}
      </p>
      {slice.map((item) => {
        const qty = qtyOf(source, item.id);
        return (
          <div key={item.id} className="eq-item">
            <div>
              <p className="m-0 font-semibold">
                <span className="mr-2 text-[#8a6a3a]" aria-hidden="true">
                  {ICONS[item.id] ?? "•"}
                </span>
                {item.name}
              </p>
              <p className="folio-p" style={{ fontSize: "0.92rem", margin: "0.35rem 0 0" }}>
                {item.description}
              </p>
              <p className="book-caption" style={{ textAlign: "left" }}>
                {item.kind === "consumable" ? UI.consumable : UI.reusable}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1" data-qty="true">
              <button
                type="button"
                aria-label={`${UI.minus} ${item.name}`}
                disabled={readOnly || qty === 0}
                onClick={() =>
                  dispatch({ type: "draft", itemId: item.id, delta: -1 })
                }
                className="eq-qty"
              >
                −
              </button>
              <span className="w-6 text-center font-semibold">{qty}</span>
              <button
                type="button"
                aria-label={`${UI.plus} ${item.name}`}
                disabled={readOnly || used >= BALANCE.startingItemCount}
                onClick={() =>
                  dispatch({ type: "draft", itemId: item.id, delta: 1 })
                }
                className="eq-qty"
              >
                +
              </button>
            </div>
          </div>
        );
      })}
      {pages > 1 ? (
        <div className="mt-3 flex justify-between gap-2">
          <button
            type="button"
            className="book-toolbar-btn"
            style={{ color: "#5c4a32" }}
            disabled={page === 0}
            onClick={() => setPage((value) => value - 1)}
          >
            {UI.catalogPrev}
          </button>
          <button
            type="button"
            className="book-toolbar-btn"
            style={{ color: "#5c4a32" }}
            disabled={page >= pages - 1}
            onClick={() => setPage((value) => value + 1)}
          >
            {UI.catalogNext}
          </button>
        </div>
      ) : null}
    </div>
  );

  const summary = (
    <div className="folio-inner">
      <p className="folio-kicker">{UI.selectedItems}</p>
      <p className="folio-p" style={{ fontWeight: 600 }}>
        {UI.selectedOf.replace("{x}", String(used))}
      </p>
      <div className="eq-slots" aria-hidden="true">
        {Array.from({ length: BALANCE.backpackSlots }, (_, index) => (
          <span
            key={index}
            className={index < used ? "eq-slot filled" : "eq-slot"}
          />
        ))}
      </div>
      <ul className="mt-4 list-none p-0">
        {selected.length === 0 ? (
          <li className="folio-p">{UI.emptyPack}</li>
        ) : (
          selected.map((item) => (
            <li key={item.id} className="folio-p">
              {item.name}
              {qtyOf(source, item.id) > 1 ? ` × ${qtyOf(source, item.id)}` : ""}
            </li>
          ))
        )}
      </ul>
      <button
        type="button"
        disabled={readOnly || !ready}
        onClick={() => dispatch({ type: "confirmLoadout" })}
        className="mt-4 min-h-12 w-full cursor-pointer rounded-lg bg-[#c49a5a] px-4 py-3 font-sans font-semibold text-[#161310] disabled:opacity-40"
      >
        {UI.depart}
      </button>
      {readOnly ? <p className="folio-status mt-3">{UI.reread}</p> : null}
    </div>
  );

  if (!spread) {
    return (
      <div className="folio single-leaf" style={{ overflow: "auto" }}>
        {catalog}
        {summary}
      </div>
    );
  }

  return (
    <>
      <div className="folio left">{catalog}</div>
      <div className="folio right">{summary}</div>
    </>
  );
}
