import { useEffect, useRef, useState, type ReactNode } from "react";
import { UI } from "@/content/ui";
import { useGame } from "@/game/GameProvider";
import { SoundControl } from "./SoundControl";
import { BookIcon, CaretIcon, CheckIcon } from "./UiIcons";

export const TYPE_SIZES = [
  [90, UI.typeSmall],
  [100, UI.typeMedium],
  [118, UI.typeLarge],
] as const;

export function BookToolbar({
  firstSpread = false,
  children,
}: {
  firstSpread?: boolean;
  children?: ReactNode;
}) {
  const { presentation, setFontScale, toStart } = useGame();
  const [typeOpen, setTypeOpen] = useState(false);
  const typeButton = useRef<HTMLButtonElement>(null);
  const typeMenu = useRef<HTMLDivElement>(null);
  const typeAnchor = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!typeOpen) return;
    const items = () =>
      [...typeMenu.current?.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]') ?? []];
    const selected = items().find((item) => item.getAttribute("aria-checked") === "true");
    (selected ?? items()[0])?.focus();

    function onKey(event: KeyboardEvent) {
      const list = items();
      const index = list.indexOf(document.activeElement as HTMLButtonElement);
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        event.stopPropagation();
        const step = event.key === "ArrowDown" ? 1 : -1;
        const next = list[(index + step + list.length) % list.length];
        next?.focus();
        return;
      }
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        setTypeOpen(false);
        typeButton.current?.focus();
      }
    }

    function onPointer(event: PointerEvent) {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (typeAnchor.current?.contains(target)) return;
      setTypeOpen(false);
    }

    document.addEventListener("keydown", onKey, true);
    document.addEventListener("pointerdown", onPointer, true);
    return () => {
      document.removeEventListener("keydown", onKey, true);
      document.removeEventListener("pointerdown", onPointer, true);
    };
  }, [typeOpen]);


  return (
    <header className="book-toolbar">
      <button type="button" className="book-toolbar-btn book-toolbar-title" onClick={toStart}>
        <BookIcon />
        <span>{UI.title}</span>
      </button>
      <div className="folio-scene-divider book-toolbar-divider" aria-hidden="true" />
      <div className="book-toolbar-tools">
        {children}
        <SoundControl
          firstSpread={firstSpread}
          forceClose={typeOpen}
          onBeforeOpen={() => setTypeOpen(false)}
        />
        <div className="type-anchor" ref={typeAnchor}>
          <button
            ref={typeButton}
            type="button"
            className="book-toolbar-btn"
            aria-label={UI.typeSize}
            aria-haspopup="menu"
            aria-expanded={typeOpen}
            aria-controls="type-menu"
            onClick={() => setTypeOpen((open) => !open)}
          >
            Аа
            <CaretIcon />
          </button>
          {typeOpen ? (
            <div
              ref={typeMenu}
              id="type-menu"
              className="type-menu"
              role="menu"
              aria-label={UI.typeSize}
            >
              {TYPE_SIZES.map(([scale, label]) => {
                const current = presentation.fontScale === scale;
                return (
                  <button
                    key={scale}
                    type="button"
                    role="menuitemradio"
                    aria-checked={current}
                    className="type-option"
                    onClick={() => {
                      setFontScale(scale);
                      setTypeOpen(false);
                      typeButton.current?.focus();
                    }}
                  >
                    <span className="type-check">{current ? <CheckIcon /> : null}</span>
                    {label}
                  </button>
                );
              })}
            </div>
          ) : null}
        </div>
      </div>
    </header>
  );
}
