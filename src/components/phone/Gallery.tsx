import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { applyCast } from "@/content/cast";
import { GALLERY, GALLERY_SIZE, gallerySrc } from "@/content/gallery";
import { pictureSrc } from "@/content/film";
import { UI } from "@/content/ui";
import { ACHIEVEMENTS, collection } from "@/engine/collection";
import { ParchmentDialog } from "@/components/book/ParchmentDialog";

type Sheet = { onClose: () => void; returnFocus: HTMLElement | null };

/** The pictures gathered over all readings. What is not found yet is only a seal. */
export function Gallery({ onClose, returnFocus }: Sheet) {
  const [{ pictures }] = useState(collection);
  const [open, setOpen] = useState<string | null>(null);
  const seen = GALLERY.flat().filter((name) => pictures.includes(name));
  const pull = useRef<number | null>(null);

  function step(by: number) {
    const next = open ? seen[seen.indexOf(open) + by] : undefined;
    if (next) setOpen(next);
  }

  return (
    <ParchmentDialog open onClose={open ? () => setOpen(null) : onClose} returnFocus={returnFocus} title={UI.gallery}
      className="journal-dialog gallery-dialog">
      <div className="journal-panel" tabIndex={0}>
        <Count found={seen.length} all={GALLERY_SIZE} />
        {GALLERY.map((row, at) => {
          const found = row.filter((name) => pictures.includes(name)).length;
          return (
            <section key={at} className="gallery-part">
              <h3>{UI.galleryPart.replace("{x}", String(found)).replace("{y}", String(row.length))}</h3>
              <ul role="list">
                {row.map((name, index) => (
                  <li key={name}>
                    {pictures.includes(name) ? (
                      <button type="button" aria-label={UI.galleryOpen.replace("{n}", String(index + 1))} onClick={() => setOpen(name)}>
                        <img src={gallerySrc(name)} alt="" loading="lazy" draggable={false} />
                      </button>
                    ) : <span className="gallery-seal" role="img" aria-label={UI.gallerySealed} />}
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
      {open ? createPortal(
        <div className="gallery-view" role="img" aria-label={UI.gallery}
          onPointerDown={(event) => { pull.current = event.clientX; }}
          onClick={(event) => {
            event.stopPropagation();
            const way = event.clientX - (pull.current ?? event.clientX);
            if (Math.abs(way) < 40) setOpen(null);
            else step(way < 0 ? 1 : -1);
          }}>
          <img key={open} src={pictureSrc(open)} alt="" draggable={false} />
        </div>, document.body) : null}
    </ParchmentDialog>
  );
}

/** What was done, over all readings. */
export function Deeds({ onClose, returnFocus }: Sheet) {
  const [{ earned }] = useState(collection);
  const got = ACHIEVEMENTS.filter(({ id }) => earned.includes(id));
  return (
    <ParchmentDialog open onClose={onClose} returnFocus={returnFocus} title={UI.deeds} className="journal-dialog gallery-dialog">
      <div className="journal-panel" tabIndex={0}>
        <Count found={got.length} all={ACHIEVEMENTS.length} />
        <ul role="list" className="deeds">
          {got.map(({ id, title, note }) => (
            <li key={id} className="is-earned"><span className="deed-mark" aria-hidden="true" /><p><strong>{title}</strong>{applyCast(note)}</p></li>
          ))}
        </ul>
        <div className="deeds-sealed" role="img" aria-label={`${UI.gallerySealed}: ${ACHIEVEMENTS.length - got.length}`}>
          {ACHIEVEMENTS.slice(got.length).map(({ id }) => <span key={id} className="deed-mark" />)}
        </div>
      </div>
    </ParchmentDialog>
  );
}

function Count({ found, all }: { found: number; all: number }) {
  return <p className="gallery-count">{UI.galleryFound.replace("{x}", String(found)).replace("{y}", String(all))}</p>;
}
