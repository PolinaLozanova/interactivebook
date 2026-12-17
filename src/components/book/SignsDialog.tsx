import { visibleSigns } from "@/content/signs";
import { UI } from "@/content/ui";
import { useGame } from "@/game/GameProvider";
import { ParchmentDialog } from "./ParchmentDialog";

export function SignsDialog({
  onClose,
  returnFocus,
}: {
  onClose: () => void;
  returnFocus: HTMLElement | null;
}) {
  const { state } = useGame();
  const signs = visibleSigns(state);

  return (
    <ParchmentDialog
      open
      onClose={onClose}
      returnFocus={returnFocus}
      title={UI.signs}
      className="journal-dialog signs-dialog"
    >
      {signs.length === 0 ? (
        <p className="diary-empty">{UI.emptySigns}</p>
      ) : (
        <ul className="signs-list">
          {signs.map((sign) => (
            <li key={sign.id} className="signs-item">
              <span className="signs-label">{sign.label}</span>
              <span className="signs-note">{sign.note}</span>
            </li>
          ))}
        </ul>
      )}
    </ParchmentDialog>
  );
}
