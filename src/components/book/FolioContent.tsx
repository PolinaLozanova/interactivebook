import { applyCast } from "@/content/cast";
import { decisionIllustration, equipmentIllustration, illustrationForPlate } from "@/content/decisionIllustrations";
import { SCENE_BY_ID } from "@/content/scenes";
import { UI } from "@/content/ui";
import {
  storyChoiceDisplay,
} from "@/engine/choiceLabel";
import { choicesForScene } from "@/engine/c1a_choices";
import type { Page, PageBlock } from "@/engine/paginate";
import {
  committedChoiceId,
  cursorFromBlock,
  stateForReread,
  type StreamBlock,
} from "@/engine/reading";
import type { GameState } from "@/engine/types";
import { STORY_CHECK_CHOICE } from "@/engine/transitions";
import { ArtPlaceholder } from "./ArtPlaceholder";
import { EncounterHealPanel, EncounterMarker } from "./EncounterPanel";
import { EquipmentPanel } from "./EquipmentSpread";
import { HeraldicShield } from "./HeraldicShield";

function DecisionIllustration({ art }: { art: NonNullable<ReturnType<typeof decisionIllustration>> }) {
  const scale = 1 / (1 - 2 * (art.legacyFrameInset ?? 0));
  return (
    <div className="decision-illustration">
      <img
        className="decision-illustration-image"
        src={art.src}
        alt={applyCast(art.alt)}
        width={1086}
        height={1448}
        style={scale !== 1 ? { transform: `scale(${scale})` } : undefined}
      />
    </div>
  );
}

function revealClass(active: boolean, ...parts: Array<string | false | undefined>) {
  return [...parts, active ? "folio-reveal" : null].filter(Boolean).join(" ");
}

export function FolioContent({
  page,
  state,
  historical,
  revealIds,
  mobile,
  onChoose,
  onOpenCombat,
  onOpenEquipment,
}: {
  page: Page;
  state: GameState;
  historical: boolean;
  revealIds?: ReadonlySet<string>;
  mobile?: boolean;
  onChoose: (choiceId: string, origin: HTMLElement) => void;
  onOpenCombat: (origin: HTMLElement) => void;
  onOpenEquipment: (origin: HTMLElement) => void;
}) {
  const plate = page.role === "plate";
  return (
    <div className={plate ? "folio-plate" : "folio-flow"}>
      {historical &&
      page.blocks.some(
        (block) => (block.kind === "choices" && block.choiceStart == null) || block.kind === "equipment",
      ) &&
      !page.blocks.some(
        (block) => block.kind === "paragraph" || block.kind === "heading",
      ) ? (
        <p className="folio-status">{UI.reread}</p>
      ) : null}
      {page.blocks.map((block) => {
        const key = `${block.id}-${block.wordOffset ?? 0}`;
        const content = (
          <BlockView
            key={key}
            block={block}
            state={stateForReread(state, block.sceneId)}
            reveal={Boolean(revealIds?.has(block.id))}
            mobile={mobile}
            delayedDecision={!mobile && plate && page.continuesOnFacingPage === true}
            onChoose={onChoose}
            onOpenCombat={onOpenCombat}
            onOpenEquipment={onOpenEquipment}
          />
        );
        return mobile ? (
          <div key={key} className="reader-mobile-block" data-reader-block={cursorFromBlock(block).blockId}>
            {content}
          </div>
        ) : content;
      })}
    </div>
  );
}

function BlockView({
  block,
  state,
  reveal,
  mobile,
  delayedDecision,
  onChoose,
  onOpenCombat,
  onOpenEquipment,
}: {
  block: PageBlock;
  state: GameState;
  reveal: boolean;
  mobile?: boolean;
  delayedDecision: boolean;
  onChoose: (choiceId: string, origin: HTMLElement) => void;
  onOpenCombat: (origin: HTMLElement) => void;
  onOpenEquipment: (origin: HTMLElement) => void;
}) {
  if (block.kind === "sceneDivider") {
    return <div className={revealClass(reveal, "folio-scene-divider")} role="separator" />;
  }
  if (block.kind === "heading") {
    if (!block.kicker && !block.title) return null;
    return (
      <>
        {block.kicker ? (
          <p className={revealClass(reveal, "folio-kicker")}>{applyCast(block.kicker)}</p>
        ) : null}
        {block.title ? (
          <h1 className={revealClass(reveal, "folio-title")}>{applyCast(block.title)}</h1>
        ) : null}
      </>
    );
  }
  if (block.kind === "paragraph") {
    const continued = (block.wordOffset ?? 0) > 0;
    const isRitualThought = block.ritualThought;
    return (
      <p
        className={revealClass(
          reveal,
          "folio-p",
          block.dropCap && "drop",
          block.dialogue && "dialogue",
          continued && "continued",
        )}
      >
        {isRitualThought ? <em>{block.text}</em> : block.text}
      </p>
    );
  }
  if (block.kind === "illustration") {
    if (block.src) {
      return (
        <figure className="book-art">
          <img src={block.src} alt={block.alt} className="max-h-full w-full object-cover" />
        </figure>
      );
    }
    return <ArtPlaceholder alt={block.alt} />;
  }
  if (block.kind === "choices") {
    const art = mobile ? decisionIllustration(block.sceneId) : undefined;
    return (
      <div className={revealClass(reveal)}>
        <ChoiceBlock block={block} state={state} onChoose={onChoose} />
        {art ? <DecisionIllustration art={art} /> : null}
      </div>
    );
  }
  if (block.kind === "equipment") {
    const art = mobile ? equipmentIllustration(block.sceneId) : undefined;
    return (
      <>
        <EquipmentPanel onOpen={onOpenEquipment} />
        {art ? <DecisionIllustration art={art} /> : null}
      </>
    );
  }
  if (block.kind === "encounter") {
    return (
      <EncounterMarker
        onOpenCombat={onOpenCombat}
        stage={block.stage}
        state={state}
        mobile={mobile}
      />
    );
  }
  if (block.kind === "encounterHeal") {
    return (
      <div className={revealClass(reveal)}>
        <EncounterHealPanel state={state} />
      </div>
    );
  }
  if (block.kind === "ornament") {
    const art = illustrationForPlate(
      block.sceneId, block.id, delayedDecision ? committedChoiceId(state, block.sceneId) : undefined,
    );
    if (art) return <DecisionIllustration art={art} />;
    return (
      <div className={revealClass(reveal, "folio-ornament")}>
        <HeraldicShield kind="lion" />
      </div>
    );
  }
  if (block.kind === "unwritten") {
    return (
      <>
        <h1 className="folio-title">{UI.unwrittenTitle}</h1>
        {state.unwrittenChoice ? (
          <p className="folio-p">{applyCast(state.unwrittenChoice.label)}</p>
        ) : null}
        <p className="folio-p">{UI.unwrittenBody}</p>
      </>
    );
  }
  return null;
}

function ChoiceBlock({
  block,
  state,
  onChoose,
}: {
  block: Extract<StreamBlock, { kind: "choices" }>;
  state: GameState;
  onChoose: (choiceId: string, origin: HTMLElement) => void;
}) {
  const scene = SCENE_BY_ID[block.sceneId];
  if (scene?.check) {
    return (
      <ul className="choice-list story-choice-list">
        <li>
          <button
            type="button"
            className="choice-btn"
            disabled={state.sceneId !== scene.id}
            onClick={(event) => onChoose(STORY_CHECK_CHOICE, event.currentTarget)}
          >
            {UI.storyRollPrompt}
          </button>
        </li>
      </ul>
    );
  }
  const chosen = committedChoiceId(state, block.sceneId);
  if (block.weight === "micro" && chosen) {
    const choice = scene?.choices?.find((item) => item.id === chosen);
    return <p className="choice-picked">{choice ? storyChoiceDisplay(choice, chosen).label : ""}</p>;
  }

  return (
    <ul className="choice-list story-choice-list">
      {choicesForScene(state, block.sceneId).slice(block.choiceStart, block.choiceEnd).map((choice) => {
        const display = storyChoiceDisplay(
          choice,
          chosen,
          state.inventory,
          state.health,
          state.maxHealth,
        );
        return (
          <li key={choice.id}>
            <button
              type="button"
              className={display.className}
              disabled={display.selected || display.unavailable}
              aria-disabled={display.unavailable || undefined}
              aria-pressed={display.selected}
              onClick={(event) => {
                if (display.selected || display.unavailable) return;
                onChoose(choice.id, event.currentTarget);
              }}
            >
              {display.label}
              {display.note ? <span className="choice-need">{display.note}</span> : null}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
