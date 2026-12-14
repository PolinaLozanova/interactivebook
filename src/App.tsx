import { CastIntro } from "@/components/CastIntro";
import { FinalePage } from "@/components/FinalePage";
import { PlayShell } from "@/components/PlayShell";
import { StartScreen } from "@/components/StartScreen";
import { GameProvider, useGame } from "@/game/GameProvider";

function Gate() {
  const { screen } = useGame();
  if (screen === "new-names") return <CastIntro newGame />;
  if (screen === "intro") return <CastIntro />;
  if (screen === "finale") return <FinalePage />;
  if (screen === "start") return <StartScreen />;
  return <PlayShell />;
}

export default function App() {
  return (
    <GameProvider>
      <Gate />
    </GameProvider>
  );
}
