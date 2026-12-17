import { A1B_TEXT } from "@/content/a1b";
import { B1A_TEXT } from "@/content/b1a";
import { B1B_IDS, B1B_TEXT, isB1bEncounterId } from "@/content/b1b";
import { B2A_TEXT } from "@/content/b2a";
import { B2B_TEXT } from "@/content/b2b";
import { applyCast } from "@/content/cast";
import { resolveParagraphs } from "@/content/finale";
import { KILNS_MILL_OPENING, KILNS_SCENE_ID, KILNS_TEXT, kilnsExtraParagraphs } from "@/content/kilns";
import { SCENE_BY_ID, START_SCENE_ID } from "@/content/scenes";
import { UI } from "@/content/ui";
import { UPPER_ROAD_SCENE_ID, upperRoadExtraParagraphs } from "@/content/upper_road";
import {
  b1aClosingParagraphs,
  b1aShowSevarChoices,
  b1bClosingParagraphs,
  b1bShowSevarChoices,
  b2aClosingParagraphs,
  b2aShowSevarChoices,
  b2bClosingParagraphs,
  b2bShowHideChoices,
  c1aBridgeParagraphs,
  encounterAftermathLines,
  encounterIntroParagraphs,
  hutCareOutcomeParagraphs,
  showEncounterHealBlock,
  showEncounterPanel,
} from "./encounter";
import { continueReading, storyCheckResult } from "./transitions";
import type { GameState, ReadingCursor, Scene, SceneId } from "./types";

export type DecisionWeight = "fork" | "micro";

const MICRO_DECISION_SCENES = new Set<string>([
  "b1a",
  B1B_IDS.strike,
  "b2a",
  "b2b",
  "c1b",
  "c1b_tower",
]);

const CHOICE_PROMPT = "Как ще постъпиш?";
const LEGACY_ROUTE_EQUIPMENT: Readonly<Record<string, SceneId>> = {
  a_arrival: "a_equipment",
  b_arrival: "b_equipment",
  c_arrival: "c_equipment",
};

export function decisionWeight(sceneId: SceneId): DecisionWeight {
  return MICRO_DECISION_SCENES.has(sceneId) ? "micro" : "fork";
}

export function isDialogueText(text: string): boolean {
  const trimmed = text.trimStart();
  return (
    trimmed.startsWith("—") ||
    trimmed.startsWith("- ") ||
    trimmed.startsWith("„")
  );
}

export function isChoicePrompt(text: string): boolean {
  const trimmed = text.trim();
  return trimmed === CHOICE_PROMPT ||
    trimmed === "Как ще отговориш?" ||
    trimmed === "Къде ще устроите засадата?" ||
    trimmed === "Накъде ще тръгнеш?" ||
    /Какво ще попиташ\s*\??\s*$/u.test(trimmed);
}

export function sceneOpensSection(sceneId: SceneId): boolean {
  if (sceneId === START_SCENE_ID) return true;
  return Object.values(SCENE_BY_ID).some(
    (scene) =>
      decisionWeight(scene.id) === "fork" &&
      scene.choices?.some((choice) => choice.to === sceneId),
  );
}

type ParagraphBlock = {
  id: string;
  kind: "paragraph";
  sceneId: SceneId;
  index: number;
  text: string;
  dropCap: boolean;
  dialogue?: boolean;
  ritualThought?: boolean;
  decisionRole?: "lead" | "prompt";
};

export type StreamBlock = { sectionStart?: boolean } & (
  | {
      id: string;
      kind: "heading";
      sceneId: SceneId;
      kicker?: string;
      title?: string;
    }
  | ParagraphBlock
  | {
      id: string;
      kind: "illustration";
      sceneId: SceneId;
      layout: "full" | "inline";
      src?: string;
      alt: string;
      opening?: boolean;
    }
  | { id: string; kind: "choices"; sceneId: SceneId; weight?: DecisionWeight }
  | { id: string; kind: "equipment"; sceneId: SceneId; gate?: boolean }
  | {
      id: string;
      kind: "encounter";
      sceneId: SceneId;
      stage?: "drain" | "forest";
    }
  | { id: string; kind: "encounterHeal"; sceneId: SceneId }
  | { id: string; kind: "unwritten"; sceneId: SceneId }
  | { id: string; kind: "ornament"; sceneId: SceneId }
  | { id: string; kind: "sceneDivider"; sceneId: SceneId }
);

export function sceneLabel(scene: Scene): string {
  if (scene.kind === "unwritten") return UI.unwrittenTitle;
  return applyCast(scene.title ?? scene.kicker ?? scene.paragraphs[0]?.slice(0, 48) ?? "");
}

export function buildStream(state: GameState): StreamBlock[] {
  const blocks: StreamBlock[] = [];
  for (const sceneId of state.visited) {
    const scene = SCENE_BY_ID[sceneId];
    if (!scene) continue;
    const sceneBlocks = blocksForScene(scene, stateForReread(state, sceneId));
    if (blocks.length && SHARED_SCENE_OPENINGS.has(sceneId)) {
      const start = sceneBlocks.findIndex((block) =>
        block.kind === "paragraph" && isSharedSceneOpening(sceneId, block.text));
      if (start >= 0) {
        sceneBlocks.splice(start, 0, { id: `${sceneId}:scene-divider`, kind: "sceneDivider", sceneId });
      }
    }
    blocks.push(...sceneBlocks);
  }
  return annotateStream(blocks);
}

const SHARED_SCENE_OPENINGS = new Set([
  UPPER_ROAD_SCENE_ID,
  KILNS_SCENE_ID,
  "a3b_kilns",
  "b1a_capture",
  "b1a_cell",
  "b2b_capture",
  "b2b_cell",
  "b3a_kilns",
  "b3a_follow_cart",
  "b3b_follow_cart",
  "c2c_cell",
  "kilns_boat",
  "kilns_path",
  "bank_after",
  "seat_road",
  "rite",
  "cell_yard",
  "cell_question",
  "finale_end",
  "edrian",
  "rite_edrian",
  "vael",
]);

function isSharedSceneOpening(sceneId: SceneId, text: string): boolean {
  if (sceneId === "b3a_follow_cart") {
    const opening = SCENE_BY_ID.b1b_follow_cart?.paragraphs.at(-6);
    return opening != null && text === applyCast(opening);
  }
  if (sceneId === KILNS_SCENE_ID) {
    return text === applyCast(KILNS_TEXT.river) || text === applyCast(KILNS_MILL_OPENING);
  }
  if (sceneId === "b1a_capture" || sceneId === "b2b_capture") {
    return text.startsWith("Зад теб още долита скърцането на водното колело");
  }
  return true;
}

export function stateForReread(state: GameState, sceneId: SceneId): GameState {
  if (state.encounter?.id === sceneId) return state;
  const encounter = state.pastEncounters?.find((past) => past.id === sceneId);
  return encounter ? { ...state, encounter } : state;
}

function pushParagraphs(
  blocks: StreamBlock[],
  scene: Scene,
  texts: string[],
  startIndex: number,
) {
  texts.forEach((text, offset) => {
    const index = startIndex + offset;
    const dialogue = isDialogueText(text);
    blocks.push({
      id: `${scene.id}:p:${index}`,
      kind: "paragraph",
      sceneId: scene.id,
      index,
      text: applyCast(text),
      ritualThought: scene.id === "rite" && text === UI.title,
      dialogue,
      dropCap: Boolean(scene.title) && index === 0 && !dialogue,
    });
    if (
      scene.illustration &&
      !scene.illustration.opening &&
      scene.illustration.afterParagraph === index
    ) {
      blocks.push({
        id: `${scene.id}:art`,
        kind: "illustration",
        sceneId: scene.id,
        layout: scene.illustration.layout,
        src: scene.illustration.src,
        alt: applyCast(scene.illustration.alt),
      });
    }
  });
}

export function blocksForScene(scene: Scene, state?: GameState): StreamBlock[] {
  const blocks: StreamBlock[] = [];

  if (scene.illustration?.opening) {
    blocks.push({
      id: `${scene.id}:art`,
      kind: "illustration",
      sceneId: scene.id,
      layout: scene.illustration.layout,
      src: scene.illustration.src,
      alt: applyCast(scene.illustration.alt),
      opening: true,
    });
  }

  if (scene.kind === "unwritten") {
    blocks.push({
      id: `${scene.id}:unwritten`,
      kind: "unwritten",
      sceneId: scene.id,
    });
    return blocks;
  }

  const source = resolveParagraphs(scene, state);
  const paragraphs = scene.id === "c1b_armory" && state
    ? source.flatMap((paragraph) => {
      if (paragraph.startsWith("— Добре — казваш. — Ще говорим, като се измъкнем.") &&
          state.visited.includes("c1b_tower_low")) {
        return ["Поглеждаш към стената. Долу си видял колко работа е струвало разчистването. Алден още не ти е казал защо е искал да го спре.", paragraph];
      }
      if (paragraph === "— И ти ли го видя?" &&
          state.visited.includes("c_briefing") &&
          !state.flags.includes("orven_named")) {
        return ["— Какво? Сигурен ли си?"];
      }
      return [paragraph];
    })
    : source;
  // Older saves already read the journey at the end of their route-specific packing scene.
  const legacyEquipment = LEGACY_ROUTE_EQUIPMENT[scene.id];
  const firstParagraph = legacyEquipment && state?.visited.includes(legacyEquipment) ? 1 : 0;
  const visibleParagraphs = scene.id === "c2c_cell" && state?.visited.includes("c3a_wait")
    ? [
        ...paragraphs.slice(0, -2),
        "— Като го доведоха, Орвен се сети откъде го познава. Виждал го е с Бренор във Варден.",
        CHOICE_PROMPT,
      ]
    : paragraphs;
  const roadParagraphs = scene.id === UPPER_ROAD_SCENE_ID && state
    ? upperRoadExtraParagraphs(state)
    : visibleParagraphs;
  // The roll button already renders a standalone prompt for story checks.
  const lastParagraph = scene.check && roadParagraphs.at(-1)?.trim() === UI.storyRollPrompt
    ? -1
    : undefined;
  pushParagraphs(blocks, scene, roadParagraphs.slice(firstParagraph, lastParagraph), firstParagraph);

  if (scene.kind === "equipment") {
    blocks.push({
      id: `${scene.id}:equipment`,
      kind: "equipment",
      sceneId: scene.id,
      gate: !state?.equipmentConfirmed,
    });
    if (state?.equipmentConfirmed && scene.closingParagraphs?.length) {
      pushParagraphs(
        blocks,
        scene,
        scene.closingParagraphs,
        scene.paragraphs.length,
      );
    }
  }

  if (scene.id === KILNS_SCENE_ID && state) {
    pushParagraphs(
      blocks,
      scene,
      kilnsExtraParagraphs(state),
      scene.paragraphs.length,
    );
  }

  const delayedChoices =
    scene.id === "b1a" ||
    scene.id === B1B_IDS.strike ||
    scene.id === "b2a" ||
    scene.id === "b2b";
  const showChoices = Boolean(scene.choices?.length || (scene.check && (!state || storyCheckResult(state, scene.id) === undefined)));
  if (showChoices && !delayedChoices && (scene.kind !== "equipment" || state?.equipmentConfirmed)) {
    blocks.push({
      id: `${scene.id}:choices`,
      kind: "choices",
      sceneId: scene.id,
    });
  }

  if (scene.id === "c1a" && state?.encounter?.id === "c1a") {
    const intro = encounterIntroParagraphs(state);
    let extraIndex = scene.paragraphs.length;
    pushParagraphs(blocks, scene, intro, extraIndex);
    extraIndex += intro.length;
    blocks.push({
      id: `${scene.id}:encounter`,
      kind: "encounter",
      sceneId: scene.id,
      stage: "drain",
    });
    if (
      state.encounter.phase === "defeat" &&
      state.encounter.branch !== "forest" &&
      state.encounter.aftermathRevealed
    ) {
      const after = encounterAftermathLines(state);
      pushParagraphs(blocks, scene, after, extraIndex);
    } else if (
      state.flags.includes("c1a_drain_won") ||
      state.encounter.branch === "forest"
    ) {
      const bridge = c1aBridgeParagraphs(state);
      pushParagraphs(blocks, scene, bridge, extraIndex);
      extraIndex += bridge.length;
      blocks.push({
        id: `${scene.id}:encounter:forest`,
        kind: "encounter",
        sceneId: scene.id,
        stage: "forest",
      });
      if (
        state.encounter.branch === "forest" &&
        state.encounter.aftermathRevealed
      ) {
        const after = encounterAftermathLines(state);
        pushParagraphs(blocks, scene, after, extraIndex);
      }
    }
  } else if (
    (scene.id === "a1a" ||
      scene.id === "a1b" ||
      scene.id === "a1c" ||
      scene.id === "b1a" ||
      isB1bEncounterId(scene.id) ||
      scene.id === "b2a" ||
      scene.id === "b2b" ||
      scene.id === "c1c" ||
      scene.id === "edrian" ||
      scene.id === "rite_edrian" ||
      scene.id === "vael") &&
    state?.encounter?.id === scene.id
  ) {
    const intro = encounterIntroParagraphs(state);
    pushParagraphs(blocks, scene, intro, scene.paragraphs.length);
    if (state.encounter.branch !== "quiet") {
      blocks.push({
        id: `${scene.id}:encounter`,
        kind: "encounter",
        sceneId: scene.id,
      });
    }
    if (state.encounter.aftermathRevealed) {
      const after = encounterAftermathLines(state);
      pushParagraphs(
        blocks,
        scene,
        after,
        scene.paragraphs.length + intro.length,
      );
      if (showEncounterHealBlock(state)) {
        blocks.push({
          id: `${scene.id}:encounterHeal`,
          kind: "encounterHeal",
          sceneId: scene.id,
        });
      }
      const closing = hutCareOutcomeParagraphs(state);
      if ((scene.id === "a1a" || scene.id === "a1c") &&
          state.visited.includes(UPPER_ROAD_SCENE_ID) &&
          state.encounter.phase === "victory" && state.encounter.derenStatus !== "dead") {
        closing.push(A1B_TEXT.afterHorse, A1B_TEXT.afterGuide, A1B_TEXT.afterParting);
      }
      pushParagraphs(blocks, scene, closing, scene.paragraphs.length + intro.length + after.length);
    }
  }

  if (scene.id === "b2a" && state) {
    const closingStart =
      scene.paragraphs.length +
      (state.encounter?.id === "b2a"
        ? encounterIntroParagraphs(state).length +
          (state.encounter.aftermathRevealed
            ? encounterAftermathLines(state).length
            : 0)
        : 0);
    const closing = b2aClosingParagraphs(state);
    let extraIndex = closingStart;
    if (b2aShowSevarChoices(state)) {
      pushParagraphs(blocks, scene, [B2A_TEXT.how], extraIndex);
      extraIndex += 1;
      blocks.push({
        id: `${scene.id}:choices`,
        kind: "choices",
        sceneId: scene.id,
      });
    }
    pushParagraphs(blocks, scene, closing, extraIndex);
  }

  if (scene.id === "b2b" && state) {
    const closingStart =
      scene.paragraphs.length +
      (state.encounter?.id === "b2b"
        ? encounterIntroParagraphs(state).length +
          (state.encounter.aftermathRevealed
            ? encounterAftermathLines(state).length
            : 0)
        : 0);
    const closing = b2bClosingParagraphs(state);
    let extraIndex = closingStart;
    if (b2bShowHideChoices(state)) {
      pushParagraphs(blocks, scene, [B2B_TEXT.how], extraIndex);
      extraIndex += 1;
      blocks.push({
        id: `${scene.id}:choices`,
        kind: "choices",
        sceneId: scene.id,
      });
    }
    pushParagraphs(blocks, scene, closing, extraIndex);
  }

  if (scene.id === "b1a" && state) {
    const closingStart =
      scene.paragraphs.length +
      (state.encounter?.id === "b1a"
        ? encounterIntroParagraphs(state).length +
          (state.encounter.aftermathRevealed
            ? encounterAftermathLines(state).length
            : 0)
        : 0);
    const closing = b1aClosingParagraphs(state);
    let extraIndex = closingStart;
    if (b1aShowSevarChoices(state)) {
      pushParagraphs(blocks, scene, [B1A_TEXT.how], extraIndex);
      extraIndex += 1;
      blocks.push({
        id: `${scene.id}:choices`,
        kind: "choices",
        sceneId: scene.id,
      });
    }
    pushParagraphs(blocks, scene, closing, extraIndex);
  }

  if (isB1bEncounterId(scene.id) && state) {
    const closingStart =
      scene.paragraphs.length +
      (state.encounter?.id === scene.id
        ? encounterIntroParagraphs(state).length +
          (state.encounter.aftermathRevealed
            ? encounterAftermathLines(state).length
            : 0)
        : 0);
    const closing = b1bClosingParagraphs(state);
    let extraIndex = closingStart;
    if (b1bShowSevarChoices(state)) {
      pushParagraphs(blocks, scene, [B1B_TEXT.how], extraIndex);
      extraIndex += 1;
      blocks.push({
        id: `${scene.id}:choices`,
        kind: "choices",
        sceneId: scene.id,
      });
    }
    pushParagraphs(blocks, scene, closing, extraIndex);
  }

  return blocks;
}

export function revealLinearContinuations(state: GameState): GameState {
  let next = state;
  for (let step = 0; step < 40; step += 1) {
    if (!canUnlockForward(next)) break;
    const scene = SCENE_BY_ID[next.sceneId];
    if (!scene?.continueTo) break;
    const destination = SCENE_BY_ID[scene.continueTo];
    if (!destination) break;
    if (destination.kind === "unwritten") break;
    next = continueReading(next);
  }
  return next;
}

export function advanceReading(state: GameState): GameState {
  const scene = SCENE_BY_ID[state.sceneId];
  if (!canUnlockForward(state) || !scene?.continueTo) return state;
  const destination = SCENE_BY_ID[scene.continueTo];
  if (destination?.kind === "equipment" || destination?.kind === "unwritten") {
    return continueReading(state);
  }
  return revealLinearContinuations(continueReading(state));
}

export function continueAfterHutCare(state: GameState): GameState {
  if (showEncounterPanel(state) || !canUnlockForward(state)) return state;
  return advanceReading(state);
}

export function cursorAfterHutCare(
  before: GameState,
  after: GameState,
): ReadingCursor | null {
  if (showEncounterHealBlock(after) && after.encounter) {
    return {
      sceneId: after.encounter.id,
      blockId: "encounterHeal",
      word: 0,
    };
  }
  if (after.sceneId !== before.sceneId) {
    return defaultCursor(after.sceneId);
  }
  return null;
}

export function attemptEnded(state: GameState): boolean {
  const defeated = state.health <= 0 || state.encounter?.phase === "defeat";
  if (!defeated || state.encounter?.phase === "combat") return false;
  return !canUnlockForward(state);
}

const BOOK_ENDING_SCENES = new Set([
  "finale_end",
  "land_death",
  "bank_death",
  "cell_death",
  "edrian_death",
  "vael_death",
]);

export function isBookEnding(state: GameState): boolean {
  return attemptEnded(state) || BOOK_ENDING_SCENES.has(state.sceneId);
}

export function canUnlockForward(state: GameState): boolean {
  const scene = SCENE_BY_ID[state.sceneId];
  if (!scene) return false;
  if (scene.kind === "unwritten") return false;
  if (scene.kind === "equipment" && !state.equipmentConfirmed) return false;
  if (scene.continueTo && state.visited.includes(scene.continueTo)) return false;
  if (state.encounter && state.encounter.id === scene.id) {
    if (
      state.encounter.phase !== "victory" ||
      !state.encounter.aftermathRevealed
    ) {
      return false;
    }
  }
  if (scene.id === "b1a") {
    if (b1aShowSevarChoices(state)) {
      return state.decisions.some((entry) => entry.sceneId === "b1a");
    }
    return Boolean(scene.continueTo);
  }
  if (scene.id === "b2a") {
    if (b2aShowSevarChoices(state)) {
      return state.decisions.some((entry) => entry.sceneId === "b2a");
    }
    return Boolean(scene.continueTo);
  }
  if (scene.id === "b2b") {
    if (b2bShowHideChoices(state)) {
      return state.decisions.some((entry) => entry.sceneId === "b2b");
    }
    return Boolean(scene.continueTo);
  }
  if (scene.id === B1B_IDS.strike) {
    if (b1bShowSevarChoices(state)) {
      return state.decisions.some((entry) => entry.sceneId === B1B_IDS.strike);
    }
    return Boolean(scene.continueTo);
  }
  if (scene.choices?.length) {
    return state.decisions.some((entry) => entry.sceneId === scene.id);
  }
  return Boolean(scene.continueTo);
}

export function defaultCursor(sceneId: SceneId): ReadingCursor {
  const scene = SCENE_BY_ID[sceneId];
  if (scene?.kind === "equipment") {
    return { sceneId, blockId: "equipment", word: 0 };
  }
  if (scene?.paragraphs.length) {
    return { sceneId, blockId: "p:0", word: 0 };
  }
  if (scene?.kind === "unwritten") {
    return { sceneId, blockId: "unwritten", word: 0 };
  }
  return { sceneId, blockId: "p:0", word: 0 };
}

export function cursorFromBlock(
  block: StreamBlock,
  word = 0,
): ReadingCursor {
  if (block.kind === "paragraph") {
    return { sceneId: block.sceneId, blockId: `p:${block.index}`, word };
  }
  if (block.kind === "encounter" && block.stage === "forest") {
    return { sceneId: block.sceneId, blockId: "encounter:forest", word: 0 };
  }
  return { sceneId: block.sceneId, blockId: block.kind, word: 0 };
}

export function committedChoiceId(
  state: GameState,
  sceneId: SceneId,
): string | null {
  return (
    state.decisions.find((entry) => entry.sceneId === sceneId)?.choiceId ?? null
  );
}

export function cursorAfterFork(
  sceneId: SceneId,
  choiceId: string,
): ReadingCursor | null {
  if (decisionWeight(sceneId) === "micro") return null;
  const scene = SCENE_BY_ID[sceneId];
  const choice = scene?.choices?.find((item) => item.id === choiceId);
  if (!choice || choice.unwritten) return null;
  if (choice.to && choice.to !== sceneId) return defaultCursor(choice.to);
  const start = scene?.paragraphs.length ?? 0;
  if (start > 0) return { sceneId, blockId: `p:${start}`, word: 0 };
  return null;
}

export function annotateStream(blocks: StreamBlock[]): StreamBlock[] {
  const next: StreamBlock[] = blocks.map((block) => {
    if (block.kind === "paragraph") {
      const dialogue = isDialogueText(block.text);
      return {
        ...block,
        sectionStart: false,
        dialogue,
        dropCap: dialogue ? false : block.dropCap,
        decisionRole: undefined,
      };
    }
    if (block.kind === "choices") {
      return {
        ...block,
        sectionStart: false,
        weight: decisionWeight(block.sceneId),
      };
    }
    return { ...block, sectionStart: false };
  });

  for (let index = 0; index < next.length; index += 1) {
    const block = next[index];
    if (block?.kind !== "choices") continue;
    const prompt = next[index - 1];
    const lead = next[index - 2];
    if (
      prompt?.kind === "paragraph" &&
      isChoicePrompt(prompt.text) &&
      lead?.kind === "paragraph" &&
      lead.sceneId === prompt.sceneId
    ) {
      lead.decisionRole = "lead";
      prompt.decisionRole = "prompt";
    } else if (prompt?.kind === "paragraph") {
      prompt.decisionRole = "lead";
    }
  }

  let open = true;
  for (const block of next) {
    if (open) {
      block.sectionStart = true;
      open = false;
    }
    if (block.kind === "choices" && block.weight !== "micro") open = true;
  }
  return next;
}
