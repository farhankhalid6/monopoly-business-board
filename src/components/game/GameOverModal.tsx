"use client";

import { motion } from "framer-motion";
import { Crown, Eye, RotateCcw, Trophy, DoorOpen } from "lucide-react";
import { useEffect, useState } from "react";
import { netWorth } from "@/game/selectors";
import type { GameState } from "@/game/types";
import { formatMoney, cn } from "@/lib/utils";
import { useGameStore } from "@/store/gameStore";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { TokenGlyph } from "@/components/ui/TokenIcon";

const CONFETTI = Array.from({ length: 22 }, (_, index) => ({
  id: index,
  x: (index * 37) % 100,
  delay: (index % 7) * 0.12,
  duration: 2.2 + (index % 5) * 0.35,
  rotate: (index * 47) % 360,
  color: ["#d4af37", "#f0d68a", "#4f9cf9", "#4ecb8d", "#e05d5d"][index % 5],
}));

export function GameOverModal({ game }: { game: GameState }) {
  const mode = useGameStore((state) => state.mode);
  const resetGame = useGameStore((state) => state.resetGame);
  const leaveRoom = useGameStore((state) => state.leaveRoom);
  const winner = game.players.find((player) => player.id === game.winnerId);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (game.phase !== "game-over") setDismissed(false);
  }, [game.phase]);

  const ranking = [...game.players].sort((a, b) => {
    if (a.bankrupt !== b.bankrupt) return a.bankrupt ? 1 : -1;
    return netWorth(game, b.id) - netWorth(game, a.id);
  });

  return (
    <Modal
      open={game.phase === "game-over" && !dismissed}
      hideClose
      closeOnBackdrop={false}
      size="md"
      className="overflow-visible"
    >
      <div className="relative -mx-5 -mt-4 overflow-hidden px-5 pb-2 pt-10 sm:-mx-6 sm:-mt-5 sm:px-6 sm:pt-10">
        {CONFETTI.map((piece) => (
          <motion.span
            key={piece.id}
            className="pointer-events-none absolute top-0 h-2 w-1 rounded-sm"
            style={{ left: `${piece.x}%`, backgroundColor: piece.color }}
            initial={{ y: -20, opacity: 0, rotate: piece.rotate }}
            animate={{ y: 320, opacity: [0, 1, 1, 0], rotate: piece.rotate + 260 }}
            transition={{ duration: piece.duration, delay: piece.delay, repeat: Infinity, repeatDelay: 1.2, ease: "easeIn" }}
          />
        ))}

        <div className="relative text-center">
          <motion.div
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "spring", stiffness: 220, damping: 16 }}
            className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-gold-500/40 bg-gold-500/10 shadow-[0_0_50px_-10px_rgba(212,175,55,.6)]"
          >
            <Trophy size={30} className="text-gold-300" />
          </motion.div>
          <div className="mt-3 text-[10px] font-semibold uppercase tracking-[0.28em] text-gold-400/80">Game over</div>
          <h2 className="mt-1 font-display text-3xl text-cream-50 sm:text-4xl">
            {winner ? (winner.name === "You" ? "You win!" : `${winner.name} wins!`) : "The game is over"}
          </h2>
          {winner ? (
            <div className="mt-2 flex items-center justify-center gap-2 text-sm text-slate-300">
              <span
                className="flex h-7 w-7 items-center justify-center rounded-full ring-1 ring-white/30"
                style={{ backgroundColor: winner.color }}
              >
                <TokenGlyph token={winner.token} size={13} className="text-white" />
              </span>
              <span>
                {formatMoney(netWorth(game, winner.id))} net worth · {game.turn} turns played
              </span>
            </div>
          ) : null}
        </div>

        <div className="relative mt-6 space-y-1.5">
          {ranking.map((player, index) => (
            <motion.div
              key={player.id}
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.08 * index }}
              className={cn(
                "flex items-center gap-3 rounded-xl border px-3 py-2.5",
                index === 0 && !player.bankrupt
                  ? "border-gold-500/35 bg-gold-500/[0.08]"
                  : "border-white/[0.07] bg-white/[0.025]",
                player.bankrupt && "opacity-55",
              )}
            >
              <span className="w-5 text-center font-display text-sm text-slate-500">{index + 1}</span>
              <span
                className="flex h-8 w-8 items-center justify-center rounded-full ring-1 ring-white/25"
                style={{ backgroundColor: player.color }}
              >
                <TokenGlyph token={player.token} size={14} className="text-white" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 text-sm text-cream-50">
                  {player.name}
                  {index === 0 && !player.bankrupt ? <Crown size={12} className="text-gold-300" /> : null}
                  {player.bankrupt ? (
                    <span className="rounded bg-rose-500/15 px-1.5 py-0.5 text-[8px] font-semibold uppercase tracking-[0.08em] text-rose-300">
                      Bankrupt
                    </span>
                  ) : null}
                </div>
                <div className="text-[10px] text-slate-500">
                  {formatMoney(player.cash)} cash · {game.owners.filter((owner) => owner === player.id).length} properties
                </div>
              </div>
              <div className="text-right">
                <div className="font-mono text-sm font-semibold text-gold-300">{formatMoney(netWorth(game, player.id))}</div>
                <div className="text-[8px] uppercase tracking-[0.12em] text-slate-600">Net worth</div>
              </div>
            </motion.div>
          ))}
        </div>

        <div className="mt-6 grid gap-2 sm:grid-cols-2">
          <Button
            variant="primary"
            icon={mode === "online" ? <DoorOpen size={16} /> : <RotateCcw size={16} />}
            onClick={mode === "online" ? leaveRoom : resetGame}
          >
            {mode === "online" ? "Leave room" : "Set up new game"}
          </Button>
          <Button variant="secondary" icon={<Eye size={16} />} onClick={() => setDismissed(true)}>
            View final board
          </Button>
        </div>
        <p className="mt-3 text-center text-[10px] text-slate-600">
          The final game state is saved on this device.
        </p>
      </div>
    </Modal>
  );
}
