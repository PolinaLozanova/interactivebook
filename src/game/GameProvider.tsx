import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useState,
  type ReactNode,
} from "react";
import {
  bumpCompletions,
  hasCastRecord,
  setCast,
  subscribeCast,
  type CastKey,
} from "@/content/cast";
import { withMeets } from "@/content/meets";
import { SCENE_BY_ID } from "@/content/scenes";
import { reduce, type Action } from "@/engine/game";
import { loadEndingArchive, rememberEnding, type EndingId } from "@/engine/endingArchive";
import {
  loadSave,
  storageStatus,
  writeToStorage,
} from "@/engine/persistence";
import { defaultPresentation } from "@/engine/persistence";
import { isBookEnding, resumeReading } from "@/engine/reading";
import { createInitialState } from "@/engine/state";
import { BACK_LEVEL } from "@/components/phone/backStack";
import { useBack } from "@/components/phone/useBack";
import type { FontScale, GameState, Presentation } from "@/engine/types";

type Screen = "start" | "intro" | "new-names" | "play" | "finale";

type GameContextValue = {
  screen: Screen;
  state: GameState;
  presentation: Presentation;
  hasSave: boolean;
  staleSave: boolean;
  unfinished: boolean;
  askNewGame: boolean;
  castRevision: number;
  endings: readonly EndingId[];
  dispatch: (action: Action) => void;
  setCursor: (sceneId: string, blockId: string, word: number) => void;
  setFontScale: (scale: FontScale) => void;
  startNew: () => void;
  beginWithSameCast: () => void;
  beginWithNewNames: () => void;
  commitNames: (names: Partial<Record<CastKey, string>>) => void;
  saveNames: (names: Partial<Record<CastKey, string>>) => void;
  cancelNew: () => void;
  continueSave: () => void;
  openFinale: () => void;
  toStart: () => void;
};

const GameContext = createContext<GameContextValue | null>(null);

export function GameProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reduce, null, () => {
    const existing = loadSave();
    return withMeets(resumeReading(existing?.state ?? createInitialState()));
  });
  const [presentation, setPresentation] = useState<Presentation>(
    () => loadSave()?.presentation ?? defaultPresentation(),
  );
  const [screen, setScreen] = useState<Screen>("start");
  const [askNewGame, setAskNewGame] = useState(false);
  const [castRevision, setCastRevision] = useState(0);
  const [endings, setEndings] = useState(loadEndingArchive);

  useEffect(() => subscribeCast(() => setCastRevision((value) => value + 1)), []);

  useEffect(() => {
    if (screen === "play") writeToStorage(state, presentation);
  }, [state, presentation, screen]);

  // Back never leaves the book from inside it. The reading page answers before this layer.
  useBack(screen !== "start", () => setScreen("start"), BACK_LEVEL.book);
  useBack(askNewGame, () => setAskNewGame(false));

  // The strip behind the phone's clock takes the colour of what is under it.
  useEffect(() => {
    document.querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", screen === "start" ? "#0b0908" : "#d9cdb4");
  }, [screen]);

  const value = useMemo<GameContextValue>(
    () => ({
      screen,
      state,
      presentation,
      hasSave: storageStatus() === "ready",
      staleSave: storageStatus() === "stale",
      unfinished: storageStatus() === "ready" && !isBookEnding(state),
      askNewGame,
      castRevision,
      endings,
      dispatch,
      setCursor: (sceneId, blockId, word) => {
        setPresentation((current) => ({
          ...current,
          cursor: { sceneId, blockId, word },
        }));
        dispatch({ type: "readingProgress", sceneId, blockId });
      },
      setFontScale: (fontScale) => {
        setPresentation((current) => ({ ...current, fontScale }));
      },
      startNew: () => {
        if (!hasCastRecord()) {
          setScreen("intro");
          return;
        }
        setAskNewGame(true);
      },
      beginWithSameCast: () => {
        dispatch({ type: "newGame" });
        setPresentation((current) => ({
          ...defaultPresentation(),
          fontScale: current.fontScale,
        }));
        setAskNewGame(false);
        setScreen("play");
      },
      beginWithNewNames: () => {
        setAskNewGame(false);
        setScreen("new-names");
      },
      saveNames: (names) => {
        setCast(names);
      },
      commitNames: (names) => {
        setCast(names);
        dispatch({ type: "newGame" });
        setPresentation((current) => ({
          ...defaultPresentation(),
          fontScale: current.fontScale,
        }));
        setAskNewGame(false);
        setScreen("play");
      },
      cancelNew: () => setAskNewGame(false),
      continueSave: () => {
        setAskNewGame(false);
        setScreen("play");
      },
      openFinale: () => {
        if (!isBookEnding(state)) return;
        setEndings(rememberEnding(state, endings));
        if (!state.finaleNoted) bumpCompletions();
        dispatch({ type: "noteFinale" });
        setScreen("finale");
      },
      toStart: () => setScreen("start"),
    }),
    [screen, state, presentation, askNewGame, castRevision, endings],
  );

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}

export function useGame() {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error("useGame must be used within GameProvider");
  return ctx;
}

export function useScene() {
  const { state } = useGame();
  return SCENE_BY_ID[state.sceneId];
}
