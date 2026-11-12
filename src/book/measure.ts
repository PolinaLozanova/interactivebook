import { CATALOG } from "@/content/items";
import { SCENE_BY_ID } from "@/content/scenes";
import { UI } from "@/content/ui";
import type { Measurer } from "@/engine/paginate";
import type { StreamBlock } from "@/engine/reading";
import { wordTokens } from "@/engine/words";

export function createDomMeasurer(
  probe: HTMLElement,
  inventory?: Record<string, number>,
): Measurer {
  const heading = (block: Extract<StreamBlock, { kind: "heading" }>) => {
    probe.replaceChildren();
    if (block.kicker) {
      const kicker = document.createElement("p");
      kicker.className = "folio-kicker";
      kicker.textContent = block.kicker;
      probe.append(kicker);
    }
    if (block.title) {
      const title = document.createElement("h1");
      title.className = "folio-title";
      title.textContent = block.title;
      probe.append(title);
    }
    return [...probe.children].reduce(
      (sum, node) => sum + (node as HTMLElement).offsetHeight,
      0,
    );
  };

  const paragraph = (text: string, dropCap: boolean) => {
    probe.replaceChildren();
    const p = document.createElement("p");
    p.className = dropCap ? "folio-p drop" : "folio-p";
    p.textContent = text;
    probe.append(p);
    return p.offsetHeight;
  };

  const fitWords = (text: string, dropCap: boolean, maxHeight: number) => {
    const tokens = wordTokens(text);
    if (!tokens.length || maxHeight < 8) return { count: 0, height: 0 };
    let low = 0;
    let high = tokens.length;
    let best = { count: 0, height: 0 };
    while (low <= high) {
      const mid = Math.floor((low + high) / 2);
      if (mid === 0) {
        low = 1;
        continue;
      }
      const height = paragraph(tokens.slice(0, mid).join(" "), dropCap);
      if (height <= maxHeight) {
        best = { count: mid, height };
        low = mid + 1;
      } else {
        high = mid - 1;
      }
    }
    return best;
  };

  const choices = (block: Extract<StreamBlock, { kind: "choices" }>) => {
    const scene = SCENE_BY_ID[block.sceneId];
    probe.replaceChildren();
    const list = document.createElement("ul");
    list.className = "choice-list";
    for (const choice of scene?.choices ?? [{ id: "x", label: "…" }]) {
      const item = document.createElement("li");
      const button = document.createElement("button");
      button.className = "choice-btn";
      button.textContent = choice.label;
      item.append(button);
      list.append(item);
    }
    probe.append(list);
    return list.offsetHeight;
  };

  const equipment = () => {
    probe.replaceChildren();
    const panel = document.createElement("div");
    panel.className = "eq-panel";
    const packed = CATALOG.filter((item) => (inventory?.[item.id] ?? 0) > 0);
    if (packed.length) {
      const kicker = document.createElement("p");
      kicker.className = "folio-kicker";
      kicker.textContent = UI.backpack;
      const list = document.createElement("ul");
      list.className = "choice-list";
      for (const item of packed) {
        const row = document.createElement("li");
        row.className = "folio-p";
        const qty = inventory?.[item.id] ?? 0;
        row.textContent = qty > 1 ? `${item.name} × ${qty}` : item.name;
        list.append(row);
      }
      panel.append(kicker, list);
    } else {
      const button = document.createElement("button");
      button.className = "choice-btn";
      button.textContent = UI.chooseGear;
      panel.append(button);
    }
    probe.append(panel);
    return panel.offsetHeight;
  };

  return {
    heading,
    paragraph,
    fitWords,
    inlineArt: () => Math.round(probe.clientWidth * 0.62),
    choices,
    equipment,
    encounter: () => {
      probe.replaceChildren();
      const marker = document.createElement("div");
      marker.className = "encounter-marker";
      const swords = document.createElement("span");
      swords.className = "encounter-swords";
      swords.textContent = "⚔";
      const label = document.createElement("p");
      label.className = "encounter-marker-label";
      label.textContent = "Бой край хижата · Победа";
      marker.append(swords, label);
      probe.append(marker);
      return Math.max(marker.offsetHeight, 56);
    },
    encounterHeal: () => equipment() + 80,
  };
}
