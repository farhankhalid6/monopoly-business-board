"use client";

import { motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowRight,
  Banknote,
  Bot,
  Building2,
  Check,
  CircleDollarSign,
  Dices,
  Gavel,
  HandCoins,
  Hourglass,
  Lock,
  ScrollText,
  ShieldAlert,
  Sparkles,
  Undo2,
  Users,
  WifiOff,
  X,
} from "lucide-react";
import { useState } from "react";
import { GROUP_COLORS, GROUP_NAMES, getTile } from "@/game/board";
import { GO_SALARY, JAIL_FINE, formatMoney } from "@/game/engine";
import { netWorth, rentLabel } from "@/game/selectors";
import type { GameState, Player } from "@/game/types";
import { useGameStore } from "@/store/gameStore";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { TokenGlyph } from "@/components/ui/TokenIcon";

function PlayerHeader({ game, player }: { game: GameState; player: Player }) {
  return (
    <div className="flex items-center gap-2.5">
      <span
        className="flex h-9 w-9 items-center justify-center rounded-full ring-1 ring-white/25"
        style={{ backgroundColor: player.color }}
      >
        <TokenGlyph token={player.token} size={17} className="text-white" />
      </span>
      <div className="min-w-0">
        <div className="flex items-center gap-1.5">
          <span className="truncate text-sm font-semibold text-cream-50">{player.name}</span>
          {player.isAI ? (
            <span className="inline-flex items-center gap-0.5 rounded bg-sky-400/10 px-1 py-0.5 text-[8px] font-semibold uppercase tracking-[0.08em] text-sky-300">
              <Bot size={8} /> {player.difficulty ?? "AI"}
            </span>
          ) : null}
        </div>
        <div className="flex items-center gap-2 text-[10px] text-slate-400">
          <span className="font-mono text-gold-300">{formatMoney(player.cash)}</span>
          <span className="text-slate-600">Â·</span>
          <span>Worth {formatMoney(netWorth(game, player.id))}</span>
        </div>
      </div>
    </div>
  );
}

function TurnWaiting({
  game,
  label,
  detail,
  spinning,
}: {
  game: GameState;
  label: string;
  detail?: string;
  spinning?: boolean;
}) {
  const actor = game.players[game.currentPlayerIndex];
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2.5 rounded-xl border border-white/[0.07] bg-white/[0.03] px-3 py-3">
        <span
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full ring-1 ring-white/25"
          style={{ backgroundColor: actor.color }}
        >
          <TokenGlyph token={actor.token} size={17} className="text-white" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-sm font-semibold text-cream-50">
            {actor.name}
            {actor.isAI ? <Bot size={12} className="text-sky-300" /> : null}
          </div>
          <div className="text-[10px] text-slate-400">{label}</div>
        </div>
        {spinning ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-gold-400/70 border-t-transparent" /> : <Hourglass size={16} className="text-gold-400/70" />}
      </div>
      {detail ? <p className="px-1 text-[11px] leading-relaxed text-slate-500">{detail}</p> : null}
    </div>
  );
}

export function ActionPanel({ game }: { game: GameState }) {
  
  const mode = useGameStore((state) => state.mode);
  const viewerId = useGameStore((state) => state.viewerId);
  const busy = useGameStore((state) => state.busy);
  const dispatch = useGameStore((state) => state.dispatch);
  const setModal = useGameStore((state) => state.setModal);
  const online = useGameStore((state) => state.online);
  const resetGame = useGameStore((state) => state.resetGame);
  const leaveRoom = useGameStore((state) => state.leaveRoom);
  const [confirmBankrupt, setConfirmBankrupt] = useState(false);

  const player = game.players[game.currentPlayerIndex];
  const isOnline = mode === "online";
  const isMyTurn =
    mode === "local" ? true : mode === "ai" ? !player.isAI : Boolean(viewerId) && player.id === viewerId;
  const connected = !isOnline || online.connected;
  const canAct = isMyTurn && connected && !busy;
  const tile = game.pendingBuy !== null ? getTile(game.pendingBuy, game.settings.boardId) : null;
  const pending = game.pendingTrade;

  const phaseWaitLabel = () => {
    if (busy) return "Resolving actionâ€¦";
    if (game.phase === "auction") return "Auction in progress";
    if (game.phase === "awaiting-trade") return "Trade offer pending";
    if (game.phase === "awaiting-debt") return "Settling a debt";
    return "Waiting for their move";
  };

  const beginManage = () => setModal("manage");
  const beginTrade = () => setModal("trade");

  return (
    <div className="panel rounded-2xl">
      <div className="flex items-center justify-between border-b border-white/[0.07] px-3 py-2.5">
        <div className="flex items-center gap-2">
          <CircleDollarSign size={14} className="text-gold-400" />
          <h2 className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-400">Action panel</h2>
        </div>
        <span
          className={cn(
            "rounded-full border px-2 py-0.5 text-[8px] font-bold uppercase tracking-[0.14em]",
            isOnline
              ? online.connected
                ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-300"
                : "border-rose-400/30 bg-rose-400/10 text-rose-300"
              : "border-gold-500/25 bg-gold-500/10 text-gold-300",
          )}
        >
          {isOnline ? (online.connected ? "Live" : "Offline") : mode === "ai" ? "Vs AI" : "Local"}
        </span>
      </div>

      <div className="space-y-3 p-3">
        {!connected ? (
          <div className="flex items-start gap-2 rounded-xl border border-rose-400/20 bg-rose-500/10 px-3 py-2.5 text-[11px] text-rose-200">
            <WifiOff size={14} className="mt-0.5 shrink-0" />
            <span>Connection lost. Reconnecting to the room â€” the game is paused for you.</span>
          </div>
        ) : null}

        {game.phase === "game-over" ? (
          <div className="space-y-3">
            <div className="flex items-center gap-2 rounded-xl border border-gold-500/25 bg-gold-500/10 px-3 py-2.5 text-sm text-gold-200">
              <Sparkles size={15} />
              {game.winnerId
                ? (() => {
                    const winner = game.players.find((entry) => entry.id === game.winnerId);
                    return winner?.name === "You" ? "You won the game." : `${winner?.name ?? "The winner"} won the game.`;
                  })()
                : "Game over."}
            </div>
            <Button variant="primary" className="w-full" onClick={isOnline ? leaveRoom : resetGame}>
              {isOnline ? "Leave room" : "New game"}
            </Button>
          </div>
        ) : null}

        {game.phase === "awaiting-roll" && isMyTurn && connected ? (
          <div className="space-y-3">
            <PlayerHeader game={game} player={player} />
            {player.inJail ? (
              <div className="space-y-2.5 rounded-xl border border-amber-400/20 bg-amber-500/[0.07] p-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-amber-200">
                  <Lock size={14} /> You are in Jail
                </div>
                <p className="text-[11px] leading-relaxed text-amber-100/60">
                  Roll doubles to leave, pay the ${JAIL_FINE} fine, or use a Get Out of Jail Free card. After three failed
                  attempts the fine is mandatory.
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    variant="primary"
                    size="sm"
                    icon={<Dices size={14} />}
                    disabled={!canAct}
                    onClick={() => dispatch({ type: "ROLL_DICE" })}
                  >
                    Roll for doubles
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={<Banknote size={14} />}
                    disabled={!canAct || player.cash < JAIL_FINE}
                    onClick={() => dispatch({ type: "PAY_JAIL_FINE" })}
                  >
                    Pay ${JAIL_FINE}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="col-span-2"
                    icon={<ScrollText size={14} />}
                    disabled={!canAct || player.getOutOfJailCards.length === 0}
                    onClick={() => dispatch({ type: "USE_JAIL_CARD" })}
                  >
                    Use Get Out of Jail Free ({player.getOutOfJailCards.length})
                  </Button>
                </div>
              </div>
            ) : (
              <Button
                variant="primary"
                size="lg"
                className="w-full"
                icon={<Dices size={19} />}
                disabled={!canAct}
                onClick={() => dispatch({ type: "ROLL_DICE" })}
              >
                Roll dice
              </Button>
            )}
            <p className="text-center text-[10px] text-slate-500">
              You have {formatMoney(player.cash)} Â· Pass GO for ${GO_SALARY}
            </p>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="secondary" size="sm" icon={<Building2 size={13} />} disabled={!canAct} onClick={beginManage}>
                Build / mortgage
              </Button>
              <Button variant="secondary" size="sm" icon={<HandCoins size={13} />} disabled={!canAct || Boolean(pending)} onClick={beginTrade}>
                Propose trade
              </Button>
            </div>
          </div>
        ) : null}

        {game.phase === "awaiting-buy" && tile && isMyTurn && connected ? (
          <div className="space-y-3">
            <PlayerHeader game={game} player={player} />
            <div className="overflow-hidden rounded-xl border border-white/10 bg-white/[0.03]">
              <div className="h-2 w-full" style={{ backgroundColor: tile.color ? GROUP_COLORS[tile.color] : "#64748b" }} />
              <div className="p-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[9px] font-semibold uppercase tracking-[0.16em] text-slate-500">
                      {tile.color ? GROUP_NAMES[tile.color] : "Board tile"}
                    </div>
                    <h3 className="font-display text-lg leading-tight text-cream-50">{tile.name}</h3>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="text-[9px] uppercase tracking-[0.14em] text-slate-500">Price</div>
                    <div className="font-mono text-base font-semibold text-gold-300">{formatMoney(tile.price ?? 0)}</div>
                  </div>
                </div>
                <div className="mt-2 flex items-center justify-between gap-2 border-t border-white/[0.07] pt-2 text-[11px] text-slate-400">
                  <span>Rent {rentLabel(game, tile)}</span>
                  <span className={player.cash < (tile.price ?? 0) ? "text-rose-300" : "text-slate-500"}>
                    Cash after {formatMoney(player.cash - (tile.price ?? 0))}
                  </span>
                </div>
              </div>
            </div>
            {player.cash < (tile.price ?? 0) ? (
              <div className="flex items-start gap-2 rounded-lg border border-rose-400/20 bg-rose-500/10 px-2.5 py-2 text-[10px] text-rose-200">
                <AlertTriangle size={12} className="mt-0.5 shrink-0" />
                You are {formatMoney((tile.price ?? 0) - player.cash)} short. Decline to send it to auction.
              </div>
            ) : null}
            <Button
              variant="primary"
              className="w-full"
              icon={<Check size={16} />}
              disabled={!canAct || player.cash < (tile.price ?? 0)}
              onClick={() => dispatch({ type: "BUY_PROPERTY" })}
            >
              Buy for {formatMoney(tile.price ?? 0)}
            </Button>
            <Button
              variant="secondary"
              className="w-full"
              icon={<Gavel size={15} />}
              disabled={!canAct}
              onClick={() => dispatch({ type: "DECLINE_PROPERTY" })}
            >
              {game.settings.houseRules.auctions ? "Decline & start auction" : "Decline purchase"}
            </Button>
          </div>
        ) : null}

        {game.phase === "auction" && game.auction ? (
          <div className="space-y-2">
            <div className="flex items-center gap-2 rounded-xl border border-gold-500/25 bg-gold-500/10 px-3 py-2.5 text-xs text-gold-200">
              <Gavel size={15} />
              Auction: {getTile(game.auction.tileIndex, game.settings.boardId).name}
            </div>
            <div className="grid grid-cols-2 gap-2 text-center">
              <div className="rounded-lg border border-white/10 bg-white/[0.03] px-2 py-2">
                <div className="text-[9px] uppercase tracking-[0.12em] text-slate-500">High bid</div>
                <div className="font-mono text-sm text-cream-50">
                  {game.auction.highBid ? formatMoney(game.auction.highBid) : "â€”"}
                </div>
              </div>
              <div className="rounded-lg border border-white/10 bg-white/[0.03] px-2 py-2">
                <div className="text-[9px] uppercase tracking-[0.12em] text-slate-500">Bidding</div>
                <div className="truncate text-xs text-cream-100">
                  {game.players.find((entry) => entry.id === game.auction?.currentBidderId)?.name}
                </div>
              </div>
            </div>
            <p className="text-[10px] text-slate-500">The auction dialog is open for the active bidder.</p>
          </div>
        ) : null}

        {game.phase === "awaiting-trade" && pending ? (
          <div className="space-y-2">
            <div className="flex items-center gap-2 rounded-xl border border-sky-400/25 bg-sky-500/10 px-3 py-2.5 text-xs text-sky-200">
              <HandCoins size={15} />
              Trade offer in progress
            </div>
            <p className="text-[11px] leading-relaxed text-slate-400">
              {game.players.find((entry) => entry.id === pending.fromId)?.name} offered a deal to{" "}
              {game.players.find((entry) => entry.id === pending.toId)?.name}.
            </p>
            {isMyTurn ? (
              <Button variant="secondary" size="sm" className="w-full" onClick={() => dispatch({ type: "CANCEL_TRADE" })}>
                Withdraw offer
              </Button>
            ) : null}
          </div>
        ) : null}

        {game.phase === "awaiting-debt" && game.pendingDebt ? (
          <div className="space-y-3">
            <div className="rounded-xl border border-rose-400/25 bg-rose-500/10 p-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-rose-200">
                <ShieldAlert size={15} /> Debt due: {formatMoney(game.pendingDebt.total)}
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-rose-100/70">
                {game.pendingDebt.reason}. You have {formatMoney(game.players.find((entry) => entry.id === game.pendingDebt?.debtorId)?.cash ?? 0)}.
                Sell buildings or mortgage business to raise the difference.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="secondary" size="sm" icon={<Building2 size={13} />} onClick={beginManage}>
                Manage assets
              </Button>
              <Button
                variant="primary"
                size="sm"
                icon={<Banknote size={13} />}
                disabled={(game.players.find((entry) => entry.id === game.pendingDebt?.debtorId)?.cash ?? 0) < game.pendingDebt.total}
                onClick={() => dispatch({ type: "PAY_DEBT" })}
              >
                Pay debt
              </Button>
            </div>
            <Button variant="danger" size="sm" className="w-full" icon={<SkullIcon />} onClick={() => setConfirmBankrupt(true)}>
              Declare bankruptcy
            </Button>
          </div>
        ) : null}

        {game.phase === "awaiting-end-turn" && isMyTurn && connected ? (
          <div className="space-y-3">
            <PlayerHeader game={game} player={player} />
            <div className="rounded-xl border border-emerald-400/15 bg-emerald-500/[0.06] px-3 py-2 text-[11px] text-emerald-200/80">
              Your action is complete. Build, mortgage or trade, then end your turn.
            </div>
            <Button
              variant="primary"
              size="lg"
              className="w-full"
              icon={<ArrowRight size={18} />}
              disabled={!canAct}
              onClick={() => dispatch({ type: "END_TURN" })}
            >
              End turn
            </Button>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="secondary" size="sm" icon={<Building2 size={13} />} disabled={!canAct} onClick={beginManage}>
                Build / mortgage
              </Button>
              <Button variant="secondary" size="sm" icon={<HandCoins size={13} />} disabled={!canAct || Boolean(pending)} onClick={beginTrade}>
                Propose trade
              </Button>
            </div>
          </div>
        ) : null}

        {!isMyTurn && game.phase !== "game-over" ? (
          <TurnWaiting
            game={game}
            label={phaseWaitLabel()}
            spinning={busy || player.isAI}
            detail={
              isOnline && !connected
                ? "You are disconnected. Reconnectingâ€¦"
                : player.isAI
                  ? `${player.name} is weighing the board. The game will advance automatically.`
                  : mode === "local"
                    ? `Pass the device to ${player.name} when ready.`
                    : `Waiting for ${player.name} to act.`
            }
          />
        ) : null}

        {busy && isMyTurn && game.phase !== "game-over" ? (
          <div className="flex items-center justify-center gap-2 py-1 text-[10px] uppercase tracking-[0.16em] text-slate-500">
            <span className="h-3 w-3 animate-spin rounded-full border border-gold-400/70 border-t-transparent" />
            Resolving
          </div>
        ) : null}

        <div className="grid grid-cols-3 gap-2 border-t border-white/[0.06] pt-2.5 text-center">
          <div>
            <div className="text-[8px] uppercase tracking-[0.12em] text-slate-600">Cash</div>
            <div className="font-mono text-[11px] text-gold-300">{formatMoney(player?.cash ?? 0)}</div>
          </div>
          <div>
            <div className="text-[8px] uppercase tracking-[0.12em] text-slate-600">businesses</div>
            <div className="text-[11px] text-slate-300">{game.owners.filter((owner) => owner === player?.id).length}</div>
          </div>
          <div>
            <div className="text-[8px] uppercase tracking-[0.12em] text-slate-600">Jail cards</div>
            <div className="text-[11px] text-slate-300">{player?.getOutOfJailCards.length ?? 0}</div>
          </div>
        </div>

        <div className="flex items-center justify-between text-[9px] text-slate-600">
          <span className="inline-flex items-center gap-1">
            <Users size={10} /> {game.players.filter((entry) => !entry.bankrupt).length} active
          </span>
          {isOnline ? (
            <span className="truncate text-slate-600">
              {online.room?.code ? `Room ${online.room.code}` : "Online"}
            </span>
          ) : (
            <span>Turn {game.turn}</span>
          )}
        </div>
      </div>

      <Modal
        open={confirmBankrupt}
        onClose={() => setConfirmBankrupt(false)}
        title="Declare bankruptcy?"
        subtitle={`You owe ${formatMoney(game.pendingDebt?.total ?? 0)}. This cannot be undone.`}
        size="sm"
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setConfirmBankrupt(false)}>
              Keep playing
            </Button>
            <Button
              variant="danger"
              size="sm"
              onClick={() => {
                setConfirmBankrupt(false);
                dispatch({ type: "DECLARE_BANKRUPTCY" });
              }}
            >
              Declare bankruptcy
            </Button>
          </>
        }
      >
        <p className="text-sm leading-relaxed text-slate-400">
          Your remaining cash and businesses will be transferred to your creditor (or returned to the bank). You will be
          eliminated from the game.
        </p>
      </Modal>
    </div>
  );
}

function SkullIcon() {
  return <X size={13} />;
}

