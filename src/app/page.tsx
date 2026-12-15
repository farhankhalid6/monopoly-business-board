"use client";

import { motion } from "framer-motion";
import { useEffect, useState } from "react";
import { Crown } from "lucide-react";
import { useGameStore } from "@/store/gameStore";
import { SetupScreen } from "@/components/setup/SetupScreen";
import { GameScreen } from "@/components/game/GameScreen";

function LoadingScreen() {
  return (
    <div className="flex min-h-screen items-center justify-center">
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        className="flex flex-col items-center gap-4"
      >
        <span className="flex h-14 w-14 items-center justify-center rounded-2xl border border-gold-500/30 bg-gold-500/10">
          <Crown size={26} className="text-gold-300" />
        </span>
        <div className="h-0.5 w-32 overflow-hidden rounded-full bg-white/10">
          <motion.div
            className="h-full w-1/2 rounded-full bg-gold-400"
            animate={{ x: ["-100%", "200%"] }}
            transition={{ duration: 1.3, repeat: Infinity, ease: "easeInOut" }}
          />
        </div>
        <p className="text-[10px] uppercase tracking-[0.26em] text-slate-500">Shuffling the deck</p>
      </motion.div>
    </div>
  );
}

export default function Page() {
  const hydrated = useGameStore((state) => state.hydrated);
  const game = useGameStore((state) => state.game);
  const screen = useGameStore((state) => state.screen);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const boot = async () => {
      try {
        await useGameStore.persist.rehydrate();
      } catch {
        setError("Your saved game could not be read. Starting fresh.");
      }
      if (cancelled) return;
      useGameStore.getState().markHydrated();
      const state = useGameStore.getState();
      if (state.mode === "online" && state.online.code && state.online.secret) {
        state.initOnline();
      }
    };
    void boot();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    document.documentElement.classList.remove("reduced-motion");
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      document.documentElement.classList.add("reduced-motion");
    }
  }, [hydrated]);

  if (!hydrated) return <LoadingScreen />;

  return (
    <>
      {error ? (
        <div className="fixed inset-x-0 top-0 z-[110] bg-rose-950/90 px-3 py-1.5 text-center text-[11px] text-rose-200 backdrop-blur">
          {error}
        </div>
      ) : null}
      {screen === "game" && game ? <GameScreen game={game} /> : <SetupScreen />}
    </>
  );
}
