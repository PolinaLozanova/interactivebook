import { CATALOG } from "@/content/items";
import { SCENE_BY_ID } from "@/content/scenes";
import { HUT_CARE_LABEL, UI } from "@/content/ui";
import {
  storyChoiceDisplay,
} from "@/engine/choiceLabel";
import { choicesForScene } from "@/engine/c1a_choices";
import { hutCareOffered, hutCareUsed } from "@/engine/encounter";
import type { Measurer } from "@/engine/paginate";
import {
  committedChoiceId,
  isChoicePrompt,
  stateForReread,
  type StreamBlock,
} from "@/engine/reading";
import type { GameState } from "@/engine/types";
import { wordTokens } from "@/engine/words";

export function createDomMeasurer(
  probe: HTMLElement,
  inventory?: Record<string, number>,
  state?: GameState,
): Measurer {
  let boxEdges = { before: 0, after: 0 };

  const readMargin = (node: HTMLElement) => {
    const style = getComputedStyle(node);
    return {
      before: Number.parseFloat(style.marginTop) || 0,
      after: Number.parseFloat(style.marginBottom) || 0,
    };
  };

  const measureNode = (node: HTMLElement) => {
    boxEdges = readMargin(node);
    return node.offsetHeight;
  };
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
    const nodes = [...probe.children] as HTMLElement[];
    const height = nodes.reduce((sum, node) => sum + node.offsetHeight, 0);
    if (nodes.length) {
      const first = readMargin(nodes[0]!);
      const last = readMargin(nodes[nodes.length - 1]!);
      boxEdges = { before: first.before, after: last.after };
    }
    return height;
  };

  const paragraph = (
    text: string,
    dropCap: boolean,
    dialogue = false,
    continued = false,
  ) => {
    probe.replaceChildren();
    const p = document.createElement("p");
    p.className = [
      "folio-p",
      dropCap ? "drop" : "",
      dialogue ? "dialogue" : "",
      continued ? "continued" : "",
      isChoicePrompt(text) ? "is-prompt" : "",
    ]
      .filter(Boolean)
      .join(" ");
    p.textContent = text;
    probe.append(p);
    return measureNode(p);
  };

  const fitWords = (
    text: string,
    dropCap: boolean,
    maxHeight: number,
    dialogue = false,
    continued = false,
  ) => {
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
      const height = paragraph(
        tokens.slice(0, mid).join(" "),
        dropCap,
        dialogue,
        continued,
      );
      if (height <= maxHeight) {
        best = { count: mid, height };
        low = mid + 1;
      } else {
        high = mid - 1;
      }
    }
    return best;
  };

  const listedChoices = (block: Extract<StreamBlock, { kind: "choices" }>) => {
    const scene = SCENE_BY_ID[block.sceneId];
    return scene?.check
      ? [{ id: "roll_story_check", label: UI.storyRollPrompt }]
      : state
        ? choicesForScene(stateForReread(state, block.sceneId), block.sceneId)
        : (scene?.choices ?? [{ id: "x", label: "…" }]);
  };

  const choices = (block: Extract<StreamBlock, { kind: "choices" }>) => {
    const scene = SCENE_BY_ID[block.sceneId];
    const chosen = state ? committedChoiceId(state, block.sceneId) : null;
    if (block.weight === "micro" && chosen) {
      const choice = scene?.choices?.find((item) => item.id === chosen);
      probe.replaceChildren();
      const line = document.createElement("p");
      line.className = "choice-picked";
      line.textContent = choice ? storyChoiceDisplay(choice, chosen).label : "";
      probe.append(line);
      return Math.max(measureNode(line), 24);
    }
    probe.replaceChildren();
    const list = document.createElement("ul");
    list.className = "choice-list story-choice-list";
    const listed = listedChoices(block).slice(block.choiceStart, block.choiceEnd);
    for (const choice of listed) {
      const item = document.createElement("li");
      const display = storyChoiceDisplay(
        choice,
        chosen,
        state?.inventory,
        state?.health,
        state?.maxHealth,
      );
      const button = document.createElement("button");
      button.className = display.className;
      button.disabled = display.selected || display.unavailable;
      button.textContent = display.label;
      if (display.note) {
        const note = document.createElement("span");
        note.className = "choice-need";
        note.textContent = display.note;
        button.append(note);
      }
      item.append(button);
      list.append(item);
    }
    probe.append(list);
    return measureNode(list);
  };

  const equipment = () => {
    probe.replaceChildren();
    const panel = document.createElement("div");
    panel.className = "eq-panel";
    if (inventory) {
      const kicker = document.createElement("p");
      kicker.className = "folio-kicker";
      kicker.textContent = UI.backpack;
      panel.append(kicker);
      const packed = CATALOG.filter((item) => (inventory[item.id] ?? 0) > 0);
      const list = document.createElement("ul");
      list.className = "eq-summary-grid";
      for (let index = 0; index < packed.length; index += 1) {
        const slot = document.createElement("li");
        slot.className = "pack-tile eq-summary-slot";
        list.append(slot);
      }
      if (packed.length) {
        panel.append(list);
      } else {
        const empty = document.createElement("p");
        empty.className = "folio-p";
        empty.textContent = UI.emptyPack;
        panel.append(empty);
      }
    } else {
      const button = document.createElement("button");
      button.className = "choice-btn";
      button.textContent = UI.chooseGear;
      panel.append(button);
    }
    probe.append(panel);
    return measureNode(panel);
  };

  return {
    heading,
    paragraph,
    fitWords,
    sceneDivider: () => {
      const divider = document.createElement("div");
      divider.className = "folio-scene-divider";
      probe.replaceChildren(divider);
      return measureNode(divider);
    },
    lineHeight: () => {
      const height = paragraph("Аа", false);
      return height > 0 ? height : 28;
    },
    inlineArt: () => {
      probe.replaceChildren();
      const figure = document.createElement("figure");
      figure.className = "book-art";
      const frame = document.createElement("div");
      frame.className = "book-art-frame";
      const caption = document.createElement("figcaption");
      caption.className = "book-caption";
      caption.textContent = "\u00a0";
      figure.append(frame, caption);
      probe.append(figure);
      const height = measureNode(figure);
      return height > 0 ? height : Math.round(probe.clientWidth * 0.625);
    },
    choices,
    equipment,
    encounter: () => {
      probe.replaceChildren();
      const marker = document.createElement("div");
      marker.className = "encounter-marker";
      const ruleBefore = document.createElement("span");
      ruleBefore.className = "encounter-marker-rule";
      const swords = document.createElement("span");
      swords.className = "encounter-swords";
      const label = document.createElement("p");
      label.className = "encounter-marker-label";
      label.textContent = "Бой край хижата · Победа";
      const ruleAfter = document.createElement("span");
      ruleAfter.className = "encounter-marker-rule";
      marker.append(ruleBefore, swords, label, ruleAfter);
      probe.append(marker);
      const markerHeight = Math.max(measureNode(marker), 56);
      const markerEdges = boxEdges;

      probe.replaceChildren();
      const panel = document.createElement("section");
      panel.className = "encounter-panel";
      const button = document.createElement("button");
      button.className = "choice-btn";
      button.textContent = UI.toCombat;
      panel.append(button);
      probe.append(panel);
      const panelHeight = measureNode(panel);
      if (markerEdges.before + markerHeight >= boxEdges.before + panelHeight) {
        boxEdges = markerEdges;
        return markerHeight;
      }
      return panelHeight;
    },
    encounterHeal: () => {
      probe.replaceChildren();
      const panel = document.createElement("section");
      panel.className = "encounter-panel";
      const list = document.createElement("ul");
      list.className = "choice-list";
      const offered = state ? hutCareOffered(state) : (["herbal"] as const);
      for (const id of offered) {
        const item = document.createElement("li");
        const button = document.createElement("button");
        button.className = "choice-btn";
        button.textContent = HUT_CARE_LABEL[id];
        if (state && hutCareUsed(state, id)) button.classList.add("chosen");
        item.append(button);
        list.append(item);
      }
      panel.append(list);
      probe.append(panel);
      return measureNode(panel);
    },
    edges: () => boxEdges,
    choiceCount: (block) => block.weight === "micro" && state && committedChoiceId(state, block.sceneId)
      ? 1
      : listedChoices(block).length,
  };
}
