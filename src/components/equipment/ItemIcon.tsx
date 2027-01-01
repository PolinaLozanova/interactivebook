import type { ItemId } from "@/engine/types";
import { itemPicture } from "@/content/film";

export function ItemIcon({ id, className, large }: { id: ItemId; className?: string; large?: boolean }) {
  return (
    <img
      className={["eq-item-art", large ? "eq-item-art-large" : "", className].filter(Boolean).join(" ")}
      src={itemPicture(id)}
      alt=""
      draggable={false}
    />
  );
}
