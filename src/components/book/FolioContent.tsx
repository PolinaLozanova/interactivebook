import { SCENE_BY_ID } from "@/content/scenes";
import { UI } from "@/content/ui";
import { qtyOf } from "@/engine/inventory";
import type { Page, PageBlock } from "@/engine/paginate";
import {
  committedChoiceId,
  type StreamBlock,
} from "@/engine/reading";
import type { GameState } from "@/engine/types";
import { ArtPlaceholder } from "./ArtPlaceholder";
import { EncounterHealPanel, EncounterMarker } from "./EncounterPanel";
import { EquipmentPanel } from "./EquipmentSpread";

export function FolioContent({
  page,
  state,
  historical,
  onChoose,
  onOpenCombat,
  onOpenEquipment,
}: {
  page: Page;
  state: GameState;
  historical: boolean;
  onChoose: (choiceId: string) => void;
  onOpenCombat: (origin: HTMLElement) => void;
  onOpenEquipment: (origin: HTMLElement) => void;
}) {
  return (
    <>
      {historical &&
      page.blocks.some(
        (block) => block.kind === "choices" || block.kind === "equipment",
      ) &&
      !page.blocks.some(
        (block) => block.kind === "paragraph" || block.kind === "heading",
      ) ? (
        <p className="folio-status">{UI.reread}</p>
      ) : null}
      {page.blocks.map((block) => (
        <BlockView
          key={`${block.id}-${block.wordOffset ?? 0}`}
          block={block}
          state={state}
          onChoose={onChoose}
          onOpenCombat={onOpenCombat}
          onOpenEquipment={onOpenEquipment}
        />
      ))}
    </>
  );
}

function BlockView({
  block,
  state,
  onChoose,
  onOpenCombat,
  onOpenEquipment,
}: {
  block: PageBlock;
  state: GameState;
  onChoose: (choiceId: string) => void;
  onOpenCombat: (origin: HTMLElement) => void;
  onOpenEquipment: (origin: HTMLElement) => void;
}) {
  if (block.kind === "heading") {
    if (!block.kicker && !block.title) return null;
    return (
      <>
        {block.kicker ? <p className="folio-kicker">{block.kicker}</p> : null}
        {block.title ? <h1 className="folio-title">{block.title}</h1> : null}
      </>
    );
  }
  if (block.kind === "paragraph") {
    return (
      <p className={block.dropCap ? "folio-p drop" : "folio-p"}>{block.text}</p>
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
    return <ChoiceBlock block={block} state={state} onChoose={onChoose} />;
  }
  if (block.kind === "equipment") {
    return <EquipmentPanel onOpen={onOpenEquipment} />;
  }
  if (block.kind === "encounter") {
    return <EncounterMarker onOpenCombat={onOpenCombat} />;
  }
  if (block.kind === "encounterHeal") {
    return <EncounterHealPanel />;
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
  onChoose: (choiceId: string) => void;
}) {
  const scene = SCENE_BY_ID[block.sceneId];
  const chosen = committedChoiceId(state, block.sceneId);
  const locked = Boolean(chosen);

  return (
    <ul className="choice-list">
      {(scene?.choices ?? []).map((choice) => {
        const isChosen = chosen === choice.id;
        const pending = Boolean(choice.unwritten);
        const unmet = Boolean(
          choice.requires &&
            qtyOf(state.inventory, choice.requires.itemId) < choice.requires.qty,
        );
        return (
          <li key={choice.id}>
            <button
              type="button"
              className={isChosen ? "choice-btn chosen" : "choice-btn"}
              disabled={locked || pending || unmet}
              aria-pressed={isChosen}
              onClick={() => onChoose(choice.id)}
            >
              {isChosen ? `${UI.chosen}: ` : null}
              {choice.label}
              {pending ? (
                <span className="mt-2 block font-sans text-sm tracking-normal text-[#7a6242]">
                  {UI.pending}
                </span>
              ) : null}
              {!pending && unmet && !locked ? (
                <span className="mt-2 block font-sans text-sm tracking-normal text-[#7a6242]">
                  {choice.requires?.itemId === "leg_trap"
                    ? UI.needsTrap
                    : UI.needsSmoke}
                </span>
              ) : null}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
