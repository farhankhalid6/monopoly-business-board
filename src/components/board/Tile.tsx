"use client";

import { motion } from "framer-motion";
import { ArrowRight, CarFront, Droplets, Lock, ShieldAlert, TrainFront, Zap } from "lucide-react";
import { GROUP_COLORS, tileSide } from "@/game/board";
import type { GameState, Player, Tile } from "@/game/types";
import { cn } from "@/lib/utils";
import { TokenGlyph } from "@/components/ui/TokenIcon";

function BuildingMarks({ level, vertical }: { level: number; vertical?: boolean }) {
  if (level <= 0) return null;
  return (
    <div
      className={cn(
        "absolute z-20 flex items-center justify-center gap-[1px]",
        vertical ? "left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex-col" : "left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2",
      )}
    >
      {level >= 5 ? (
        <motion.span
          layout
          className="block h-[5px] w-[10px] rounded-[1px] border border-rose-900/60 bg-rose-500 shadow-sm sm:h-[6px] sm:w-[12px]"
          title="Hotel"
        />
      ) : (
        Array.from({ length: level }).map((_, index) => (
          <motion.span
            key={index}
            layout
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            className="block h-[5px] w-[5px] rounded-[1px] border border-emerald-950/50 bg-emerald-400 shadow-sm sm:h-[6px] sm:w-[6px]"
            title="House"
          />
        ))
      )}
    </div>
  );
}

function CornerTile({ tile }: { tile: Tile }) {
  if (tile.index === 0) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center gap-1 text-ink-900">
        <span className="font-display text-[clamp(12px,3.2cqw,30px)] font-bold leading-none tracking-tight">GO</span>
        <span className="tile-corner-label text-center font-semibold uppercase leading-tight tracking-[0.12em]">
          Collect
          <br />
          $200
        </span>
        <ArrowRight size={18} className="mt-0.5 opacity-70" />
      </div>
    );
  }
  if (tile.index === 10) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center gap-1 text-ink-900">
        <div className="rounded-md border border-ink-900/20 bg-ink-900/5 p-1.5">
          <Lock size={20} className="opacity-80" />
        </div>
        <span className="tile-corner-label font-semibold uppercase leading-tight tracking-[0.08em]">Jail</span>
        <span className="text-[clamp(4px,0.95cqw,8px)] uppercase tracking-[0.1em] text-ink-700/70">Just visiting</span>
      </div>
    );
  }
  if (tile.index === 20) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center gap-1 text-ink-900">
        <CarFront size={22} className="opacity-80" />
        <span className="tile-corner-label text-center font-semibold uppercase leading-tight tracking-[0.08em]">
          Free
          <br />
          Parking
        </span>
      </div>
    );
  }
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-1 text-ink-900">
      <ShieldAlert size={22} className="text-rose-800/80" />
      <span className="tile-corner-label text-center font-semibold uppercase leading-tight tracking-[0.08em]">
        Go To
        <br />
        Jail
      </span>
    </div>
  );
}

export function BoardTile({
  tile,
  game,
  owner,
  tokens,
  onSelect,
}: {
  tile: Tile;
  game: GameState;
  owner: Player | undefined;
  tokens: Player[];
  onSelect: (tile: Tile) => void;
}) {
  const side = tileSide(tile.index);
  const isCorner = side === "corner";
  const level = game.houses[tile.index];
  const mortgaged = game.mortgaged[tile.index];
  const isProperty = tile.type === "property";
  const isRailroad = tile.type === "railroad";
  const isUtility = tile.type === "utility";
  const isOwnableTile = isProperty || isRailroad || isUtility;
  const color = tile.color ? GROUP_COLORS[tile.color] : "#94a3b8";
  const vertical = side === "left" || side === "right";

  const bar = isOwnableTile ? (
    <div
      className="relative flex shrink-0 items-center justify-center border-ink-900/20"
      style={{
        backgroundColor: color,
        width: vertical ? "20%" : "100%",
        height: vertical ? "100%" : "20%",
        borderRightWidth: side === "left" ? 1 : 0,
        borderLeftWidth: side === "right" ? 1 : 0,
        borderBottomWidth: side === "top" ? 1 : 0,
        borderTopWidth: side === "bottom" ? 1 : 0,
      }}
    >
      {isRailroad ? <TrainFront size={11} className="text-white/85" /> : null}
      {isUtility ? (tile.index === 12 ? <Zap size={11} className="text-white/85" /> : <Droplets size={11} className="text-white/85" />) : null}
      <BuildingMarks level={level} vertical={vertical} />
    </div>
  ) : null;

  const content = (
    <div className="relative flex min-h-0 flex-1 flex-col items-center justify-center overflow-hidden px-[2px] text-center text-ink-900">
      {tile.logo ? (
        <>
          <img src={tile.logo} alt="" className="absolute inset-0 h-full w-full object-cover opacity-[0.28] saturate-[0.9]" loading="lazy" />
          <div className="absolute inset-0 bg-gradient-to-b from-cream-50/20 via-cream-50/10 to-cream-50/30" />
        </>
      ) : null}
      <div className="relative z-10 flex flex-col items-center rounded-[4px] bg-cream-50/55 px-[2px] py-[2px] backdrop-blur-[2px]">
        {tile.logo ? (
          <img src={tile.logo} alt="" className="mb-[1px] h-[clamp(10px,2.3cqw,20px)] w-[clamp(10px,2.3cqw,20px)] rounded-[3px] object-contain drop-shadow-sm" loading="lazy" />
        ) : null}
        <span className="tile-name font-semibold uppercase leading-[1.02] tracking-[-0.01em] text-ink-950">{tile.shortName}</span>
        {tile.price ? <span className="tile-price mt-0.5 font-medium text-ink-800/85">${tile.price}</span> : null}
      </div>
      {owner ? (
        <span
          className="absolute left-[3px] top-[3px] z-20 h-[5px] w-[5px] rounded-full ring-1 ring-white/80 sm:h-[6px] sm:w-[6px]"
          style={{ backgroundColor: owner.color }}
          title={`Owned by ${owner.name}`}
        />
      ) : null}
    </div>
  );

  return (
    <motion.button
      type="button"
      onClick={() => onSelect(tile)}
      className={cn(
        "group relative h-full w-full overflow-hidden text-left transition-colors",
        isCorner ? "tile-corner" : "tile-paper",
        "hover:z-30 hover:brightness-[1.03]",
      )}
      whileTap={{ scale: 0.985 }}
    >
      {isCorner ? (
        <CornerTile tile={tile} />
      ) : isOwnableTile ? (
        <div className={cn("flex h-full w-full", vertical ? "flex-row" : "flex-col", side === "top" && "flex-col-reverse", side === "left" && "flex-row-reverse")}>
          {bar}
          {content}
        </div>
      ) : null}

      {tile.type === "tax" ? (
        <div className="absolute inset-0 flex h-full w-full flex-col items-center justify-center text-ink-900">
          <span className="tile-name font-semibold uppercase leading-tight">{tile.name}</span>
          <span className="tile-price mt-0.5 font-semibold text-ink-800/70">Pay ${tile.taxAmount}</span>
        </div>
      ) : null}

      {tile.type === "chance" || tile.type === "chest" ? (
        <div className="absolute inset-0 flex h-full w-full flex-col items-center justify-center gap-1 text-ink-900">
          {tile.type === "chance" ? (
            <span className="font-display text-[clamp(11px,2.6cqw,22px)] leading-none text-ink-800">?</span>
          ) : (
            <span className="text-[clamp(9px,2.1cqw,18px)] leading-none">✦</span>
          )}
          <span className="tile-name px-0.5 text-center font-semibold uppercase leading-tight">
            {tile.type === "chance" ? "Chance" : "Community Chest"}
          </span>
        </div>
      ) : null}

      {mortgaged ? (
        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-ink-950/55">
          <span className="rotate-[-18deg] rounded-sm border border-rose-300/50 bg-rose-950/80 px-1 py-0.5 text-[6px] font-bold uppercase tracking-[0.12em] text-rose-200">
            Mortgaged
          </span>
        </div>
      ) : null}

      {tokens.length > 0 ? (
        <div className="pointer-events-none absolute inset-x-[1px] bottom-[1px] z-30 flex flex-wrap items-end justify-center gap-[1px]">
          {tokens.map((player) => (
            <motion.span
              key={player.id}
              layoutId={`board-token-${player.id}`}
              transition={{ type: "spring", stiffness: 420, damping: 32 }}
              className={cn(
                "board-token token-shadow inline-flex items-center justify-center rounded-full ring-1 ring-white/60",
                game.players[game.currentPlayerIndex]?.id === player.id && "ring-2 ring-gold-300",
              )}
              style={{ backgroundColor: player.color }}
              title={player.name}
            >
              <TokenGlyph token={player.token} size={10} className="text-white" />
            </motion.span>
          ))}
        </div>
      ) : null}
    </motion.button>
  );
}
