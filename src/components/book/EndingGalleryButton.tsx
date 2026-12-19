import { useRef, useState } from "react";
import { playChoiceClick } from "@/audio/audio";
import { ENDINGS, type EndingId } from "@/engine/endingArchive";
import { useGame } from "@/game/GameProvider";
import { ParchmentDialog } from "./ParchmentDialog";

export function EndingGalleryEntries({ endings }: { endings: readonly EndingId[] }) {
  if (!endings.length) return <p className="diary-empty">Все още няма открити краища.</p>;
  return (
    <dl className="journal-notes ending-gallery-list">
      {endings.map((id) => (
        <div key={id}>
          <dt>{ENDINGS[id].title}</dt>
          <dd>{ENDINGS[id].note}</dd>
        </div>
      ))}
    </dl>
  );
}

export function EndingGalleryButton({ className }: { className: string }) {
  const { endings } = useGame();
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button ref={trigger} type="button" className={className} onClick={() => {
        playChoiceClick();
        setOpen(true);
      }}>
        Открити краища
      </button>
      <ParchmentDialog open={open} onClose={() => setOpen(false)} returnFocus={trigger.current}
        title="Открити краища" className="journal-dialog ending-gallery-dialog">
        <div className="ending-gallery-scroll">
          <EndingGalleryEntries endings={endings} />
        </div>
      </ParchmentDialog>
    </>
  );
}
