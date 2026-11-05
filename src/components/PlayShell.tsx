import { useEffect, useState } from "react";
import { UI } from "@/content/ui";
import { useGame, useScene } from "@/game/GameProvider";
import { Backpack } from "./Backpack";
import { EquipmentScreen } from "./EquipmentScreen";
import { Reader } from "./Reader";
import { UnwrittenEnd } from "./UnwrittenEnd";

export function PlayShell() {
  const { dispatch } = useGame();
  const scene = useScene();
  const [packOpen, setPackOpen] = useState(false);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setPackOpen(false);
        return;
      }
      if (
        event.key === "Enter" &&
        !packOpen &&
        scene?.continueTo &&
        !scene.choices?.length &&
        scene.kind !== "equipment"
      ) {
        event.preventDefault();
        dispatch({ type: "continue" });
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [dispatch, packOpen, scene]);

  return (
    <div className="min-h-dvh bg-ink">
      <header className="sticky top-0 z-10 border-b border-line bg-ink/90 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-5 py-3">
          <p className="font-serif text-sm text-muted">{UI.title}</p>
          <button
            type="button"
            onClick={() => setPackOpen(true)}
            className="min-h-11 cursor-pointer rounded-lg border border-line px-3 text-sm font-semibold text-paper hover:border-bronze"
          >
            {UI.backpack}
          </button>
        </div>
      </header>
      {scene?.kind === "equipment" ? (
        <EquipmentScreen />
      ) : scene?.kind === "unwritten" ? (
        <UnwrittenEnd />
      ) : (
        <Reader />
      )}
      {packOpen ? <Backpack onClose={() => setPackOpen(false)} /> : null}
    </div>
  );
}
