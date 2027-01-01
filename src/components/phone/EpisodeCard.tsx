import { useEffect, useRef } from "react";
import { getAudio } from "@/audio/audio";
import { UI } from "@/content/ui";
import type { EpisodeCard as Card } from "@/engine/episodes";
import { haptic } from "./haptics";
import { useBack } from "./useBack";

/** Long enough to read the name once. A touch ends it earlier. */
const SHOWN_MS = 3000;

/** Darkness, one beat of a drum, and the name of the part comes on with a brush. */
export function EpisodeCard({ card, onDone }: { card: Card; onDone: () => void }) {
  const done = useRef(onDone);
  done.current = onDone;
  useBack(true, onDone);

  useEffect(() => {
    const audio = getAudio();
    audio.playEffect("episode");
    audio.dipMusic(1800);
    haptic("land");
    const timer = window.setTimeout(() => done.current(), SHOWN_MS);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <div className="episode" role="status" onPointerDown={(event) => event.stopPropagation()} onClick={(event) => { event.stopPropagation(); onDone(); }}>
      <p className="episode-number">{UI.episode.replace("{n}", String(card.number))}</p>
      <p className="episode-name">{card.title}</p>
      <span className="episode-stroke" aria-hidden="true" />
    </div>
  );
}
