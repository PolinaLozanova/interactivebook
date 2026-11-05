import { SCENE_BY_ID } from "@/content/scenes";
import { UI } from "@/content/ui";
import { sceneLabel } from "@/engine/reading";
import { defaultCursor } from "@/engine/reading";
import { useGame } from "@/game/GameProvider";

export function Journal({
  onClose,
  onOpenScene,
}: {
  onClose: () => void;
  onOpenScene: (sceneId: string) => void;
}) {
  const { state } = useGame();

  return (
    <div
      className="fixed inset-0 z-30 grid place-items-end bg-black/70 sm:place-items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="journal-title"
    >
      <div className="max-h-[90dvh] w-full overflow-y-auto rounded-t-2xl border border-line bg-panel p-5 sm:max-w-lg sm:rounded-2xl">
        <div className="flex items-start justify-between gap-3">
          <h2 id="journal-title" className="font-serif text-2xl text-paper">
            {UI.journal}
          </h2>
          <button type="button" onClick={onClose} className="book-toolbar-btn">
            {UI.close}
          </button>
        </div>
        <ul className="mt-4 grid gap-2 p-0">
          {state.visited.length === 0 ? (
            <li className="text-sm text-muted">{UI.emptyJournal}</li>
          ) : (
            state.visited.map((sceneId) => {
              const scene = SCENE_BY_ID[sceneId];
              if (!scene) return null;
              const decision = state.decisions.find(
                (entry) => entry.sceneId === sceneId,
              );
              const choice = scene.choices?.find(
                (item) => item.id === decision?.choiceId,
              );
              return (
                <li key={sceneId}>
                  <button
                    type="button"
                    className="min-h-12 w-full rounded-lg border border-line bg-raised px-3 py-3 text-left text-paper"
                    onClick={() => {
                      onOpenScene(defaultCursor(sceneId).sceneId);
                      onClose();
                    }}
                  >
                    <span className="font-serif text-lg">
                      {sceneLabel(scene)}
                    </span>
                    {choice ? (
                      <span className="mt-1 block text-sm text-muted">
                        {UI.chosen}: {choice.label}
                      </span>
                    ) : null}
                  </button>
                </li>
              );
            })
          )}
        </ul>
      </div>
    </div>
  );
}
