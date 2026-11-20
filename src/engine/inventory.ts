import { BALANCE } from "@/content/balance";
import { CATALOG_BY_ID } from "@/content/items";
import type { ItemId } from "./types";

/** Tools that may only appear once in the starting loadout. */
const SINGLE_COPY_IDS = new Set<ItemId>([
  "rope_hook",
  "steel_mirror",
  "lockpicks",
]);

export function occupiedSlots(inventory: Record<ItemId, number>): number {
  return Object.entries(inventory).reduce((sum, [id, qty]) => {
    if (!CATALOG_BY_ID[id] || !Number.isFinite(qty) || qty <= 0) return sum;
    return sum + qty;
  }, 0);
}

export function qtyOf(
  inventory: Record<ItemId, number>,
  itemId: ItemId,
): number {
  return inventory[itemId] ?? 0;
}

export function maxDraftQty(itemId: ItemId): number {
  return SINGLE_COPY_IDS.has(itemId) ? 1 : BALANCE.startingItemCount;
}

export function setQty(
  inventory: Record<ItemId, number>,
  itemId: ItemId,
  qty: number,
): Record<ItemId, number> {
  const next = { ...inventory };
  if (qty <= 0) delete next[itemId];
  else next[itemId] = qty;
  return next;
}

export function addItem(
  inventory: Record<ItemId, number>,
  itemId: ItemId,
  qty: number,
  capacity = BALANCE.backpackSlots,
): { ok: true; inventory: Record<ItemId, number> } | { ok: false; reason: "unknown" | "capacity" } {
  if (!CATALOG_BY_ID[itemId]) return { ok: false, reason: "unknown" };
  const nextQty = qtyOf(inventory, itemId) + qty;
  const next = setQty(inventory, itemId, nextQty);
  if (occupiedSlots(next) > capacity) return { ok: false, reason: "capacity" };
  return { ok: true, inventory: next };
}

export function removeItem(
  inventory: Record<ItemId, number>,
  itemId: ItemId,
  qty: number,
): { ok: true; inventory: Record<ItemId, number> } | { ok: false } {
  if (qtyOf(inventory, itemId) < qty) return { ok: false };
  return { ok: true, inventory: setQty(inventory, itemId, qtyOf(inventory, itemId) - qty) };
}

export function consume(
  inventory: Record<ItemId, number>,
  itemId: ItemId,
): { ok: true; inventory: Record<ItemId, number> } | { ok: false } {
  const item = CATALOG_BY_ID[itemId];
  if (!item || item.kind !== "consumable") return { ok: false };
  return removeItem(inventory, itemId, 1);
}

export function heal(current: number, amount: number, max: number): number {
  return Math.min(max, current + amount);
}

export function changeDraft(
  draft: Record<ItemId, number>,
  itemId: ItemId,
  delta: number,
  limit = BALANCE.startingItemCount,
): Record<ItemId, number> {
  if (!CATALOG_BY_ID[itemId]) return draft;
  const nextQty = qtyOf(draft, itemId) + delta;
  if (nextQty < 0) return draft;
  if (nextQty > maxDraftQty(itemId)) return draft;
  const next = setQty(draft, itemId, nextQty);
  if (occupiedSlots(next) > limit) return draft;
  return next;
}

export function setDraftQty(
  draft: Record<ItemId, number>,
  itemId: ItemId,
  qty: number,
  limit = BALANCE.startingItemCount,
): Record<ItemId, number> {
  if (!CATALOG_BY_ID[itemId]) return draft;
  const clamped = Math.min(Math.max(0, qty), maxDraftQty(itemId));
  const next = setQty(draft, itemId, clamped);
  if (occupiedSlots(next) > limit) return draft;
  return next;
}

export function canConfirmLoadout(draft: Record<ItemId, number>): boolean {
  return occupiedSlots(draft) === BALANCE.startingItemCount;
}
