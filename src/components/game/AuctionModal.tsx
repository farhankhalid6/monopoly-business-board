"use client";

import { motion } from "framer-motion";
import { Bot, Gavel, HandCoins, Minus, Plus, Timer, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { GROUP_COLORS, GROUP_NAMES, getTile } from "@/game/board";
import { auctionMinimumBid } from "@/game/engine";
import type { GameState } from "@/game/types";
import { formatMoney, cn } from "@/lib/utils";
import { useGameStore } from "@/store/gameStore";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { TokenGlyph } from "@/components/ui/TokenIcon";

export function AuctionModal({ game }: { game: GameState }) {
  const dispatch = useGameStore((state) => state.dispatch);
  const mode = useGameStore((state) => state.mode);
  const viewerId = useGameStore((state) => state.viewerId);
  const busy = useGameStore((state) => state.busy);
  const online = useGameStore((state) => state.online);
  const [bid, setBid] = useState(0);

  const auction = game.auction;
  const tile = auction ? getTile(auction.tileIndex) : null;
  const bidder = auction ? game.players.find((player) => player.id === auction.currentBidderId) : null;
  const highBidder = auction?.highBidderId ? game.players.find((player) => player.id === auction.highBidderId) : null;
  const minBid = auction ? auctionMinimumBid(game) : 0;
  const maxBid = bidder?.cash ?? 0;

  useEffect(() => {
    if (auction) setBid(Math.min(minBid, Math.max(0, maxBid)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auction?.tileIndex, auction?.currentBidderId, auction?.highBid]);

  if (!auction || !tile || !bidder) return null;

  const isOnline = mode === "online";
  const canBid =
    !busy &&
    (mode === "local" ? true : mode === "ai" ? !bidder.isAI : bidder.id === viewerId) &&
    (!isOnline || online.connected);

  const quickBids = [minBid, minBid + 10, minBid + 50, minBid + 100]
    .filter((amount, index, list) => amount <= maxBid && list.indexOf(amount) === index)
    .slice(0, 4);

  return (
    <Modal
      open
      title={
        <span className="flex items-center gap-2">
          <Gavel size={18} className="text-gold-400" />
          Auction
        </span>
      }
      subtitle={`${tile.name} · ${auction.activePlayerIds.length} bidder${auction.activePlayerIds.length === 1 ? "" : "s"} left`}
      size="md"
      hideClose
      closeOnBackdrop={false}
    >
      <div className="space-y-4">
        <div className="overflow-hidden rounded-xl border border-white/10 bg-white/[0.03]">
          <div className="h-2.5" style={{ backgroundColor: tile.color ? GROUP_COLORS[tile.color] : "#64748b" }} />
          <div className="flex items-center justify-between gap-3 p-3">
            <div>
              <div className="text-[9px] uppercase tracking-[0.16em] text-slate-500">
                {tile.color ? GROUP_NAMES[tile.color] : "Board tile"} · List price {formatMoney(tile.price ?? 0)}
              </div>
              <div className="font-display text-xl text-cream-50">{tile.name}</div>
            </div>
            <div className="text-right">
              <div className="text-[9px] uppercase tracking-[0.14em] text-slate-500">High bid</div>
              <motion.div key={auction.highBid} initial={{ scale: 1.15, color: "#f0d68a" }} animate={{ scale: 1, color: "#f8f1df" }} className="font-mono text-2xl font-semibold">
                {auction.highBid ? formatMoney(auction.highBid) : "—"}
              </motion.div>
              <div className="text-[9px] text-slate-500">
                {highBidder ? highBidder.name : "No bids yet"}
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between rounded-xl border border-gold-500/20 bg-gold-500/[0.06] px-3 py-2.5">
          <div className="flex items-center gap-2">
            <span
              className="flex h-8 w-8 items-center justify-center rounded-full ring-1 ring-white/25"
              style={{ backgroundColor: bidder.color }}
            >
              <TokenGlyph token={bidder.token} size={15} className="text-white" />
            </span>
            <div>
              <div className="text-[9px] uppercase tracking-[0.14em] text-slate-500">Current bidder</div>
              <div className="flex items-center gap-1 text-sm font-semibold text-cream-50">
                {bidder.name}
                {bidder.isAI ? <Bot size={12} className="text-sky-300" /> : null}
              </div>
            </div>
          </div>
          <div className="text-right">
            <div className="text-[9px] uppercase tracking-[0.14em] text-slate-500">Cash</div>
            <div className="font-mono text-sm text-gold-300">{formatMoney(bidder.cash)}</div>
          </div>
        </div>

        {canBid ? (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.12em] text-slate-500">
              <span>Your bid</span>
              <span>Minimum {formatMoney(minBid)}</span>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="icon"
                onClick={() => setBid((value) => Math.max(minBid, value - 10))}
                disabled={bid <= minBid}
                aria-label="Decrease bid"
              >
                <Minus size={15} />
              </Button>
              <input
                type="number"
                min={minBid}
                max={maxBid}
                step={10}
                value={bid}
                onChange={(event) => setBid(Math.max(0, Math.min(maxBid, Number(event.target.value) || 0)))}
                className="h-10 flex-1 rounded-xl border border-white/10 bg-black/25 px-3 text-center font-mono text-base text-cream-50 outline-none focus:border-gold-500/40"
              />
              <Button
                variant="secondary"
                size="icon"
                onClick={() => setBid((value) => Math.min(maxBid, value + 10))}
                disabled={bid >= maxBid}
                aria-label="Increase bid"
              >
                <Plus size={15} />
              </Button>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {quickBids.map((amount) => (
                <button
                  key={amount}
                  type="button"
                  onClick={() => setBid(amount)}
                  className={cn(
                    "rounded-lg border px-1 py-1.5 font-mono text-[10px] transition",
                    bid === amount
                      ? "border-gold-500/50 bg-gold-500/10 text-gold-200"
                      : "border-white/10 bg-white/[0.03] text-slate-400 hover:border-white/20",
                  )}
                >
                  {formatMoney(amount)}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Button
                variant="primary"
                icon={<Gavel size={15} />}
                disabled={!canBid || bid < minBid || bid > maxBid}
                onClick={() => dispatch({ type: "PLACE_BID", amount: bid })}
              >
                Bid {formatMoney(bid)}
              </Button>
              <Button
                variant="secondary"
                icon={<Timer size={15} />}
                disabled={!canBid || auction.highBidderId === bidder.id}
                title={auction.highBidderId === bidder.id ? "You are already the highest bidder." : undefined}
                onClick={() => dispatch({ type: "PASS_BID" })}
              >
                Pass
              </Button>
            </div>
            {auction.highBidderId === bidder.id ? (
              <p className="text-center text-[10px] text-slate-500">You hold the high bid — raise it or wait to be outbid.</p>
            ) : null}
          </div>
        ) : (
          <div className="flex items-center justify-center gap-2 rounded-xl border border-white/[0.07] bg-white/[0.03] py-4 text-xs text-slate-400">
            <span className="h-3.5 w-3.5 animate-spin rounded-full border border-gold-400/70 border-t-transparent" />
            {bidder.isAI ? `${bidder.name} is deciding…` : `Waiting for ${bidder.name} to bid…`}
          </div>
        )}

        <div className="space-y-1">
          <div className="flex items-center justify-between text-[9px] uppercase tracking-[0.12em] text-slate-500">
            <span className="inline-flex items-center gap-1">
              <HandCoins size={10} /> Bid history
            </span>
            <span className="inline-flex items-center gap-1">
              <Users size={10} /> {auction.activePlayerIds.length} active
            </span>
          </div>
          <div className="max-h-28 space-y-0.5 overflow-y-auto">
            {auction.history.length === 0 ? <p className="py-2 text-center text-[10px] text-slate-600">No bids yet.</p> : null}
            {auction.history.slice(-8).map((entry, index) => {
              const player = game.players.find((item) => item.id === entry.playerId);
              return (
                <div key={index} className="flex items-center justify-between rounded-md bg-white/[0.025] px-2 py-1 text-[10px]">
                  <span className="text-slate-400">{player?.name}</span>
                  <span className={entry.amount === null ? "text-slate-600" : "font-mono text-cream-200"}>
                    {entry.amount === null ? "Passed" : formatMoney(entry.amount)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </Modal>
  );
}
