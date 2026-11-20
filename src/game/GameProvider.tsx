import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useState,
  type ReactNode,
} from "react";
import { SCENE_BY_ID } from "@/content/scenes";
import { reduce, type Action } from "@/engine/game";
import {
  loadSave,
  storageStatus,
  writeToStorage,
} from "@/engine/persistence";
import { defaultPresentation } from "@/engine/persistence";
import { revealLinearContinuations } from "@/engine/reading";
import { createInitialState } from "@/engine/state";
import type { FontScale, GameState, Presentation } from "@/engine/types";

type Screen = "start" | "play";

type GameContextValue = {
  screen: Screen;
  state: GameState;
  presentation: Presentation;
  hasSave: boolean;
  staleSave: boolean;
  askNewGame: boolean;
  dispatch: (action: Action) => void;
  setCursor: (sceneId: string, blockId: string, word: number) => void;
  setFontScale: (scale: FontScale) => void;
  startNew: () => void;
  confirmNew: () => void;
  cancelNew: () => void;
  continueSave: () => void;
  toStart: () => void;
};

const GameContext = createContext<GameContextValue | null>(null);

export function GameProvider({ children }: { children: ReactNode }) {
  const existing = loadSave();
  const [state, dispatch] = useReducer(
    reduce,
    existing?.state ?? createInitialState(),
    revealLinearContinuations,
  );
  const [presentation, setPresentation] = useState<Presentation>(
    existing?.presentation ?? defaultPresentation(),
  );
  const [screen, setScreen] = useState<Screen>("start");
  const [askNewGame, setAskNewGame] = useState(false);

  useEffect(() => {
    if (screen === "play") writeToStorage(state, presentation);
  }, [state, presentation, screen]);

  useEffect(() => {
    window.history.replaceState({ scene: state.sceneId }, "");
    const onPop = () => {
      window.history.pushState({ scene: state.sceneId }, "");
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [state.sceneId]);

  const value = useMemo<GameContextValue>(
    () => ({
      screen,
      state,
      presentation,
      hasSave: storageStatus() === "ready",
      staleSave: storageStatus() === "stale",
      askNewGame,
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
        if (loadSave()) setAskNewGame(true);
        else {
          dispatch({ type: "newGame" });
          setPresentation(defaultPresentation());
          setScreen("play");
        }
      },
      confirmNew: () => {
        dispatch({ type: "newGame" });
        setPresentation(defaultPresentation());
        setAskNewGame(false);
        setScreen("play");
      },
      cancelNew: () => setAskNewGame(false),
      continueSave: () => setScreen("play"),
      toStart: () => setScreen("start"),
    }),
    [screen, state, presentation, askNewGame],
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
