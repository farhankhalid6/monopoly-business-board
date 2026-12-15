"use client";

import { LayoutGroup } from "framer-motion";
import { Building2, Landmark, Lock, ReceiptText, Sparkles, TrainFront, Zap } from "lucide-react";
import { useState } from "react";
import { getBoard, GROUP_COLORS, GROUP_NAMES, getTile, tileGridPosition } from "@/game/board";
import { mortgageValue, unmortgageCost } from "@/game/engine";
import type { GameState, Tile } from "@/game/types";
import { formatMoney } from "@/lib/utils";
import { useGameStore } from "@/store/gameStore";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { TokenGlyph } from "@/components/ui/TokenIcon";
import { BoardTile } from "./Tile";
import { BoardCenter } from "./Center";

function RentTable({ game, tile }: { game: GameState; tile: Tile }) {
  if (tile.type === "property" && tile.rent) {
    const rows = [
      ["Base rent", tile.rent[0]],
      ["Monopoly (no houses)", tile.rent[0] * 2],
      ["1 house", tile.rent[1]],
      ["2 houses", tile.rent[2]],
      ["3 houses", tile.rent[3]],
      ["4 houses", tile.rent[4]],
      ["Hotel", tile.rent[5]],
    ] as const;
    return (
      <div className="overflow-hidden rounded-xl border border-white/10">
        {rows.map(([label, amount], index) => (
          <div
            key={label}
            className={`flex items-center justify-between px-3 py-2 text-xs ${
              index % 2 === 0 ? "bg-white/[0.035]" : "bg-transparent"
            }`}
          >
            <span className="text-slate-400">{label}</span>
            <span className="font-mono font-medium text-cream-100">{formatMoney(amount)}</span>
          </div>
        ))}
      </div>
    );
  }
  if (tile.type === "railroad") {
    return (
      <div className="overflow-hidden rounded-xl border border-white/10">
        {[1, 2, 3, 4].map((count, index) => (
          <div
            key={count}
            className={`flex items-center justify-between px-3 py-2 text-xs ${
              index % 2 === 0 ? "bg-white/[0.035]" : "bg-transparent"
            }`}
          >
            <span className="text-slate-400">{count} railroad{count > 1 ? "s" : ""} owned</span>
            <span className="font-mono font-medium text-cream-100">{formatMoney(25 * Math.pow(2, count - 1))}</span>
          </div>
        ))}
      </div>
    );
  }
  if (tile.type === "utility") {
    return (
      <div className="overflow-hidden rounded-xl border border-white/10">
        <div className="flex items-center justify-between bg-white/[0.035] px-3 py-2 text-xs">
          <span className="text-slate-400">One utility owned</span>
          <span className="font-mono text-cream-100">4× dice</span>
        </div>
        <div className="flex items-center justify-between px-3 py-2 text-xs">
          <span className="text-slate-400">Both utilities owned</span>
          <span className="font-mono text-cream-100">10× dice</span>
        </div>
      </div>
    );
  }
  if (tile.type === "tax") {
    return (
      <div className="rounded-xl border border-white/10 bg-white/[0.035] px-3 py-2 text-xs text-slate-300">
        Pay {formatMoney(tile.taxAmount ?? 0)} to the bank.
      </div>
    );
  }
  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.035] px-3 py-2 text-xs text-slate-300">
      {tile.description ?? "No purchase or rent."}
    </div>
  );
}

function TileInspector({
  game,
  tile,
  onClose,
}: {
  game: GameState;
  tile: Tile | null;
  onClose: () => void;
}) {
  const setModal = useGameStore((state) => state.setModal);
  if (!tile) return null;
  const owner = game.players.find((player) => player.id === game.owners[tile.index]);
  const level = game.houses[tile.index];
  const mortgaged = game.mortgaged[tile.index];
  const group = tile.color ? GROUP_NAMES[tile.color] : null;

  return (
    <Modal
      open={Boolean(tile)}
      onClose={onClose}
      title={
        <span className="flex items-center gap-2">
          {tile.color ? (
            <span className="h-3 w-3 rounded-sm ring-1 ring-white/20" style={{ backgroundColor: GROUP_COLORS[tile.color] }} />
          ) : null}
          {tile.name}
        </span>
      }
      subtitle={group ? `${group} · Space ${tile.index}` : `Space ${tile.index}`}
      size="sm"
      footer={
        <>
          {owner ? (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                onClose();
                setModal("manage");
              }}
            >
              Manage businesses
            </Button>
          ) : null}
          <Button variant="ghost" size="sm" onClick={onClose}>
            Close
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.035] px-3 py-2.5">
          <div className="flex items-center gap-2 text-sm">
            {tile.logo ? <img src={tile.logo} alt="" className="h-9 w-9 rounded-xl bg-black/20 object-contain p-1 ring-1 ring-white/10" /> : tile.type === "railroad" ? (
              <TrainFront size={16} className="text-slate-300" />
            ) : tile.type === "utility" ? (
              <Zap size={16} className="text-slate-300" />
            ) : tile.type === "property" ? (
              <Building2 size={16} className="text-slate-300" />
            ) : (
              <Landmark size={16} className="text-slate-300" />
            )}
            <span className="text-slate-300">
              {owner ? (
                <span className="flex items-center gap-1.5">
                  <TokenGlyph token={owner.token} size={13} color={owner.color} className="h-5 w-5" />
                  <span style={{ color: owner.color }}>{owner.name}</span>
                </span>
              ) : tile.price ? (
                "Unowned"
              ) : (
                "Board tile"
              )}
            </span>
          </div>
          {tile.price ? (
            <div className="text-right">
              <div className="text-[9px] uppercase tracking-[0.16em] text-slate-500">Price</div>
              <div className="font-mono text-sm font-semibold text-cream-50">{formatMoney(tile.price)}</div>
            </div>
          ) : null}
        </div>

        {mortgaged ? (
          <div className="flex items-center gap-2 rounded-xl border border-rose-400/20 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
            <Lock size={14} />
            Mortgaged — no rent is collected.
          </div>
        ) : null}

        {level > 0 ? (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-400/20 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
            <Sparkles size={14} />
            {level >= 5 ? "Hotel" : `${level} house${level > 1 ? "s" : ""}`} on this Business.
          </div>
        ) : null}

        <RentTable game={game} tile={tile} />

        {tile.price ? (
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-xl border border-white/10 bg-black/15 px-3 py-2">
              <div className="text-[9px] uppercase tracking-[0.14em] text-slate-500">Mortgage value</div>
              <div className="mt-0.5 font-mono text-cream-100">{formatMoney(mortgageValue(tile.index))}</div>
            </div>
            <div className="rounded-xl border border-white/10 bg-black/15 px-3 py-2">
              <div className="text-[9px] uppercase tracking-[0.14em] text-slate-500">Lift mortgage</div>
              <div className="mt-0.5 font-mono text-cream-100">{formatMoney(unmortgageCost(tile.index))}</div>
            </div>
            {tile.houseCost ? (
              <div className="rounded-xl border border-white/10 bg-black/15 px-3 py-2">
                <div className="text-[9px] uppercase tracking-[0.14em] text-slate-500">House / hotel</div>
                <div className="mt-0.5 font-mono text-cream-100">{formatMoney(tile.houseCost)} each</div>
              </div>
            ) : null}
            <div className="rounded-xl border border-white/10 bg-black/15 px-3 py-2">
              <div className="text-[9px] uppercase tracking-[0.14em] text-slate-500">Group</div>
              <div className="mt-0.5 text-cream-100">{group ?? (tile.type === "utility" ? "Utility" : tile.type === "railroad" ? "Railroad" : "—")}</div>
            </div>
          </div>
        ) : null}

        <div className="flex items-start gap-2 rounded-xl border border-white/[0.07] bg-white/[0.025] px-3 py-2.5 text-[11px] leading-relaxed text-slate-400">
          <ReceiptText size={14} className="mt-0.5 shrink-0" />
          <span>{tile.description ?? "Land on this tile to resolve its effect."}</span>
        </div>
      </div>
    </Modal>
  );
}

export function GameBoard({ game }: { game: GameState }) {
  const [selected, setSelected] = useState<Tile | null>(null);
  const mode = useGameStore((state) => state.mode);
  const viewerId = useGameStore((state) => state.viewerId);
  const busy = useGameStore((state) => state.busy);
  const displayPositions = useGameStore((state) => state.displayPositions);
  const dispatch = useGameStore((state) => state.dispatch);

  const current = game.players[game.currentPlayerIndex];
  const controllable =
    mode === "local" ? true : mode === "ai" ? !current.isAI : Boolean(viewerId) && current.id === viewerId;
  const canRoll = controllable && game.phase === "awaiting-roll" && !busy && !game.pendingDebt;

  const playerAt = (index: number) =>
    game.players.filter((player) => {
      if (player.bankrupt) return false;
      const position = displayPositions[player.id] ?? player.position;
      return position === index;
    });

  return (
    <>
      <div className="mx-auto w-full max-w-[min(100%,calc(100svh-7.5rem))] xl:max-w-[min(100%,calc(100svh-5.5rem))] 2xl:max-w-[1280px]">
        <div className="board-shell rounded-2xl p-1.5 sm:p-3">
          <LayoutGroup id="monopoly-board">
            <div className="board-grid board-paper aspect-square gap-[1px] overflow-hidden rounded-lg bg-ink-950/50">
              {getBoard(game.settings.boardId).map((tile) => {
                const position = tileGridPosition(tile.index);
                const owner = game.players.find((player) => player.id === game.owners[tile.index]);
                return (
                  <div
                    key={tile.index}
                    className="relative min-h-0 min-w-0"
                    style={{ gridRow: position.row, gridColumn: position.col }}
                  >
                    <BoardTile
                      tile={tile}
                      game={game}
                      owner={owner}
                      tokens={playerAt(tile.index)}
                      onSelect={setSelected}
                    />
                  </div>
                );
              })}
              <BoardCenter game={game} canRoll={canRoll} onRoll={() => dispatch({ type: "ROLL_DICE" })} />
            </div>
          </LayoutGroup>
        </div>
      </div>
      <TileInspector game={game} tile={selected} onClose={() => setSelected(null)} />
    </>
  );
}
