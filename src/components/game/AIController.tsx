"use client";

import { useEffect } from "react";
import { aiActorFor, useGameStore } from "@/store/gameStore";

export function AIController() {
  const game = useGameStore((state) => state.game);
  const mode = useGameStore((state) => state.mode);
  const busy = useGameStore((state) => state.busy);
  const runAI = useGameStore((state) => state.runAI);

  useEffect(() => {
    if (!game || mode !== "ai" || busy || game.phase === "game-over") return;
    const actorId = aiActorFor(game);
    if (!actorId) return;
    const actor = game.players.find((player) => player.id === actorId);
    const base = actor?.difficulty === "hard" ? 650 : actor?.difficulty === "easy" ? 950 : 800;
    const delay = base + Math.random() * 500;
    const timer = window.setTimeout(() => {
      runAI();
    }, delay);
    return () => window.clearTimeout(timer);
  }, [game, mode, busy, runAI]);

  return null;
}
