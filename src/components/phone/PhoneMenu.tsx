import { useState } from "react";
import { UI } from "@/content/ui";
import { useGame } from "@/game/GameProvider";
import { ParchmentDialog } from "@/components/book/ParchmentDialog";
import { SoundSettings } from "@/components/book/SoundControl";
import { TYPE_SIZES } from "@/components/book/BookToolbar";
import { CheckIcon } from "@/components/book/UiIcons";
import { canVibrate, hapticsEnabled, setHapticsEnabled } from "./haptics";

/** Letters, sound and the way back to the cover: the rarely used things in one sheet. */
export function PhoneMenu({ onClose, returnFocus }: { onClose: () => void; returnFocus: HTMLElement | null }) {
  const { presentation, setFontScale, toStart } = useGame();
  const [haptics, setHaptics] = useState(hapticsEnabled);
  return (
    <ParchmentDialog open onClose={onClose} returnFocus={returnFocus} title={UI.phoneMenu} className="phone-menu">
      <section className="phone-menu-part">
        <h3 className="phone-menu-title">{UI.typeSize}</h3>
        <div className="phone-sizes" role="radiogroup" aria-label={UI.typeSize}>
          {TYPE_SIZES.map(([scale, label]) => (
            <button
              key={scale}
              type="button"
              role="radio"
              aria-checked={presentation.fontScale === scale}
              aria-label={label}
              className="phone-size"
              onClick={() => setFontScale(scale)}
            >
              <span aria-hidden="true" style={{ fontSize: `${(1.35 * scale) / 100}rem` }}>Аа</span>
            </button>
          ))}
        </div>
      </section>
      <section className="phone-menu-part">
        <h3 className="phone-menu-title">{UI.soundMenu}</h3>
        <SoundSettings />
        {canVibrate() ? (
          <button
            type="button"
            className="type-option"
            aria-pressed={haptics}
            onClick={() => {
              setHapticsEnabled(!haptics);
              setHaptics(!haptics);
            }}
          >
            <span className="type-check">{haptics ? <CheckIcon /> : null}</span>
            {UI.haptics}
          </button>
        ) : null}
      </section>
      <button type="button" className="phone-menu-cover" onClick={() => { onClose(); toStart(); }}>
        {UI.toCover}
      </button>
    </ParchmentDialog>
  );
}
