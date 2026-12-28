import { Fragment, useEffect, useRef, useState } from "react";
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
import { usePhone } from "./phone/usePhone";
import { BookToolbar } from "./book/BookToolbar";

/** Alphabetical on purpose: the order and the text give away nobody's side. */
const SEVEN_MEN = ["alden", "vael", "deren", "edran", "malek", "orven", "sevar"] as const satisfies readonly CastKey[];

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
      autoCapitalize="words"
      enterKeyHint="done"
      onKeyDown={(event) => {
        if (event.key === "Enter") event.currentTarget.blur();
      }}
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
  const phone = usePhone();
  const canContinue = hasSave && !newGame;
  const [draft, setDraft] = useState<Record<CastKey, string>>(blankDraft);
  const [confirmRestart, setConfirmRestart] = useState(false);
  const [showOthers, setShowOthers] = useState(false);
  const others = useRef<HTMLDivElement>(null);
  const hasNames = CAST_KEYS.some((key) => draft[key].trim() !== "");
  const [kept, setKept] = useState<Partial<Record<CastKey, string>>>({});
  const fields = useRef<Partial<Record<CastKey, HTMLInputElement | null>>>({});

  useEffect(() => {
    if (showOthers) others.current?.focus({ preventScroll: true });
  }, [showOthers]);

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
      {phone ? null : <BookToolbar />}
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
                Главният герой е млад мъж, който още не подозира в какво се забърква. Казва се {field("kalian")}.
                {feminine("kalian")}
              </p>
              <p className="folio-p">
                Отгледал го е {field("brenor")} и го е научил на почти всичко. За останалото ще се наложи да импровизира.
                {feminine("brenor")}
              </p>
              </div>
            </article>
            <article className="folio right cast-intro-page">
              <div className="folio-flow cast-copy">
              <p className="folio-p">
                Живее в крепостта{" "}
                <span className="cast-place">
                  {field("varden")}.
                  {isCommonPlace(draft.varden) ? (
                    <span className="cast-aside">{UI.placeCommon}</span>
                  ) : null}
                </span>{" "}
                Стените са дебели, супата е рядка.
              </p>
              <p className="folio-p">
                По пътя ще срещне една жена и седем мъже. Не, не е онази приказка. Тук никой не пее, а отровата не е в ябълката.
              </p>
              <p className="folio-p">
                Кой какъв е, няма да ти кажем. Ние знаем, но обещахме да мълчим.
              </p>
              {showOthers ? (
                <div ref={others} tabIndex={-1} className="cast-others" role="group" aria-label={UI.castOthers}>
                  <p className="folio-p cast-group"><strong>Жената:</strong> {field("ilina")}</p>
                  <p className="folio-p cast-group">
                    <strong>Седемте мъже:</strong>{" "}
                    {SEVEN_MEN.map((key, index) => (
                      <Fragment key={key}>
                        {index === 0 ? null : index === SEVEN_MEN.length - 1 ? " и " : ", "}
                        {field(key)}
                        {feminine(key)}
                      </Fragment>
                    ))}
                  </p>
                  <p className="folio-p cast-quip">
                    Ако кръстиш някого на шефа си, помисли добре. Може да се окаже герой. Може и да не доживее до закуска.
                  </p>{" "}
                  <p className="folio-p cast-quip">Бившите са на твоя отговорност.</p>{" "}
                  <p className="folio-p cast-quip"><em>После не казвай, че не сме те предупредили.</em></p>
                </div>
              ) : (
                <button type="button" className="cast-more" onClick={() => { playChoiceClick(); setShowOthers(true); }}>
                  {UI.castNameOthers}
                </button>
              )}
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
