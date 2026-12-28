import { UI } from "@/content/ui";
import { IvoryDie } from "./IvoryDie";
import { ParchmentDialog } from "./ParchmentDialog";
import { useSavedDie } from "./useSavedDie";

export function StoryCheckDialog({
  open,
  result,
  returnFocus,
  onRoll,
  onClose,
}: {
  open: boolean;
  result?: number;
  returnFocus: HTMLElement | null;
  onRoll: () => void;
  onClose: () => void;
}) {
  const phase = useSavedDie(result, open);
  return (
    <ParchmentDialog
      open={open}
      onClose={onClose}
      returnFocus={returnFocus}
      title={UI.storyCheckTitle}
      fit
    >
      <section className="deren-check">
        <div className="deren-result">
          <IvoryDie value={result} rolling={phase === "rolling"} />
          {result !== undefined && phase === "done" ? (
            <p className="deren-face" aria-live="polite">{UI.die} {result}</p>
          ) : null}
        </div>
        <div className="combat-actions deren-actions">
          {result === undefined ? (
            <button type="button" className="combat-primary" onClick={onRoll}>
              {UI.throwDice}
            </button>
          ) : (
            <button
              type="button"
              className="combat-primary"
              disabled={phase !== "done"}
              onClick={onClose}
            >
              {UI.readOn}
            </button>
          )}
        </div>
      </section>
    </ParchmentDialog>
  );
}
