import { PlayShell } from "@/components/PlayShell";
import { StartScreen } from "@/components/StartScreen";
import { GameProvider, useGame } from "@/game/GameProvider";

function Gate() {
  const { screen } = useGame();
  return screen === "start" ? <StartScreen /> : <PlayShell />;
}

export default function App() {
  return (
    <GameProvider>
      <Gate />
    </GameProvider>
  );
}
