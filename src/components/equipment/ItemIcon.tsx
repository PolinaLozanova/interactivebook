import type { ItemId } from "@/engine/types";

const ITEM_IMAGE_IDS = new Set([
  "herbal_kit",
  "antidote",
  "smoke_vial",
  "fire_mix",
  "rope_hook",
  "lockpicks",
  "leg_trap",
  "steel_mirror",
  "signal_flare",
]);

export function itemImageSrc(id: ItemId): string | null {
  if (!ITEM_IMAGE_IDS.has(id)) return null;
  return `/images/items/${id}.png`;
}

export function ItemIcon({
  id,
  className,
  large,
}: {
  id: ItemId;
  className?: string;
  large?: boolean;
}) {
  const src = itemImageSrc(id);
  if (src) {
    return (
      <img
        className={["eq-item-art", large ? "eq-item-art-large" : "", className]
          .filter(Boolean)
          .join(" ")}
        src={src}
        alt=""
        draggable={false}
      />
    );
  }

  return (
    <svg
      className={["eq-item-icon", className].filter(Boolean).join(" ")}
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <circle
        cx="12"
        cy="12"
        r="3"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
      />
    </svg>
  );
}
