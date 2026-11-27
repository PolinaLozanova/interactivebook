import { SCENE_BY_ID } from "@/content/scenes";
import { UI } from "@/content/ui";
import {
  CHOICE_NEED_COLOR,
  choiceRequirement,
  lockedChoiceTease,
  visibleChoiceLabel,
} from "@/engine/choiceLabel";
import { choicesForScene } from "@/engine/c1a_choices";
import { qtyOf } from "@/engine/inventory";
import type { Page, PageBlock } from "@/engine/paginate";
import {
  committedChoiceId,
  cursorFromBlock,
  stateForReread,
  type StreamBlock,
} from "@/engine/reading";
import type { GameState } from "@/engine/types";
import { STORY_CHECK_CHOICE, storyCheckResult } from "@/engine/transitions";
import { ArtPlaceholder } from "./ArtPlaceholder";
import { EncounterHealPanel, EncounterMarker } from "./EncounterPanel";
import { EquipmentPanel } from "./EquipmentSpread";
import { HeraldicShield } from "./HeraldicShield";

const decisionIllustrations = {
  prologue_equipment: {
    plateId: "prologue_equipment:map-plate",
    src: "/images/kalian-varden-map.png",
    alt: "Калиан разглежда картата до коня си край портата на Варден.",
  },
  c_arrival: {
    plateId: "c_arrival:drain-plate",
    src: "/images/northern-outpost-drain.png",
    alt: "Оттокът под Северния пост с нисък отвор вляво и стъпала към затворена врата вдясно.",
  },
};

function decisionIllustration(sceneId: string) {
  return Object.hasOwn(decisionIllustrations, sceneId)
    ? decisionIllustrations[sceneId as keyof typeof decisionIllustrations]
    : undefined;
}

function DecisionIllustration({ art }: { art: NonNullable<ReturnType<typeof decisionIllustration>> }) {
  return (
    <img
      className="decision-illustration"
      src={art.src}
      alt={art.alt}
      width={1086}
      height={1448}
    />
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
        (block) => block.kind === "choices" || block.kind === "equipment",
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
  onChoose,
  onOpenCombat,
  onOpenEquipment,
}: {
  block: PageBlock;
  state: GameState;
  reveal: boolean;
  mobile?: boolean;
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
          <p className={revealClass(reveal, "folio-kicker")}>{block.kicker}</p>
        ) : null}
        {block.title ? (
          <h1 className={revealClass(reveal, "folio-title")}>{block.title}</h1>
        ) : null}
      </>
    );
  }
  if (block.kind === "paragraph") {
    const continued = (block.wordOffset ?? 0) > 0;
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
        {block.text}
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
  if (block.kind === "rollResult") {
    return <p className="choice-picked">{UI.storyRollResult.replace("{die}", String(block.value))}</p>;
  }
  if (block.kind === "equipment") {
    return <EquipmentPanel onOpen={onOpenEquipment} />;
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
    const art = decisionIllustration(block.sceneId);
    if (art?.plateId === block.id) return <DecisionIllustration art={art} />;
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
          <p className="folio-p">{state.unwrittenChoice.label}</p>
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
    const result = storyCheckResult(state, scene.id);
    return (
      <ul className="choice-list story-choice-list">
        <li>
          <button
            type="button"
            className={result === undefined ? "choice-btn" : "choice-btn chosen"}
            disabled={result !== undefined || state.sceneId !== scene.id}
            onClick={(event) => onChoose(STORY_CHECK_CHOICE, event.currentTarget)}
          >
            {result === undefined ? UI.storyRollPrompt : UI.storyRollResult.replace("{die}", String(result))}
          </button>
        </li>
      </ul>
    );
  }
  const chosen = committedChoiceId(state, block.sceneId);
  const answered = Boolean(chosen);
  if (block.weight === "micro" && chosen) {
    const choice = scene?.choices?.find((item) => item.id === chosen);
    return <p className="choice-picked">{visibleChoiceLabel(choice?.label ?? "")}</p>;
  }

  return (
    <ul className="choice-list story-choice-list">
      {choicesForScene(state, block.sceneId).map((choice) => {
        const isChosen = chosen === choice.id;
        const pending = Boolean(choice.unwritten);
        const unmet = Boolean(
          choice.requires &&
            qtyOf(state.inventory, choice.requires.itemId) < choice.requires.qty,
        );
        const locked = unmet && !answered && !pending;
        const requirement =
          locked && choice.requires
            ? choiceRequirement(choice.requires.itemId)
            : null;
        const face =
          requirement != null
            ? lockedChoiceTease(choice.label)
            : visibleChoiceLabel(choice.label);
        const className = [
          "choice-btn",
          isChosen ? "chosen" : "",
          answered && !isChosen ? "passed" : "",
          locked ? "locked" : "",
        ]
          .filter(Boolean)
          .join(" ");
        return (
          <li key={choice.id}>
            <button
              type="button"
              className={className}
              disabled={answered || pending || unmet}
              aria-disabled={locked || pending || undefined}
              aria-pressed={isChosen}
              onClick={(event) => {
                if (answered || pending || unmet) return;
                onChoose(choice.id, event.currentTarget);
              }}
            >
              {face}
              {requirement ? (
                <span className="choice-need" style={{ color: CHOICE_NEED_COLOR }}>
                  <LockMark />
                  {requirement}
                </span>
              ) : null}
              {pending ? (
                <span className="choice-pending" style={{ color: CHOICE_NEED_COLOR }}>
                  {UI.pending}
                </span>
              ) : null}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function LockMark() {
  return (
    <svg className="choice-lock" viewBox="0 0 16 16" aria-hidden="true">
      <rect x="3" y="7" width="10" height="7" rx="1.2" fill="currentColor" />
      <path
        d="M5 7V5.2a3 3 0 0 1 6 0V7"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
      />
    </svg>
  );
}
