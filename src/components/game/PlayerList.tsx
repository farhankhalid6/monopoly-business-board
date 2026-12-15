"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Crown, DoorOpen, HandCoins, Lock, ScrollText, WifiOff } from "lucide-react";
import { useState } from "react";
import { getTile, GROUP_COLORS, GROUP_NAMES } from "@/game/board";
import { mortgageValue } from "@/game/engine";
import { netWorth } from "@/game/selectors";
import type { GameState, Player } from "@/game/types";
import { formatMoney, cn } from "@/lib/utils";
import { useGameStore } from "@/store/gameStore";
import { Modal } from "@/components/ui/Modal";
import { TokenGlyph } from "@/components/ui/TokenIcon";

function BusinessChips({ game, player }: { game: GameState; player: Player }) {
  const owned = game.owners
    .map((owner, index) => (owner === player.id ? index : -1))
    .filter((index) => index >= 0);
  if (owned.length === 0) {
    return <span className="text-[10px] text-slate-500">No businesses yet</span>;
  }
  return (
    <div className="flex flex-wrap gap-1.5">
      {owned.slice(0, 10).map((index) => {
        const tile = getTile(index, game.settings.boardId);
        const color = tile.color ? GROUP_COLORS[tile.color] : "#94a3b8";
        const houses = game.houses[index];
        return (
          <span
            key={index}
            className={cn(
              "relative inline-flex h-7 w-7 items-center justify-center overflow-hidden rounded-md ring-1 ring-white/15",
              game.mortgaged[index] && "opacity-35 grayscale",
            )}
            style={{ backgroundColor: `${color}33` }}
            title={`${tile.name}${houses ? ` · ${houses >= 5 ? "Hotel" : `${houses} upgrade${houses > 1 ? "s" : ""}`}` : ""}${game.mortgaged[index] ? " · Mortgaged" : ""}`}
          >
            <span className="absolute inset-x-0 top-0 h-1" style={{ backgroundColor: color }} />
            {tile.logo ? (
              <img src={tile.logo} alt="" className="mt-0.5 h-4 w-4 rounded-sm object-contain" />
            ) : (
              <span className="mt-0.5 text-[7px] font-bold text-cream-100">{tile.shortName.slice(0, 2)}</span>
            )}
            {houses > 0 ? (
              <span className="absolute -right-0.5 -bottom-0.5 rounded-full bg-ink-950 px-[3px] text-[6px] font-bold leading-[9px] text-gold-200 ring-1 ring-gold-500/40">
                {houses >= 5 ? "H" : houses}
              </span>
            ) : null}
          </span>
        );
      })}
      {owned.length > 10 ? <span className="self-center text-[9px] text-slate-500">+{owned.length - 10}</span> : null}
    </div>
  );
}

function PlayerDetail({
  game,
  player,
  onClose,
}: {
  game: GameState;
  player: Player | null;
  onClose: () => void;
}) {
  if (!player) return null;
  const owned = game.owners
    .map((owner, index) => (owner === player.id ? getTile(index, game.settings.boardId) : null))
    .filter((tile): tile is NonNullable<typeof tile> => Boolean(tile));
  return (
    <Modal
      open={Boolean(player)}
      onClose={onClose}
      title={
        <span className="flex items-center gap-2">
          <TokenGlyph token={player.token} color={player.color} size={14} className="h-7 w-7" />
          {player.name}
        </span>
      }
      subtitle={`${owned.length} businesses · Net worth ${formatMoney(netWorth(game, player.id))}`}
      size="md"
    >
      <div className="space-y-4">
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl border border-white/10 bg-white/[0.035] px-2 py-2.5">
            <div className="text-[9px] uppercase tracking-[0.14em] text-slate-500">Cash</div>
            <div className="font-mono text-sm text-gold-300">{formatMoney(player.cash)}</div>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/[0.035] px-2 py-2.5">
            <div className="text-[9px] uppercase tracking-[0.14em] text-slate-500">Jail cards</div>
            <div className="text-sm text-cream-100">{player.getOutOfJailCards.length}</div>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/[0.035] px-2 py-2.5">
            <div className="text-[9px] uppercase tracking-[0.14em] text-slate-500">Position</div>
            <div className="truncate text-xs text-cream-100">{getTile(player.position, game.settings.boardId).shortName}</div>
          </div>
        </div>
        <div className="space-y-1.5">
          {owned.length === 0 ? <p className="text-sm text-slate-400">This player owns no businesses yet.</p> : null}
          {owned.map((tile) => (
            <div
              key={tile.index}
              className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.07] bg-white/[0.025] px-2.5 py-2"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span
                  className={cn("h-9 w-1.5 shrink-0 rounded-sm", game.mortgaged[tile.index] && "opacity-30")}
                  style={{ backgroundColor: tile.color ? GROUP_COLORS[tile.color] : "#64748b" }}
                />
                {tile.logo ? (
                  <img src={tile.logo} alt="" className="h-8 w-8 shrink-0 rounded-lg bg-black/20 object-contain p-0.5 ring-1 ring-white/10" />
                ) : null}
                <div className="min-w-0">
                  <div className="truncate text-xs font-medium text-slate-200">{tile.name}</div>
                  <div className="text-[10px] text-slate-500">{tile.category ?? (tile.color ? GROUP_NAMES[tile.color] : "Business")}</div>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {game.houses[tile.index] > 0 ? (
                  <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-300">
                    {game.houses[tile.index] >= 5 ? "Hotel" : `${game.houses[tile.index]} lvl`}
                  </span>
                ) : null}
                {game.mortgaged[tile.index] ? (
                  <span className="rounded bg-rose-500/15 px-1.5 py-0.5 text-[9px] font-semibold text-rose-300">
                    Mortgaged
                  </span>
                ) : null}
                <span className="font-mono text-[10px] text-slate-400">{formatMoney(tile.price ?? 0)}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </Modal>
  );
}

export function PlayerList({ game }: { game: GameState }) {
  const [selected, setSelected] = useState<Player | null>(null);
  const onlineRoom = useGameStore((state) => state.online.room);
  const mode = useGameStore((state) => state.mode);

  return (
    <>
      <div className="panel rounded-2xl p-3">
        <div className="mb-2 flex items-center justify-between px-1">
          <div className="flex items-center gap-2">
            <HandCoins size={14} className="text-gold-400" />
            <h2 className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-400">Players</h2>
          </div>
          <span className="text-[9px] uppercase tracking-[0.14em] text-slate-500">Turn {game.turn}</span>
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1 min-[1180px]:flex-col min-[1180px]:overflow-visible min-[1180px]:pb-0">
          <AnimatePresence initial={false}>
            {game.players.map((player) => {
              const isCurrent = game.players[game.currentPlayerIndex]?.id === player.id && !player.bankrupt;
              const roomPlayer = onlineRoom?.players.find((entry) => entry.id === player.id);
              const disconnected = mode === "online" && roomPlayer && !roomPlayer.connected;
              return (
                <motion.button
                  key={player.id}
                  layout
                  type="button"
                  onClick={() => setSelected(player)}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: player.bankrupt ? 0.55 : 1, y: 0 }}
                  exit={{ opacity: 0, height: 0 }}
                  className={cn(
                    "relative min-w-[190px] shrink-0 rounded-xl border px-3 py-2.5 text-left transition-colors min-[1180px]:min-w-0",
                    isCurrent
                      ? "border-gold-500/45 bg-gold-500/[0.07] shadow-[0_0_24px_-12px_rgba(212,175,55,.7)]"
                      : "border-white/[0.07] bg-white/[0.025] hover:border-white/15 hover:bg-white/[0.045]",
                    player.bankrupt && "grayscale",
                  )}
                >
                  {isCurrent ? (
                    <motion.span
                      layoutId="current-player-marker"
                      className="absolute inset-y-2 left-0 w-[2px] rounded-full bg-gold-400"
                    />
                  ) : null}
                  <div className="flex items-start gap-2">
                    <span
                      className={cn(
                        "relative mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ring-1 ring-white/25",
                        isCurrent && "ring-2 ring-gold-300/80",
                      )}
                      style={{ backgroundColor: player.color }}
                    >
                      <TokenGlyph token={player.token} size={15} className="text-white" />
                      {isCurrent ? (
                        <motion.span
                          className="absolute -inset-1 rounded-full border border-gold-300/40"
                          animate={{ scale: [1, 1.15, 1], opacity: [0.7, 0.15, 0.7] }}
                          transition={{ duration: 2.2, repeat: Infinity }}
                        />
                      ) : null}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-xs font-semibold text-cream-50">{player.name}</span>
                        {player.isAI ? (
                          <span className="inline-flex items-center gap-0.5 rounded bg-sky-400/10 px-1 py-0.5 text-[8px] font-semibold uppercase tracking-[0.08em] text-sky-300">
                            Bot
                          </span>
                        ) : null}
                        {isCurrent ? (
                          <span className="inline-flex items-center gap-0.5 rounded bg-gold-500/15 px-1 py-0.5 text-[8px] font-bold uppercase tracking-[0.08em] text-gold-300">
                            <Crown size={8} />
                            Turn
                          </span>
                        ) : null}
                        {disconnected ? <WifiOff size={10} className="text-rose-400" /> : null}
                      </div>
                      <div className="mt-0.5 flex items-baseline gap-2">
                        <motion.span
                          key={player.cash}
                          initial={{ opacity: 0.4, y: 3 }}
                          animate={{ opacity: 1, y: 0 }}
                          className="font-mono text-sm font-semibold text-gold-300"
                        >
                          {formatMoney(player.cash)}
                        </motion.span>
                        <span className="text-[9px] text-slate-500">W {formatMoney(netWorth(game, player.id))}</span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-2 flex items-center gap-1.5">
                    <BusinessChips game={game} player={player} />
                  </div>

                  <div className="mt-2 flex items-center gap-2 text-[9px] uppercase tracking-[0.1em]">
                    {player.inJail ? (
                      <span className="inline-flex items-center gap-1 text-rose-300">
                        <Lock size={9} />
                        Jail {player.jailTurns}/3
                      </span>
                    ) : null}
                    {player.getOutOfJailCards.length > 0 ? (
                      <span className="inline-flex items-center gap-1 text-emerald-300">
                        <ScrollText size={9} />
                        {player.getOutOfJailCards.length} card
                      </span>
                    ) : null}
                    {player.bankrupt ? (
                      <span className="inline-flex items-center gap-1 text-slate-500">
                        <DoorOpen size={9} />
                        Bankrupt
                      </span>
                    ) : null}
                  </div>
                </motion.button>
              );
            })}
          </AnimatePresence>
        </div>

        <div className="mt-2 hidden items-center justify-between rounded-lg border border-white/[0.06] bg-black/15 px-2.5 py-1.5 text-[9px] uppercase tracking-[0.12em] text-slate-500 min-[1180px]:flex">
          <span>Bank houses {game.housesRemaining}</span>
          <span>Hotels {game.hotelsRemaining}</span>
        </div>
      </div>
      <PlayerDetail game={game} player={selected} onClose={() => setSelected(null)} />
    </>
  );
}
