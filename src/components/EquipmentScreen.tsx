import { CATALOG } from "@/content/items";
import { UI } from "@/content/ui";
import { BALANCE } from "@/content/balance";
import { occupiedSlots, qtyOf } from "@/engine/inventory";
import { useGame, useScene } from "@/game/GameProvider";
import { SlotRow } from "./Backpack";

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

export function EquipmentScreen() {
  const scene = useScene();
  const { state, dispatch } = useGame();
  const used = occupiedSlots(state.draftLoadout);
  const ready = used === BALANCE.startingItemCount;

  return (
    <div className="mx-auto max-w-3xl px-5 py-8">
      {scene?.kicker ? (
        <p className="text-sm text-bronze">{scene.kicker}</p>
      ) : null}
      {scene?.paragraphs.map((paragraph, index) => (
        <p
          key={index}
          className="mt-4 font-serif text-[1.05rem] leading-8 text-paper"
        >
          {paragraph}
        </p>
      ))}

      <p className="mt-6 text-sm font-semibold text-bronze">
        {UI.selectedOf.replace("{x}", String(used))}
      </p>
      <SlotRow used={used} total={BALANCE.backpackSlots} />

      <ul className="mt-5 grid gap-3">
        {CATALOG.map((item) => {
          const qty = qtyOf(state.draftLoadout, item.id);
          return (
            <li
              key={item.id}
              className="rounded-xl border border-line bg-raised px-4 py-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold text-paper">
                    <span className="mr-2 text-bronze" aria-hidden="true">
                      {ICONS[item.id] ?? "•"}
                    </span>
                    {item.name}
                  </p>
                  <p className="mt-2 text-sm leading-relaxed text-muted">
                    {item.description}
                  </p>
                  <p className="mt-2 text-xs text-bronze-dim">
                    {item.kind === "consumable" ? UI.consumable : UI.reusable}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    aria-label={`${UI.minus} ${item.name}`}
                    disabled={qty === 0}
                    onClick={() =>
                      dispatch({ type: "draft", itemId: item.id, delta: -1 })
                    }
                    className="min-h-11 min-w-11 cursor-pointer rounded-lg border border-line text-lg disabled:opacity-30"
                  >
                    −
                  </button>
                  <span className="w-6 text-center font-semibold">{qty}</span>
                  <button
                    type="button"
                    aria-label={`${UI.plus} ${item.name}`}
                    disabled={used >= BALANCE.startingItemCount}
                    onClick={() =>
                      dispatch({ type: "draft", itemId: item.id, delta: 1 })
                    }
                    className="min-h-11 min-w-11 cursor-pointer rounded-lg border border-line text-lg disabled:opacity-30"
                  >
                    +
                  </button>
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      <button
        type="button"
        disabled={!ready}
        onClick={() => dispatch({ type: "confirmLoadout" })}
        className="mt-6 min-h-12 w-full cursor-pointer rounded-lg bg-bronze px-4 py-3 font-semibold text-ink disabled:cursor-not-allowed disabled:opacity-40"
      >
        {UI.depart}
      </button>
    </div>
  );
}
