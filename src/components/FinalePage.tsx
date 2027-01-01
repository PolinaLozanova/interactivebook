import { MET_KEYS, applyCast, getResults, quietMissedLine, unmetLine } from "@/content/cast";
import { UI } from "@/content/ui";
import { isGraveEnding } from "@/engine/reading";
import { useGame } from "@/game/GameProvider";
import { filmScale, pictureSrc } from "@/content/film";
import { endingLine } from "@/engine/endingArchive";
import { ACHIEVEMENTS, collection } from "@/engine/collection";
import { MapFarewell } from "./phone/MapScenes";
import { useBookTools } from "./phone/useBookTools";
import { placesOfScenes } from "@/engine/atlas";
import { useState } from "react";

export function FinalePage() {
  const { state, presentation, beginWithSameCast, beginWithNewNames, setCursor, continueSave } = useGame();
  const results = getResults(state.met, state.sceneId);
  const ending = endingLine(state);
  const [fresh] = useState(() => ACHIEVEMENTS.filter(({ id }) => collection().fresh.includes(id)));
  const missed = MET_KEYS.filter((key) => !results.metKeys.includes(key));
  const grave = isGraveEnding(state);
  const [above, setAbove] = useState(true);
  const places = placesOfScenes(state.visited);
  const { tools, sheets } = useBookTools({
    readCount: state.visited.length,
    whole: places,
    onOpenScene: (sceneId) => { setCursor(sceneId, "start", 0); continueSave(); },
  });
  const tally = UI.metOf
    .replace("{x}", String(results.metCount))
    .replace("{y}", String(MET_KEYS.length));

  // Candles after a grave ending, the open gate when nobody is missing, the empty chairs otherwise.
  if (above) return <main className="film film-finale"><MapFarewell now={places} onDone={() => setAbove(false)} /></main>;
  const picture = grave ? "unmet-candles" : missed.length ? "unmet-table" : "ending-gate";
  return (
    <main className="film film-finale" style={{ ["--film-scale" as string]: String(filmScale(presentation.fontScale)) }}>
      <div className="film-stage" aria-hidden="true">
        <img className="film-picture is-shown" src={pictureSrc(picture)} alt="" />
        <div className="film-fog" />
      </div>
      <div className="film-shade" aria-hidden="true" />
      <div className="film-finale-scroll">
        <div className="film-finale-space" />
        {ending ? <p className="film-line">{ending}</p> : null}
        <h1 className={grave ? "sr-only" : "film-line is-question"}>{tally}</h1>
        {grave ? (
          <>
            <p className="film-line">{tally}</p>
            {missed.length > 0 ? <p className="film-line">{quietMissedLine(missed)}</p> : null}
          </>
        ) : missed.map((key) => <p key={key} className="film-line is-missed">{unmetLine(key)}</p>)}
        {!grave && missed.length === 0 ? <p className="film-line">{UI.metAll}</p> : null}
        {fresh.length ? (
          <section className="film-deeds">
            <h2>{fresh.length > 1 ? UI.newDeeds : UI.newDeed}</h2>
            <ul role="list" className="deeds">
              {fresh.map(({ id, title, note }) => (
                <li key={id} className="is-earned"><span className="deed-mark" aria-hidden="true" /><p><strong>{title}</strong>{applyCast(note)}</p></li>
              ))}
            </ul>
          </section>
        ) : null}
        <button type="button" className="film-main" onClick={beginWithSameCast}>{UI.newGame}</button>
        <button type="button" className="film-plain" onClick={beginWithNewNames}>{UI.newGameNewNames}</button>
      </div>
      <header className="film-top">
        <span />
        <span className="film-tools">{tools}</span>
      </header>
      {sheets}
    </main>
  );
}
