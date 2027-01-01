import { useEffect, useRef, useState } from "react";
import { getAudio } from "@/audio/audio";
import { COVER_PLACE } from "@/audio/manifest";
import { pictureSrc } from "@/content/film";
import { openCover, type CoverCue } from "./coverScene";
import { livingEnabled } from "./living";
import { prefersReducedMotion } from "./motion";

/** The slab breaks at every start of the app, but not each time the reader comes back to the cover. */
let broken = false;
/** If the painting is not ready to move by then, it is shown as it is. */
const PATIENCE_MS = 1500;

function sound(cue: CoverCue) {
  const audio = getAudio();
  if (cue === "light") audio.playEffect("coverCrack");
  else if (cue === "break") {
    broken = true;
    audio.playEffect("coverBreak");
  }
  else if (cue === "rest") audio.setPlace(null);
  else if (cue === "move") audio.setPlace(COVER_PLACE);
  else {
    audio.unlock();
    audio.playEffect("coverWater");
  }
}

export function LivingCover({ title }: { title: readonly [string, string | undefined] }) {
  const host = useRef<HTMLDivElement>(null);
  const [alive] = useState(() => livingEnabled() && !prefersReducedMotion());
  const [first] = useState(() => alive && !broken);
  const [state, setState] = useState<"waiting" | "moving" | "still">(alive ? "waiting" : "still");

  useEffect(() => {
    const box = host.current;
    const stage = box?.closest<HTMLElement>(".cover-stage");
    const audio = getAudio();
    void audio.unlockIfAllowed();
    if (!alive || !box || !stage) return;
    // Everything sets out at once. Where a browser forbids sound before a touch, it joins at the touch.
    audio.setPlace(COVER_PLACE);
    audio.prepare(first ? ["coverCrack", "coverBreak", "coverWater"] : ["coverWater"]);
    const still = () => {
      window.clearTimeout(patience);
      audio.setPlace(null);
      setState("still");
    };
    const close = openCover(box, stage, {
      first,
      onCue: sound,
      onFail: still,
      onReady: () => {
        window.clearTimeout(patience);
        setState("moving");
      },
    });
    const patience = window.setTimeout(() => { close(); still(); }, PATIENCE_MS);
    return () => {
      window.clearTimeout(patience);
      close();
      audio.setPlace(null);
    };
  }, [alive, first]);

  const look = first ? `is-first is-${state}` : `is-${state}`;
  return (
    <div className={`cover-book ${look}`}>
      {/* At the start the slab stands without its light until it breaks. */}
      <img className="cover-film" src={first && state !== "still" ? "/images/cover/cold-whole.webp" : pictureSrc("welcome-chaos")} alt="" fetchPriority="high" draggable={false} />
      <div ref={host} className="cover-living" aria-hidden="true" />
      <h1 className="cover-title"><span>{title[0]}</span> <strong>{title[1]}</strong></h1>
    </div>
  );
}
