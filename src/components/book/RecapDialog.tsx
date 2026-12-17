import { UI } from "@/content/ui";
import { buildRecap } from "@/engine/recap";
import { useGame } from "@/game/GameProvider";
import { ParchmentDialog } from "./ParchmentDialog";

export function RecapDialog({
  onClose,
  returnFocus,
}: {
  onClose: () => void;
  returnFocus: HTMLElement | null;
}) {
  const { state } = useGame();
  const lines = buildRecap(state);

  return (
    <ParchmentDialog
      open
      onClose={onClose}
      returnFocus={returnFocus}
      title={UI.recap}
      className="journal-dialog recap-dialog"
    >
      {lines.length === 0 ? (
        <p className="diary-empty">{UI.emptyRecap}</p>
      ) : (
        <ul className="recap-list">
          {lines.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      )}
    </ParchmentDialog>
  );
}
