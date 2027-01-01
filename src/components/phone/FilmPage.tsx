import { EncounterHealPanel, EncounterMarker } from "@/components/book/EncounterPanel";
import { EquipmentPanel } from "@/components/book/EquipmentSpread";
import { applyCast } from "@/content/cast";
import { DEPARTURE } from "@/content/world";
import { SCENE_BY_ID } from "@/content/scenes";
import { UI } from "@/content/ui";
import { choicesForScene } from "@/engine/c1a_choices";
import { callEdran, knowsEdran } from "@/content/kilnsGuard";
import { storyChoiceDisplay } from "@/engine/choiceLabel";
import type { Page } from "@/engine/pages";
import { committedChoiceId, isChoicePrompt, isDialogueText, stateForReread } from "@/engine/reading";
import { STORY_CHECK_CHOICE } from "@/engine/transitions";
import type { GameState } from "@/engine/types";
import { HoldButton } from "./HoldButton";
import { MapDeparture } from "./MapScenes";

/** What one beat says over its picture. */
export function FilmPage({
  page,
  state: live,
  onChoose,
  onOpenCombat,
  onOpenEquipment,
}: {
  page: Page;
  state: GameState;
  onChoose: (choiceId: string, origin: HTMLElement) => void;
  onOpenCombat: (origin: HTMLElement) => void;
  onOpenEquipment: (origin: HTMLElement) => void;
}) {
  const question = page.blocks.find((block) => block.kind === "paragraph")?.text ?? "";
  const asks = page.blocks.some((block) => block.kind === "choices");
  return page.blocks.map((block) => {
    const state = stateForReread(live, block.sceneId);
    if (block.kind === "paragraph") {
      return (
        <p key={`${block.id}-${block.wordOffset ?? 0}`} className={isChoicePrompt(block.text) || (asks && isQuestion(block.text)) ? "film-line is-question" : "film-line"}>
          {block.ritualThought ? <em>{block.text}</em> : block.text}
        </p>
      );
    }
    if (block.kind === "choices") {
      return <FilmChoices key={block.id} sceneId={block.sceneId} question={question} state={state} onChoose={onChoose} />;
    }
    if (block.kind === "equipment") return <EquipmentPanel key={block.id} onOpen={onOpenEquipment} />;
    if (block.kind === "encounter") {
      return <EncounterMarker key={block.id} onOpenCombat={onOpenCombat} stage={block.stage} state={state} />;
    }
    if (block.kind === "encounterHeal") return <EncounterHealPanel key={block.id} state={state} />;
    if (block.kind === "unwritten") {
      return (
        <div key={block.id}>
          <h1 className="film-line is-question">{UI.unwrittenTitle}</h1>
          {state.unwrittenChoice ? <p className="film-line">{applyCast(state.unwrittenChoice.label)}</p> : null}
          <p className="film-line">{UI.unwrittenBody}</p>
        </div>
      );
    }
    return null;
  });
}

/** The story asks the reader in many words; a short question right over the answers is a heading. */
function isQuestion(text: string): boolean {
  return text.length <= 60 && text.trim().endsWith("?") && !isDialogueText(text);
}

function FilmChoices({
  sceneId,
  question,
  state,
  onChoose,
}: {
  sceneId: string;
  /** Said over the map; everywhere else it already stands over the answers. */
  question: string;
  state: GameState;
  onChoose: (choiceId: string, origin: HTMLElement) => void;
}) {
  const scene = SCENE_BY_ID[sceneId];
  if (scene?.check) {
    return (
      <button type="button" className="film-main" disabled={state.sceneId !== scene.id}
        onClick={(event) => onChoose(STORY_CHECK_CHOICE, event.currentTarget)}>
        {UI.storyRollPrompt}
      </button>
    );
  }
  const chosen = committedChoiceId(state, sceneId);
  const answers = choicesForScene(state, sceneId).map((choice) => ({
    id: choice.id,
    ...storyChoiceDisplay(knowsEdran(state) ? { ...choice, label: callEdran(choice.label) } : choice, chosen, state.inventory, state.health, state.maxHealth),
  }));
  const lights = DEPARTURE[sceneId];
  if (lights && !chosen && answers.every((answer) => lights[answer.id])) {
    return <MapDeparture question={question} answers={answers} lights={lights} onGo={(id) => onChoose(id, document.body)} />;
  }
  return (
    <ul className="film-choices">
      {answers.map((answer) => (
        <li key={answer.id}>
          <HoldButton
            className={answer.selected ? "is-chosen" : answer.unavailable ? "is-locked" : ""}
            disabled={answer.selected || answer.unavailable}
            pressed={answer.selected}
            onHold={() => onChoose(answer.id, document.body)}
          >
            {answer.unavailable && answer.note ? <Lock /> : null}
            <span>
              {answer.label}
              {answer.note ? <small>{answer.note}</small> : null}
            </span>
          </HoldButton>
        </li>
      ))}
    </ul>
  );
}

function Lock() {
  return (
    <svg className="film-lock" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M7 11V8a5 5 0 0 1 10 0v3M5.500 11h13v9h-13z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}
