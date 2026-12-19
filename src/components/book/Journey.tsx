import { useId, useState } from "react";
import { journeyStops } from "@/engine/journey";
import type { GameState } from "@/engine/types";
import { UI } from "@/content/ui";

export function Journey({ state, readCount }: { state: GameState; readCount: number }) {
  const stops = journeyStops(state, readCount);
  const [expanded, setExpanded] = useState<string | null>(null);
  const uid = useId();
  if (!stops.length) return <p className="diary-empty">{UI.emptyJourney}</p>;

  return (
    <ol className="journey-stops" role="list">
      {stops.map(({ id, title, note, cell }) => (
        <li key={id} className="journey-stop">
          <button
            type="button"
            className="journey-stop-button"
            aria-expanded={expanded === id}
            aria-controls={`${uid}-${id}`}
            onClick={() => setExpanded(expanded === id ? null : id)}
          >
            <span className="journey-vignette" aria-hidden="true" style={{
              backgroundPosition: `${(cell % 3) * 50}% ${Math.floor(cell / 3) * 50}%`,
            }} />
            <span className="journey-stop-title">{title}</span>
            <span className="journey-chevron" aria-hidden="true" />
          </button>
          <p id={`${uid}-${id}`} className="journey-note" hidden={expanded !== id}>{note}</p>
        </li>
      ))}
    </ol>
  );
}
