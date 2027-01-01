import { useState, type CSSProperties } from "react";
import { filmScale } from "@/content/film";
import { useGame } from "@/game/GameProvider";
import { BookView } from "./book/BookView";
import { useBookTools } from "./phone/useBookTools";

export function PlayShell() {
  const { presentation, setCursor } = useGame();
  const [readCount, setReadCount] = useState(0);
  const { tools, sheets, markJournal } = useBookTools({ readCount, onOpenScene: (sceneId) => setCursor(sceneId, "start", 0) });

  return (
    <div className="book-shell" style={{ "--book-scale": filmScale(presentation.fontScale) } as CSSProperties}>
      <BookView
        tools={tools}
        onRead={(count) => setReadCount((previous) => Math.max(previous, count))}
        onChoiceCommitted={markJournal}
      />
      {sheets}
    </div>
  );
}
