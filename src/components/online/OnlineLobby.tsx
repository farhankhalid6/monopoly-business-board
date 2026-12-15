"use client";

import { motion } from "framer-motion";
import { Check, Copy, Crown, DoorOpen, Loader2, Play, Users, Wifi, WifiOff } from "lucide-react";
import type { GameSettings } from "@/game/types";
import { formatMoney, cn } from "@/lib/utils";
import { useGameStore } from "@/store/gameStore";
import { Button } from "@/components/ui/Button";
import { TokenGlyph } from "@/components/ui/TokenIcon";

export function OnlineLobby({ settings }: { settings: GameSettings }) {
  const online = useGameStore((state) => state.online);
  const startOnlineGame = useGameStore((state) => state.startOnlineGame);
  const leaveRoom = useGameStore((state) => state.leaveRoom);
  const notify = useGameStore((state) => state.notify);
  const room = online.room;

  if (!room) {
    return (
      <div className="rounded-xl border border-white/[0.07] bg-white/[0.025] p-6 text-center">
        {online.pending ? (
          <>
            <Loader2 size={22} className="mx-auto animate-spin text-gold-400" />
            <p className="mt-2 text-sm text-slate-400">Connecting to the room…</p>
          </>
        ) : (
          <>
            <WifiOff size={22} className="mx-auto text-slate-600" />
            <p className="mt-2 text-sm text-slate-400">Not connected to a room.</p>
            <p className="mt-1 text-xs text-slate-600">Create a private room or join with a five-letter code.</p>
          </>
        )}
      </div>
    );
  }

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(room.code);
      notify("Room code copied to clipboard.", "success");
    } catch {
      notify(`Room code: ${room.code}`, "info");
    }
  };

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-3">
      <div className="relative overflow-hidden rounded-xl border border-gold-500/25 bg-gold-500/[0.06] p-4">
        <div className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full bg-gold-500/10 blur-2xl" />
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-[9px] font-semibold uppercase tracking-[0.2em] text-gold-400/80">Private room code</div>
            <div className="mt-1 flex items-center gap-2">
              <span className="font-mono text-2xl font-bold tracking-[0.32em] text-cream-50">{room.code}</span>
              <Button variant="ghost" size="icon" onClick={copyCode} aria-label="Copy room code">
                <Copy size={14} />
              </Button>
            </div>
            <div className="mt-1 inline-flex items-center gap-1 text-[10px] text-slate-400">
              {online.connected ? <Wifi size={11} className="text-emerald-400" /> : <WifiOff size={11} className="text-rose-400" />}
              {online.connected ? "Connected" : "Reconnecting"}
              <span className="mx-1 text-slate-700">·</span>
              <Users size={11} /> {room.players.length}/6 players
            </div>
          </div>
          <div className="flex h-12 w-12 items-center justify-center rounded-full border border-gold-500/30 bg-ink-950/40">
            <Crown size={20} className="text-gold-300" />
          </div>
        </div>
      </div>

      <div className="space-y-1.5">
        {room.players.map((player, index) => (
          <motion.div
            key={player.id}
            initial={{ opacity: 0, x: -6 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: index * 0.04 }}
            className={cn(
              "flex items-center gap-2.5 rounded-xl border px-3 py-2",
              player.id === online.playerId
                ? "border-gold-500/30 bg-gold-500/[0.06]"
                : "border-white/[0.07] bg-white/[0.025]",
            )}
          >
            <span
              className="flex h-8 w-8 items-center justify-center rounded-full ring-1 ring-white/25"
              style={{ backgroundColor: player.color }}
            >
              <TokenGlyph token={player.token} size={14} className="text-white" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 text-xs text-cream-50">
                {player.name}
                {player.isHost ? (
                  <span className="inline-flex items-center gap-0.5 rounded bg-gold-500/15 px-1 py-0.5 text-[8px] font-semibold uppercase tracking-[0.08em] text-gold-300">
                    <Crown size={8} /> Host
                  </span>
                ) : null}
                {player.id === online.playerId ? (
                  <span className="rounded bg-white/[0.07] px-1 py-0.5 text-[8px] uppercase tracking-[0.08em] text-slate-400">You</span>
                ) : null}
              </div>
              <div className={cn("mt-0.5 inline-flex items-center gap-1 text-[9px]", player.connected ? "text-emerald-400" : "text-rose-400")}>
                {player.connected ? <Check size={9} /> : <WifiOff size={9} />}
                {player.connected ? "Ready" : "Disconnected"}
              </div>
            </div>
            <span className="font-mono text-[10px] text-slate-500">P{index + 1}</span>
          </motion.div>
        ))}
        {Array.from({ length: Math.max(0, 2 - room.players.length) }).map((_, index) => (
          <div key={`empty-${index}`} className="flex items-center gap-2.5 rounded-xl border border-dashed border-white/[0.08] px-3 py-2 text-[11px] text-slate-600">
            <span className="flex h-8 w-8 items-center justify-center rounded-full border border-dashed border-white/10">
              <Users size={13} />
            </span>
            Waiting for a player…
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between rounded-xl border border-white/10 bg-black/15 px-3 py-2 text-[10px] text-slate-500">
        <span>Starting cash {formatMoney(settings.startingCash)}</span>
        <span>{settings.houseRules.auctions ? "Auctions on" : "Auctions off"}</span>
      </div>

      {online.error ? (
        <div className="rounded-lg border border-rose-400/20 bg-rose-500/10 px-3 py-2 text-[11px] text-rose-200">{online.error}</div>
      ) : null}

      <div className="grid grid-cols-2 gap-2">
        <Button variant="ghost" size="sm" icon={<DoorOpen size={13} />} onClick={leaveRoom}>
          Leave room
        </Button>
        {online.isHost ? (
          <Button
            variant="primary"
            size="sm"
            icon={<Play size={13} />}
            disabled={room.players.length < 2 || !online.connected}
            onClick={() => startOnlineGame({ settings })}
          >
            Start game
          </Button>
        ) : (
          <div className="flex items-center justify-center rounded-lg border border-white/10 bg-white/[0.03] px-3 text-[10px] text-slate-500">
            Waiting for host
          </div>
        )}
      </div>
    </motion.div>
  );
}
