"use client";

import { Check, Cloud, DoorOpen, HelpCircle, Home, LogOut, RotateCcw, Wifi, WifiOff } from "lucide-react";
import { useState } from "react";
import { formatMoney } from "@/lib/utils";
import { useGameStore } from "@/store/gameStore";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";

export function Header() {
  const mode = useGameStore((state) => state.mode);
  const game = useGameStore((state) => state.game);
  const online = useGameStore((state) => state.online);
  const setModal = useGameStore((state) => state.setModal);
  const resetGame = useGameStore((state) => state.resetGame);
  const leaveRoom = useGameStore((state) => state.leaveRoom);
  const lastSavedAt = useGameStore((state) => state.lastSavedAt);
  const [confirmLeave, setConfirmLeave] = useState(false);

  const current = game ? game.players[game.currentPlayerIndex] : null;

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-white/[0.06] bg-ink-950/75 backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-[1800px] items-center justify-between gap-3 px-3 sm:h-16 sm:px-5">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-gold-500/30 bg-gradient-to-br from-gold-400/20 to-transparent">
              <Home size={17} className="text-gold-300" />
            </div>
            <div className="min-w-0">
              <div className="font-display text-sm font-bold leading-none tracking-[0.16em] text-cream-50 sm:text-base">
                MONOPOLY
              </div>
              <div className="mt-1 hidden text-[8px] uppercase tracking-[0.22em] text-slate-500 sm:block">
                Property trading game
              </div>
            </div>
            {current && game ? (
              <div className="ml-2 hidden items-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.04] py-1 pl-1 pr-3 md:flex">
                <span className="h-5 w-5 rounded-full" style={{ backgroundColor: current.color }} />
                <span className="max-w-[140px] truncate text-[11px] text-slate-300">{current.name}</span>
                <span className="font-mono text-[10px] text-gold-300">{formatMoney(current.cash)}</span>
              </div>
            ) : null}
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            {mode === "online" ? (
              <div className="hidden items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-[10px] text-slate-400 sm:flex">
                {online.connected ? <Wifi size={11} className="text-emerald-400" /> : <WifiOff size={11} className="text-rose-400" />}
                <span className="uppercase tracking-[0.12em]">Room</span>
                <span className="font-mono text-xs font-semibold tracking-[0.14em] text-gold-300">{online.room?.code ?? online.code ?? "—"}</span>
              </div>
            ) : (
              <div className="hidden items-center gap-1.5 rounded-lg border border-gold-500/20 bg-gold-500/[0.06] px-2.5 py-1.5 text-[9px] font-semibold uppercase tracking-[0.14em] text-gold-300 sm:flex">
                {mode === "ai" ? "Vs AI" : "Local"}
              </div>
            )}

            <div className="hidden items-center gap-1.5 px-1 text-[9px] uppercase tracking-[0.1em] text-slate-600 lg:flex">
              <Cloud size={11} />
              {lastSavedAt ? (
                <span className="inline-flex items-center gap-1">
                  Saved <Check size={10} className="text-emerald-500/70" />
                </span>
              ) : (
                "Not saved"
              )}
            </div>

            <Button variant="ghost" size="sm" icon={<HelpCircle size={14} />} onClick={() => setModal("rules")}>
              <span className="hidden sm:inline">Rules</span>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              icon={mode === "online" ? <LogOut size={14} /> : <RotateCcw size={14} />}
              onClick={() => setConfirmLeave(true)}
            >
              <span className="hidden sm:inline">{mode === "online" ? "Leave" : "New"}</span>
            </Button>
          </div>
        </div>
      </header>

      <Modal
        open={confirmLeave}
        onClose={() => setConfirmLeave(false)}
        title={mode === "online" ? "Leave the room?" : "Start a new game?"}
        subtitle={mode === "online" ? "Your seat will auto-play until you return." : "The current saved game will be replaced."}
        size="sm"
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setConfirmLeave(false)}>
              Cancel
            </Button>
            <Button
              variant={mode === "online" ? "danger" : "primary"}
              size="sm"
              icon={mode === "online" ? <DoorOpen size={14} /> : <RotateCcw size={14} />}
              onClick={() => {
                setConfirmLeave(false);
                if (mode === "online") leaveRoom();
                else resetGame();
              }}
            >
              {mode === "online" ? "Leave room" : "Start new game"}
            </Button>
          </>
        }
      >
        <p className="text-sm leading-relaxed text-slate-400">
          {mode === "online"
            ? "Your properties will be managed automatically by the room while you are away. You can rejoin with the room code and your saved seat."
            : "Your progress is saved automatically. Starting a new game returns you to the setup screen."}
        </p>
      </Modal>
    </>
  );
}
