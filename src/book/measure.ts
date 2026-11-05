import type { Measurer } from "@/engine/paginate";
import type { StreamBlock } from "@/engine/reading";
import { wordTokens } from "@/engine/words";

export function createDomMeasurer(probe: HTMLElement): Measurer {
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

  return {
    heading,
    paragraph,
    fitWords,
    inlineArt: () => Math.round(probe.clientWidth * 0.62),
  };
}
