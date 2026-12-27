import { BOOK_FONT_REQUESTS } from "@/fonts";
import "@/index.css";
import "@/parchment.css";
import { createDomMeasurer } from "@/book/measure";
import { cursorFromBlock } from "@/engine/reading";
import { paginate, type Page } from "@/engine/paginate";
import type { FontScale } from "@/engine/types";
import {
  ALLOWLIST,
  checkLayout,
  placementKey,
  type Violation,
} from "./rules";
import {
  manuscriptSections,
  pickChangesFlow,
  sectionBlocks,
  sectionVariants,
} from "./sections";

type PageNote = {
  index: number;
  spreadIndex: number;
  side: "left" | "right";
  fill: number;
  breakReason: string;
  role: string;
};

type Measured = {
  section: string;
  scale: number;
  picked: boolean;
  pageCount: number;
  pages: PageNote[];
  violations: Violation[];
  signature: string;
  note?: string;
};

type MeasureResult = {
  pageWidth: number;
  pageHeight: number;
  results: Measured[];
};

function mountStage() {
  const root = document.querySelector("#root");
  if (!root) throw new Error("Missing #root");
  root.innerHTML = `
    <div class="book-shell">
      <div class="book-stage">
        <div class="book-spread">
          <div class="folio measure-probe"></div>
          <article class="folio left"><div class="folio-inner"></div></article>
          <article class="folio right"><div class="folio-inner"></div></article>
        </div>
      </div>
    </div>
  `;
}

function counted(measure: ReturnType<typeof createDomMeasurer>) {
  let calls = 0;
  return new Proxy(measure, {
    get(target, prop, receiver) {
      const value = Reflect.get(target, prop, receiver);
      if (typeof value !== "function") return value;
      return (...args: unknown[]) => {
        calls += 1;
        if (calls > 25000) throw new Error(`Stopped after ${calls} measurements (${String(prop)}).`);
        return value.apply(target, args);
      };
    },
  });
}

function notesFor(pages: Page[]): PageNote[] {
  return pages.map((page, index) => ({
    index: index + 1,
    spreadIndex: Math.floor(index / 2) + 1,
    side: index % 2 === 0 ? "left" : "right",
    fill: Math.round((page.fill ?? 0) * 100),
    breakReason: page.breakReason ?? "filled",
    role: page.role ?? "text",
  }));
}

function fragmentHeights(
  pages: Page[],
  measure: ReturnType<typeof createDomMeasurer>,
): Record<string, number> {
  const heights: Record<string, number> = {};
  pages.forEach((page, pageIndex) => {
    page.blocks.forEach((block, blockIndex) => {
      let height = 0;
      if (block.kind === "paragraph") {
        height = measure.paragraph(
          block.text ?? "",
          Boolean(block.dropCap),
          Boolean(block.dialogue),
          (block.wordOffset ?? 0) > 0,
        );
      } else if (block.kind === "choices") height = measure.choices(block);
      else if (block.kind === "equipment") height = measure.equipment();
      else if (block.kind === "illustration") height = measure.inlineArt();
      else if (block.kind === "encounter") height = measure.encounter();
      else return;
      heights[`${pageIndex}:${blockIndex}`] = height;
    });
  });
  return heights;
}

function layoutSignature(pages: Page[]): string {
  return (
    placementKey(pages) +
    "\n" +
    pages.map((page) => Math.round((page.fill ?? 0) * 100)).join(",")
  );
}

function mark(text: string) {
  const node = document.querySelector("#status");
  if (node) node.textContent = text;
}

async function fontsReady() {
  mark("fonts");
  const samples = ["Български текст", "Aa 0123456789 —"];
  const requests = await Promise.all(BOOK_FONT_REQUESTS.map(async (font) => ({
    font,
    faces: await Promise.all(samples.map((sample) => document.fonts.load(font, sample))),
  })));
  await document.fonts.ready;
  const missing = requests.filter(({ faces }) =>
    faces.some((subset) => subset.length === 0 || subset.some((face) => face.status !== "loaded")),
  ).map(({ font }) => font);
  if (missing.length) {
    const seen = [...document.fonts].map((face) => `${face.family} (${face.status})`).join(", ");
    throw new Error(`Fonts did not load: ${missing.join(", ")}. Seen: ${seen || "none"}`);
  }
  mark("fonts-ready");
}

async function measureAll(request: {
  sectionIds: string[];
  scales: FontScale[];
  width: number;
  quick?: boolean;
}): Promise<MeasureResult> {
  mark("measure");
  await fontsReady();
  const spread = document.querySelector(".book-spread") as HTMLElement | null;
  const inner = document.querySelector(".folio-inner") as HTMLElement | null;
  const probe = document.querySelector(".measure-probe") as HTMLElement | null;
  if (!spread || !inner || !probe) throw new Error("The page box is missing.");
  const pageWidth = inner.clientWidth;
  const pageHeight = inner.clientHeight;
  if (pageWidth < 80 || pageHeight < 200) {
    throw new Error(`Page box is ${pageWidth}×${pageHeight}px.`);
  }
  probe.style.width = `${pageWidth}px`;
  console.info(`[layout] box ${pageWidth}×${pageHeight}`);

  const variants = manuscriptSections()
    .flatMap((section) => sectionVariants(section))
    .filter(
      (variant) =>
        request.sectionIds.length === 0 || request.sectionIds.includes(variant.id),
    );

  const results: Measured[] = [];
  for (const scale of request.scales) {
    spread.style.setProperty("--book-scale", String(scale / 100));
    probe.style.setProperty("--book-scale", String(scale / 100));
    for (const variant of variants) {
      const open = sectionBlocks(variant.sceneIds, {
        equipmentConfirmed: variant.equipmentConfirmed,
      });
      mark(`paginate ${pageWidth}x${pageHeight} ${scale} ${variant.id}`);
      const measure = counted(
        createDomMeasurer(
          probe,
          variant.equipmentConfirmed ? open.state.inventory : undefined,
          open.state,
        ),
      );
      const pages = paginate(open.blocks, pageHeight, measure, { spread: true });
      const sources = open.blocks.flatMap((block) =>
        block.kind === "paragraph"
          ? [{ sceneId: block.sceneId, index: block.index, text: block.text }]
          : [],
      );
      const cursors = open.blocks.map((block) => {
        const cursor = cursorFromBlock(block);
        return { sceneId: cursor.sceneId, blockId: cursor.blockId };
      });
      const shared = {
        section: variant.id,
        width: request.width,
        scale,
        sources,
        cursors,
        lineHeight: measure.lineHeight?.() ?? 28,
        allowlist: ALLOWLIST,
      };
      const violations = request.quick
        ? []
        : checkLayout({
            ...shared,
            picked: false,
            pages,
            heights: fragmentHeights(pages, measure),
            pageHeight,
          });
      results.push({
        section: variant.id,
        scale,
        picked: false,
        pageCount: pages.length,
        pages: notesFor(pages),
        violations,
        signature: layoutSignature(pages),
      });

      const picked = sectionBlocks(variant.sceneIds, {
        picked: true,
        equipmentConfirmed: variant.equipmentConfirmed,
      });
      if (!picked.decisions.length) continue;
      const pickedMeasure = createDomMeasurer(
        probe,
        variant.equipmentConfirmed ? picked.state.inventory : undefined,
        picked.state,
      );
      const pickedPages = paginate(picked.blocks, pageHeight, pickedMeasure, {
        spread: true,
      });
      const pickedSources = picked.blocks.flatMap((block) =>
        block.kind === "paragraph"
          ? [{ sceneId: block.sceneId, index: block.index, text: block.text }]
          : [],
      );
      const pickedCursors = picked.blocks.map((block) => {
        const cursor = cursorFromBlock(block);
        return { sceneId: cursor.sceneId, blockId: cursor.blockId };
      });
      const pickedViolations = request.quick
        ? []
        : checkLayout({
            ...shared,
            picked: true,
            pages: pickedPages,
            sources: pickedSources,
            cursors: pickedCursors,
            heights: fragmentHeights(pickedPages, pickedMeasure),
            lineHeight: pickedMeasure.lineHeight?.() ?? shared.lineHeight,
            pageHeight,
          });
      let note: string | undefined;
      if (pickChangesFlow(picked.decisions)) {
        if (pickedPages.length !== pages.length) {
          note = `A small choice collapses, so the page count goes from ${pages.length} to ${pickedPages.length}.`;
        }
      } else if (
        pickedPages.length !== pages.length ||
        placementKey(pickedPages) !== placementKey(pages)
      ) {
        pickedViolations.push({
          section: variant.id,
          size: scale,
          width: request.width,
          page: 0,
          rule: "pick-reflow",
          detail: `The chosen and faded choices change the pages (${pages.length} to ${pickedPages.length}).`,
          picked: true,
        });
      }
      results.push({
        section: variant.id,
        scale,
        picked: true,
        pageCount: pickedPages.length,
        pages: notesFor(pickedPages),
        violations: pickedViolations,
        signature: layoutSignature(pickedPages),
        note,
      });
    }
  }

  return { pageWidth, pageHeight, results };
}

mountStage();

declare global {
  interface Window {
    __layout: {
      sectionIds: () => string[];
      measure: (request: {
        sectionIds: string[];
        scales: FontScale[];
        width: number;
        quick?: boolean;
      }) => Promise<MeasureResult>;
    };
  }
}

window.__layout = {
  sectionIds: () =>
    manuscriptSections().flatMap((section) =>
      sectionVariants(section).map((variant) => variant.id),
    ),
  measure: measureAll,
};
