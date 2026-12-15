"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Coins, Sparkles, X } from "lucide-react";
import { useState } from "react";
import { phaseLabel } from "@/game/engine";
import { CHANCE_CARDS, COMMUNITY_CHEST_CARDS } from "@/game/cards";
import type { CardDefinition, GameState } from "@/game/types";
import { formatMoney } from "@/lib/utils";
import { useGameStore } from "@/store/gameStore";
import { TokenGlyph } from "@/components/ui/TokenIcon";
import { Dice } from "@/components/game/Dice";

function DeckModal({
  deck,
  onClose,
}: {
  deck: "chance" | "community" | null;
  onClose: () => void;
}) {
  const cards: CardDefinition[] = deck === "chance" ? CHANCE_CARDS : deck === "community" ? COMMUNITY_CHEST_CARDS : [];
  const title = deck === "chance" ? "Chance Cards" : "Community Chest";
  return (
    <AnimatePresence>
      {deck ? (
        <motion.div className="fixed inset-0 z-[80] flex items-center justify-center p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <button type="button" className="absolute inset-0 bg-black/60 backdrop-blur-sm" aria-label="Close" onClick={onClose} />
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.97 }}
            className="relative z-10 max-h-[80vh] w-full max-w-2xl overflow-hidden rounded-3xl border border-gold-500/25 bg-[#121b2a]/95 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-gold-300">Card deck</div>
                <h3 className="mt-1 font-display text-2xl font-bold text-cream-50">{title}</h3>
              </div>
              <button type="button" onClick={onClose} className="rounded-lg p-2 text-slate-400 hover:bg-white/[0.06] hover:text-cream-100">
                <X size={18} />
              </button>
            </div>
            <div className="grid max-h-[calc(80vh-88px)] gap-2 overflow-y-auto p-4 sm:grid-cols-2">
              {cards.map((card) => (
                <div key={card.id} className={`rounded-2xl border px-4 py-3 ${deck === "chance" ? "border-amber-400/20 bg-amber-500/[0.06]" : "border-sky-400/20 bg-sky-500/[0.06]"}`}>
                  <div className="text-[9px] font-semibold uppercase tracking-[0.16em] text-slate-400">{card.id}</div>
                  <div className="mt-1 text-sm font-semibold text-cream-50">{card.title}</div>
                  <div className="mt-1 text-[12px] leading-relaxed text-slate-300">{card.description}</div>
                </div>
              ))}
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

function DeckStack({
  label,
  count,
  tone,
  rotate,
  onClick,
}: {
  label: string;
  count: number;
  tone: "chance" | "community";
  rotate: string;
  onClick: () => void;
}) {
  return (
    <button type="button" onClick={onClick} className={`group hidden flex-col items-center gap-2 sm:flex ${rotate}`} aria-label={`Show ${label}`}>
      <div className="relative h-[clamp(58px,11cqw,94px)] w-[clamp(42px,8cqw,68px)] transition-transform duration-200 group-hover:-translate-y-1 group-hover:scale-[1.03]">
        <div className="absolute inset-0 translate-x-1 translate-y-1 rounded-md border border-gold-500/20 bg-ink-800" />
        <div className="absolute inset-0 translate-x-0.5 translate-y-0.5 rounded-md border border-gold-500/25 bg-ink-850" />
        <div
          className={`absolute inset-0 flex flex-col items-center justify-center rounded-md border shadow-lg ${
            tone === "chance"
              ? "border-gold-500/45 bg-gradient-to-b from-[#1b2a46] to-[#0c1728]"
              : "border-gold-500/45 bg-gradient-to-b from-[#3c2f15] to-[#191307]"
          }`}
        >
          <span className="font-display text-[clamp(14px,3cqw,26px)] text-gold-300">{tone === "chance" ? "?" : "✦"}</span>
          <span className="mt-0.5 max-w-[58px] text-center text-[7px] font-semibold uppercase leading-tight tracking-[0.14em] text-gold-200/80">
            {label}
          </span>
        </div>
      </div>
      <span className="text-[9px] uppercase tracking-[0.18em] text-slate-500 group-hover:text-gold-300">{count} left · view</span>
    </button>
  );
}

export function BoardCenter({
  game,
  canRoll,
  onRoll,
}: {
  game: GameState;
  canRoll: boolean;
  onRoll: () => void;
}) {
  const player = game.players[game.currentPlayerIndex];
  const potEnabled = game.settings.houseRules.freeParkingPot;
  const rolling = useGameStore((state) => state.rolling);
  const [deckOpen, setDeckOpen] = useState<"chance" | "community" | null>(null);

  return (
    <div className="center-felt relative col-start-2 col-end-11 row-start-2 row-end-11 flex flex-col items-center justify-center overflow-hidden rounded-[6px] px-3 py-4 sm:px-8">
      <div className="pointer-events-none absolute inset-0 opacity-40 [background:radial-gradient(circle_at_50%_45%,rgba(212,175,55,.14),transparent_55%)]" />
      <div className="pointer-events-none absolute left-1/2 top-1/2 h-[78%] w-[78%] -translate-x-1/2 -translate-y-1/2 rounded-full border border-gold-500/10" />
      <div className="pointer-events-none absolute left-1/2 top-1/2 h-[62%] w-[62%] -translate-x-1/2 -translate-y-1/2 rounded-full border border-gold-500/[0.07]" />

      <DeckStack label="Chance" count={game.chance.drawPile.length} tone="chance" rotate="absolute left-[6%] top-1/2 -translate-y-1/2 -rotate-[9deg]" onClick={() => setDeckOpen("chance")} />
      <DeckStack
        label="Community Chest"
        count={game.community.drawPile.length}
        tone="community"
        rotate="absolute right-[6%] top-1/2 -translate-y-1/2 rotate-[9deg]"
        onClick={() => setDeckOpen("community")}
      />

      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="relative z-10 flex flex-col items-center text-center"
      >
        <div className="flex items-center gap-2 text-[8px] font-semibold uppercase tracking-[0.32em] text-gold-400/80 sm:text-[9px]">
          <Sparkles size={10} />
          <span>Buy Businesses · Build Wealth</span>
          <Sparkles size={10} />
        </div>
        <h1 className="mt-1.5 font-display text-[clamp(24px,6.5cqw,76px)] font-bold leading-none tracking-[0.08em] text-cream-50 drop-shadow-[0_2px_0_rgba(0,0,0,.35)]">
          MONOPOLY
        </h1>
        <div className="gold-rule mt-2 h-px w-40 sm:w-64" />
        <p className="mt-2 text-[9px] uppercase tracking-[0.22em] text-slate-400 sm:text-[10px]">
          Buy · Trade · Upgrade · Bankrupt
        </p>

        <motion.div
          layout
          className="mt-4 flex items-center gap-2.5 rounded-full border border-white/10 bg-white/[0.06] py-1.5 pl-1.5 pr-4 shadow-lg backdrop-blur-sm sm:mt-5"
        >
          <span
            className="flex h-8 w-8 items-center justify-center rounded-full ring-1 ring-white/30"
            style={{ backgroundColor: player.color }}
          >
            <TokenGlyph token={player.token} size={15} className="text-white" />
          </span>
          <div className="text-left">
            <div className="text-[9px] uppercase tracking-[0.18em] text-slate-400">Current turn</div>
            <div className="text-xs font-semibold text-cream-50">
              {player.name}
              <span className="ml-2 font-mono text-[11px] text-gold-300">{formatMoney(player.cash)}</span>
            </div>
          </div>
          {player.inJail ? (
            <span className="ml-1 rounded-full bg-rose-500/15 px-2 py-0.5 text-[8px] font-bold uppercase tracking-[0.14em] text-rose-300">
              Jail
            </span>
          ) : null}
        </motion.div>

        <div className="mt-4 sm:mt-5">
          <Dice value={game.dice} rolling={rolling} onRoll={canRoll ? onRoll : undefined} disabled={!canRoll} />
        </div>

        <div className="mt-2 flex flex-wrap items-center justify-center gap-2 text-[9px] uppercase tracking-[0.16em] text-slate-400">
          <span className="rounded-full border border-white/10 bg-black/20 px-2.5 py-1">{phaseLabel(game.phase)}</span>
          {game.doublesCount > 0 ? (
            <span className="rounded-full border border-gold-500/25 bg-gold-500/10 px-2.5 py-1 text-gold-300">
              {game.doublesCount} double{game.doublesCount > 1 ? "s" : ""}
            </span>
          ) : null}
          {potEnabled ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-2.5 py-1 text-emerald-300">
              <Coins size={10} />
              Pot {formatMoney(game.freeParkingPot)}
            </span>
          ) : null}
        </div>
      </motion.div>

      <div className="relative z-10 mt-3 hidden items-center gap-4 text-[9px] uppercase tracking-[0.16em] text-slate-500 sm:flex">
        <span>Houses {game.housesRemaining}</span>
        <span className="h-2.5 w-px bg-white/10" />
        <span>Hotels {game.hotelsRemaining}</span>
        <span className="h-2.5 w-px bg-white/10" />
        <span>Turn {game.turn}</span>
      </div>

      <DeckModal deck={deckOpen} onClose={() => setDeckOpen(null)} />
    </div>
  );
}
