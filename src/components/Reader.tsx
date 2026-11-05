import { UI } from "@/content/ui";
import { useGame, useScene } from "@/game/GameProvider";

export function Reader() {
  const scene = useScene();
  const { dispatch } = useGame();
  if (!scene) return null;

  return (
    <article className="mx-auto max-w-2xl px-5 py-10">
      {scene.kicker ? (
        <p className="text-sm tracking-wide text-bronze">{scene.kicker}</p>
      ) : null}
      {scene.title ? (
        <h1 className="mt-2 font-serif text-4xl font-semibold text-paper">
          {scene.title}
        </h1>
      ) : null}
      {scene.paragraphs.map((paragraph, index) => (
        <p
          key={`${scene.id}-${index}`}
          className="mt-5 font-serif text-[1.15rem] leading-8 text-paper"
        >
          {paragraph}
        </p>
      ))}

      {scene.choices?.length ? (
        <ul className="mt-8 grid gap-3">
          {scene.choices.map((choice) => (
            <li key={choice.id}>
              <button
                type="button"
                onClick={() => dispatch({ type: "choose", choiceId: choice.id })}
                className="min-h-12 w-full cursor-pointer rounded-xl border border-line bg-raised px-4 py-3 text-left font-serif text-base leading-7 text-paper hover:border-bronze"
              >
                {choice.label}
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      {scene.continueTo ? (
        <button
          type="button"
          onClick={() => dispatch({ type: "continue" })}
          className="mt-8 min-h-12 cursor-pointer rounded-lg bg-bronze px-5 py-3 font-semibold text-ink"
        >
          {scene.continueLabel ?? UI.readOn}
        </button>
      ) : null}
    </article>
  );
}
