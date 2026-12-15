"use client";

import { motion } from "framer-motion";
import { WifiOff } from "lucide-react";
import type { GameState } from "@/game/types";
import { useGameStore } from "@/store/gameStore";
import { Header } from "./Header";
import { PlayerList } from "./PlayerList";
import { ActionPanel } from "./ActionPanel";
import { EventLog } from "./EventLog";
import { GameBoard } from "@/components/board/GameBoard";
import { AuctionModal } from "./AuctionModal";
import { CardModal } from "./CardModal";
import { GameOverModal } from "./GameOverModal";
import { PropertyManager } from "./PropertyManager";
import { RulesModal } from "./RulesModal";
import { TradeModal } from "./TradeModal";
// AI mode removed (online-only).
import { Toasts } from "./Toasts";

export function GameScreen({ game }: { game: GameState }) {
  const mode = useGameStore((state) => state.mode);
  const online = useGameStore((state) => state.online);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.4 }}
      className="relative min-h-screen"
    >
      <div className="pointer-events-none fixed inset-0 -z-10">
        <div className="absolute left-1/2 top-0 h-[500px] w-[900px] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse,rgba(35,70,110,.25),transparent_65%)]" />
        <div className="absolute bottom-0 right-0 h-[400px] w-[500px] rounded-full bg-[radial-gradient(ellipse,rgba(110,82,25,.12),transparent_65%)]" />
      </div>

      <Header />

      {mode === "online" && !online.connected ? (
        <div className="flex items-center justify-center gap-2 border-b border-rose-400/20 bg-rose-950/40 px-3 py-1.5 text-[11px] text-rose-200">
          <WifiOff size={12} />
          Connection lost — attempting to reconnect to room {online.room?.code ?? online.code}.
        </div>
      ) : null}

      <main className="mx-auto max-w-[1920px] px-2 py-3 sm:px-3 sm:py-4">
        <div className="flex flex-col gap-3 xl:grid xl:grid-cols-[minmax(0,1fr)_360px] 2xl:grid-cols-[minmax(0,1fr)_400px]">
          <div className="min-w-0">
            <GameBoard game={game} />
            <div className="mt-3 xl:hidden">
              <PlayerList game={game} />
            </div>
          </div>

          <div className="flex min-w-0 flex-col gap-3">
            <div className="hidden xl:block">
              <PlayerList game={game} />
            </div>
            <ActionPanel game={game} />
            <EventLog game={game} />
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 px-1 text-[9px] uppercase tracking-[0.12em] text-slate-700">
          <span>Autosave enabled · Refresh to resume</span>
          <span>Server-authoritative online game</span>
        </div>
      </main>
      <AuctionModal game={game} />
      <TradeModal game={game} />
      <PropertyManager game={game} />
      <CardModal />
      <GameOverModal game={game} />
      <RulesModal game={game} />
      <Toasts />
    </motion.div>
  );
}
