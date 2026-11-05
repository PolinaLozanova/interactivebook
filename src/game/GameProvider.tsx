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
  loadFromStorage,
  writeToStorage,
} from "@/engine/persistence";
import { createInitialState } from "@/engine/state";
import type { GameState } from "@/engine/types";

type Screen = "start" | "play";

type GameContextValue = {
  screen: Screen;
  state: GameState;
  hasSave: boolean;
  askNewGame: boolean;
  dispatch: (action: Action) => void;
  startNew: () => void;
  confirmNew: () => void;
  cancelNew: () => void;
  continueSave: () => void;
  toStart: () => void;
};

const GameContext = createContext<GameContextValue | null>(null);

export function GameProvider({ children }: { children: ReactNode }) {
  const existing = loadFromStorage();
  const [state, dispatch] = useReducer(reduce, existing ?? createInitialState());
  const [screen, setScreen] = useState<Screen>("start");
  const [askNewGame, setAskNewGame] = useState(false);

  useEffect(() => {
    if (screen === "play") writeToStorage(state);
  }, [state, screen]);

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
      hasSave: Boolean(loadFromStorage()),
      askNewGame,
      dispatch,
      startNew: () => {
        if (loadFromStorage()) setAskNewGame(true);
        else {
          dispatch({ type: "newGame" });
          setScreen("play");
        }
      },
      confirmNew: () => {
        dispatch({ type: "newGame" });
        setAskNewGame(false);
        setScreen("play");
      },
      cancelNew: () => setAskNewGame(false),
      continueSave: () => setScreen("play"),
      toStart: () => setScreen("start"),
    }),
    [screen, state, askNewGame],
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
