import { useState } from "react";
import { applyCast } from "@/content/cast";
import { itemPicture } from "@/content/film";
import { questItemLook, questItemNote } from "@/content/items";
import { QUEST_INSPECTIONS, type InspectableQuestId } from "@/content/questInspection";

/** A visual close-up only: no choices, effects or changes to game state. */
export function QuestItemInspection({ id, flags = [] }: { id: InspectableQuestId; flags?: readonly string[] }) {
  const look = questItemLook(id, flags);
  const inspection = QUEST_INSPECTIONS[id];
  const [unavailable, setUnavailable] = useState(false);

  if (inspection.kind === "document") {
    return (
      <div className="quest-inspection">
        <div className="quest-order-sheet">
          <h3 className="quest-order-heading">{applyCast(inspection.heading)}</h3>
          <div className="quest-order-copy">
            {inspection.paragraphs.map((paragraph) => <p key={paragraph}>{applyCast(paragraph)}</p>)}
          </div>
          <div className="quest-order-signoff">
            <p>
              <span className="quest-order-issuer">{applyCast(inspection.issuer)}</span>
              {applyCast(inspection.issuerTitle)}
            </p>
            <span className="quest-order-seal" role="img" aria-label={applyCast("Печат с герба на {varden}")}>
              <img className="quest-order-crest" src="/images/items/varden_seal_crest.png" alt="" draggable={false} />
            </span>
          </div>
        </div>
      </div>
    );
  }

  if (inspection.kind === "found") {
    return (
      <div className="quest-inspection">
        <div className="quest-order-sheet">
          <div className="quest-order-copy">
            {inspection.paragraphs.map((paragraph) => <p key={paragraph}>{applyCast(paragraph)}</p>)}
          </div>
          <p className="quest-order-unknown">{applyCast(inspection.seal)}</p>
        </div>
      </div>
    );
  }

  return (
    <figure className="quest-inspection">
      {unavailable ? null : (
        <img className="quest-inspection-art" src={itemPicture(look)} alt=""
          onError={() => setUnavailable(true)} draggable={false} />
      )}
      <figcaption className="quest-inspection-copy">{applyCast(questItemNote(id, flags))}</figcaption>
    </figure>
  );
}
