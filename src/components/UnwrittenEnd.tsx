import { UI } from "@/content/ui";
import { useGame } from "@/game/GameProvider";

export function UnwrittenEnd() {
  const { state, toStart } = useGame();

  return (
    <article className="mx-auto max-w-2xl px-5 py-16">
      <h1 className="font-serif text-3xl text-paper">{UI.unwrittenTitle}</h1>
      {state.unwrittenChoice ? (
        <p className="mt-5 font-serif text-lg leading-8 text-muted">
          {state.unwrittenChoice.label}
        </p>
      ) : null}
      <p className="mt-5 font-serif text-lg leading-8 text-paper">
        {UI.unwrittenBody}
      </p>
      <button
        type="button"
        onClick={toStart}
        className="mt-10 min-h-12 cursor-pointer rounded-lg border border-line px-4 py-3 font-semibold text-paper"
      >
        {UI.backToMenu}
      </button>
    </article>
  );
}
