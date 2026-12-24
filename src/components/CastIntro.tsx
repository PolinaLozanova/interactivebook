import { useRef, useState } from "react";
import { playChoiceClick } from "@/audio/audio";
import {
  CAST,
  CAST_KEYS,
  acceptNameInput,
  isCommonPlace,
  normalizeCastName,
  soundsFeminine,
  type CastKey,
} from "@/content/cast";
import { UI } from "@/content/ui";
import { useGame } from "@/game/GameProvider";
import { BookToolbar } from "./book/BookToolbar";

function blankDraft(): Record<CastKey, string> {
  return Object.fromEntries(
    CAST_KEYS.map((key) => [key, ""]),
  ) as Record<CastKey, string>;
}

function NameField({
  castKey,
  value,
  onChange,
  onBlur,
  inputRef,
}: {
  castKey: CastKey;
  value: string;
  onChange: (value: string) => void;
  onBlur: () => void;
  inputRef?: (node: HTMLInputElement | null) => void;
}) {
  return (
    <input
      ref={inputRef}
      className="cast-blank"
      value={value}
      placeholder={CAST[castKey].original}
      aria-label={CAST[castKey].original}
      aria-describedby="cast-instruction"
      spellCheck={false}
      autoComplete="off"
      maxLength={24}
      onChange={(event) => {
        if (acceptNameInput(event.target.value)) onChange(event.target.value);
      }}
      onBlur={onBlur}
    />
  );
}

export function CastIntro({ newGame = false }: { newGame?: boolean }) {
  const { presentation, hasSave, commitNames, saveNames, continueSave } = useGame();
  const canContinue = hasSave && !newGame;
  const [draft, setDraft] = useState<Record<CastKey, string>>(blankDraft);
  const [confirmRestart, setConfirmRestart] = useState(false);
  const hasNames = CAST_KEYS.some((key) => draft[key].trim() !== "");
  const [kept, setKept] = useState<Partial<Record<CastKey, string>>>({});
  const fields = useRef<Partial<Record<CastKey, HTMLInputElement | null>>>({});

  function update(key: CastKey, value: string) {
    setDraft((current) => ({ ...current, [key]: value }));
    setKept((current) => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  }

  function blur(key: CastKey) {
    setDraft((current) => ({
      ...current,
      [key]: normalizeCastName(key, current[key]),
    }));
  }

  function namesFromDraft(): Partial<Record<CastKey, string>> {
    const names: Partial<Record<CastKey, string>> = {};
    for (const key of CAST_KEYS) {
      const normalized = normalizeCastName(key, draft[key]);
      if (normalized) names[key] = normalized;
    }
    return names;
  }

  function start(names: Partial<Record<CastKey, string>>) {
    playChoiceClick();
    commitNames(names);
  }

  function field(key: CastKey) {
    return (
      <NameField
        castKey={key}
        value={draft[key]}
        onChange={(value) => update(key, value)}
        onBlur={() => blur(key)}
        inputRef={(node) => {
          fields.current[key] = node;
        }}
      />
    );
  }

  function feminine(key: CastKey) {
    if (CAST[key].kind !== "man") return null;
    const normalized = normalizeCastName(key, draft[key]);
    if (!soundsFeminine(draft[key]) || kept[key] === normalized) return null;
    return (
      <span className="cast-aside">
        {" "}
        {UI.feminineName}{" "}
        <button
          type="button"
          className="cast-mini"
          onClick={() => {
            playChoiceClick();
            setKept((current) => ({ ...current, [key]: normalized }));
          }}
        >
          {UI.keepFeminine}
        </button>{" "}
        <button
          type="button"
          className="cast-mini"
          onClick={() => {
            playChoiceClick();
            fields.current[key]?.focus();
          }}
        >
          {UI.changeName}
        </button>
      </span>
    );
  }

  return (
    <main className="book-shell cast-intro-shell">
      <div className="desk-scene" aria-hidden="true">
        <div className="desk-scene-photo" />
        <div className="desk-scene-veil" />
      </div>
      <BookToolbar />
      <div className="book-stage cast-intro-stage">
        <div
          className="book-spread cast-intro-spread"
          style={{ ["--book-scale" as string]: String(presentation.fontScale / 100) }}
        >
          <div className="cast-intro-scroll">
            <article className="folio left cast-intro-page">
              <div className="cast-art-space">
                <img
                  className="cast-intro-art"
                  src="/images/cast-intro.webp"
                  alt="Отворена книга, мастилница и перо."
                  width={1672}
                  height={941}
                />
              </div>
              <div className="folio-flow cast-copy">
              <p className="folio-p cast-lead">
                <em>Всяка история започва с хората в нея. Тази ще започне с твоите.</em>
              </p>
              <p className="cast-instruction" id="cast-instruction">{UI.castEditHint}</p>
              <p className="folio-p">
                Главният герой е млад мъж, който ще се забърка в нещо много по-голямо от него. Казва се {field("kalian")}.
                {feminine("kalian")}
              </p>
              <p className="folio-p">
                Най-много вярва на {field("brenor")}, мъжа, който го е научил на почти всичко, което знае. Поне така си мисли.
                {feminine("brenor")}
              </p>
              </div>
            </article>
            <article className="folio right cast-intro-page">
              <div className="folio-flow cast-copy">
              <p className="folio-p">
                Има си и любимо място, едно заведение, което се казва{" "}
                <span className="cast-place">
                  {field("varden")}.
                  {isCommonPlace(draft.varden) ? (
                    <span className="cast-aside">{UI.placeCommon}</span>
                  ) : null}
                </span>{" "}
                Там се чувства в безопасност, каквото и да става навън.
              </p>
              <p className="folio-p">
                Ако има късмет, по пътя ще срещне жена на име {field("ilina")}, която помага, без да задава въпроси.
              </p>
              <p className="folio-p">
                Може би ще намери и приятели. {field("deren")} е от онези, които вечно трябва да бъдат вадени от неприятности. {feminine("deren")} А {field("alden")} на всичко отговаря със „спокойно, имам план“, дори когато няма никакъв. {feminine("alden")}
              </p>
              <p className="folio-p">
                Ще има и хора, за които не е съвсем сигурен. {field("orven")} е мъж с голямо сърце, но точно затова лесно го лъжат. {feminine("orven")} А {field("sevar")} е от онези, които все „забравят“ да ти върнат рестото. {feminine("sevar")}
              </p>
              <p className="folio-p">
                И има хора, които е по-добре никога да не среща. Мъж на име {field("malek")}, заради когото би пресякъл на другия тротоар. {feminine("malek")} {field("edran")}, студен и педантичен до последната подробност. {feminine("edran")} И {field("vael")}, който винаги иска повече, отколкото му се полага. {feminine("vael")}
              </p>
              <p className="folio-p">А сега да видим какво ще направи историята с тях.</p>
              </div>
              <footer className="cast-footer">
                {confirmRestart ? (
                  <p className="cast-wipe" role="status">{UI.newGameWipe}</p>
                ) : null}
                <div className="cast-actions">
                  {(confirmRestart || canContinue) && (
                    <button
                      type="button"
                      className="combat-primary cast-secondary"
                      onClick={() => {
                        playChoiceClick();
                        setConfirmRestart(!confirmRestart);
                      }}
                    >
                      {confirmRestart ? UI.castCancel : UI.castRestart}
                    </button>
                  )}
                  {!confirmRestart && hasNames && (
                    <button
                      type="button"
                      className="combat-primary cast-secondary"
                      onClick={() => {
                        playChoiceClick();
                        setDraft(blankDraft());
                        setKept({});
                      }}
                    >
                      {UI.castClear}
                    </button>
                  )}
                  <button
                    type="button"
                    className="combat-primary cast-primary"
                    onClick={() => {
                      if (confirmRestart || !canContinue) {
                        start(namesFromDraft());
                      } else {
                        playChoiceClick();
                        saveNames(namesFromDraft());
                        continueSave();
                      }
                    }}
                  >
                    {confirmRestart ? UI.castConfirm : canContinue ? UI.continue : UI.castStart}
                  </button>
                </div>
              </footer>
            </article>
          </div>
        </div>
      </div>
    </main>
  );
}
