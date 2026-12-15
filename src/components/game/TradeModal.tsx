"use client";

import { ArrowLeftRight, ArrowRight, Check, CircleDollarSign, Gavel, HandCoins, Lock, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { GROUP_COLORS, getTile } from "@/game/board";
import { groupHasBuildings } from "@/game/engine";
import { currentPlayer } from "@/game/selectors";
import type { GameState, Player, TradeOffer } from "@/game/types";
import { formatMoney, cn } from "@/lib/utils";
import { useGameStore } from "@/store/gameStore";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { TokenGlyph } from "@/components/ui/TokenIcon";

function PlayerChooser({
  game,
  selectedId,
  excludeId,
  onSelect,
}: {
  game: GameState;
  selectedId: string;
  excludeId: string;
  onSelect: (id: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {game.players
        .filter((player) => !player.bankrupt && player.id !== excludeId)
        .map((player) => (
          <button
            key={player.id}
            type="button"
            onClick={() => onSelect(player.id)}
            className={cn(
              "flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs transition",
              selectedId === player.id
                ? "border-gold-500/50 bg-gold-500/10 text-gold-200"
                : "border-white/10 bg-white/[0.03] text-slate-400 hover:border-white/20",
            )}
          >
            <TokenGlyph token={player.token} color={player.color} size={10} className="h-5 w-5" />
            {player.name}
          </button>
        ))}
    </div>
  );
}

function PropertyPicker({
  game,
  player,
  selected,
  disabledIds,
  onToggle,
}: {
  game: GameState;
  player: Player;
  selected: number[];
  disabledIds?: number[];
  onToggle: (index: number) => void;
}) {
  const owned = game.owners
    .map((owner, index) => (owner === player.id ? getTile(index, game.settings.boardId) : null))
    .filter((tile): tile is NonNullable<typeof tile> => Boolean(tile));

  if (owned.length === 0) {
    return <p className="rounded-lg border border-white/[0.06] bg-black/10 px-3 py-4 text-center text-[11px] text-slate-500">No businesses owned.</p>;
  }

  return (
    <div className="max-h-52 space-y-1 overflow-y-auto pr-1">
      {owned.map((tile) => {
        const blocked = groupHasBuildings(game, tile.color);
        const isDisabled = blocked || disabledIds?.includes(tile.index);
        const isSelected = selected.includes(tile.index);
        return (
          <button
            key={tile.index}
            type="button"
            disabled={isDisabled}
            onClick={() => onToggle(tile.index)}
            title={blocked ? "Sell buildings in this color group before trading." : undefined}
            className={cn(
              "flex w-full items-center gap-2 rounded-lg border px-2 py-1.5 text-left transition",
              isSelected
                ? "border-gold-500/45 bg-gold-500/10"
                : "border-white/[0.07] bg-white/[0.02] hover:border-white/15",
              isDisabled && "cursor-not-allowed opacity-35",
            )}
          >
            <span
              className="h-4 w-1.5 shrink-0 rounded-sm"
              style={{ backgroundColor: tile.color ? GROUP_COLORS[tile.color] : "#64748b" }}
            />
            <span className="min-w-0 flex-1 truncate text-[11px] text-slate-200">{tile.name}</span>
            {game.mortgaged[tile.index] ? <Lock size={9} className="text-rose-300" /> : null}
            {game.houses[tile.index] > 0 ? (
              <span className="text-[8px] font-semibold text-emerald-300">
                {game.houses[tile.index] >= 5 ? "H" : `${game.houses[tile.index]}h`}
              </span>
            ) : null}
            <span className="font-mono text-[9px] text-slate-500">{formatMoney(tile.price ?? 0)}</span>
            <span
              className={cn(
                "flex h-3.5 w-3.5 items-center justify-center rounded border",
                isSelected ? "border-gold-400 bg-gold-400 text-ink-950" : "border-white/15 text-transparent",
              )}
            >
              <Check size={9} />
            </span>
          </button>
        );
      })}
    </div>
  );
}

function TradeResponse({
  game,
  offer,
  onClose,
}: {
  game: GameState;
  offer: TradeOffer;
  onClose: () => void;
}) {
  const dispatch = useGameStore((state) => state.dispatch);
  const from = game.players.find((player) => player.id === offer.fromId);
  const to = game.players.find((player) => player.id === offer.toId);
  if (!from || !to) return null;

  const giveTiles = offer.giveProperties.map((index) => getTile(index, game.settings.boardId));
  const receiveTiles = offer.receiveProperties.map((index) => getTile(index, game.settings.boardId));

  const PropertyRow = ({ name, color, price }: { name: string; color?: string; price?: number }) => (
    <div className="flex items-center gap-2 rounded-lg border border-white/[0.07] bg-white/[0.025] px-2 py-1.5">
      <span className="h-4 w-1.5 rounded-sm" style={{ backgroundColor: color ?? "#64748b" }} />
      <span className="min-w-0 flex-1 truncate text-[11px] text-slate-200">{name}</span>
      {price ? <span className="font-mono text-[9px] text-slate-500">{formatMoney(price)}</span> : null}
    </div>
  );

  return (
    <Modal
      open
      onClose={onClose}
      title="Trade offer"
      subtitle={`${from.name} wants to make a deal with you.`}
      size="md"
      closeOnBackdrop={false}
      footer={
        <>
          <Button variant="secondary" size="md" icon={<X size={15} />} onClick={() => dispatch({ type: "RESPOND_TRADE", accept: false })}>
            Reject
          </Button>
          <Button variant="primary" size="md" icon={<Check size={15} />} onClick={() => dispatch({ type: "RESPOND_TRADE", accept: true })}>
            Accept trade
          </Button>
        </>
      }
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-emerald-400/20 bg-emerald-500/[0.05] p-3">
          <div className="mb-2 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-emerald-300">
            <ArrowRight size={12} /> You receive
          </div>
          <div className="space-y-1">
            {giveTiles.map((tile) => (
              <PropertyRow key={tile.index} name={tile.name} color={tile.color ? GROUP_COLORS[tile.color] : undefined} price={tile.price} />
            ))}
            {offer.giveCash > 0 ? (
              <div className="flex items-center gap-2 rounded-lg border border-emerald-400/20 bg-emerald-500/10 px-2 py-1.5">
                <CircleDollarSign size={12} className="text-emerald-300" />
                <span className="text-[11px] text-emerald-200">{formatMoney(offer.giveCash)} cash</span>
              </div>
            ) : null}
            {giveTiles.length === 0 && offer.giveCash === 0 ? (
              <p className="text-[11px] text-slate-500">Nothing</p>
            ) : null}
          </div>
        </div>
        <div className="rounded-xl border border-rose-400/20 bg-rose-500/[0.05] p-3">
          <div className="mb-2 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-rose-300">
            <ArrowLeftRight size={12} /> You give
          </div>
          <div className="space-y-1">
            {receiveTiles.map((tile) => (
              <PropertyRow key={tile.index} name={tile.name} color={tile.color ? GROUP_COLORS[tile.color] : undefined} price={tile.price} />
            ))}
            {offer.receiveCash > 0 ? (
              <div className="flex items-center gap-2 rounded-lg border border-rose-400/20 bg-rose-500/10 px-2 py-1.5">
                <CircleDollarSign size={12} className="text-rose-300" />
                <span className="text-[11px] text-rose-200">{formatMoney(offer.receiveCash)} cash</span>
              </div>
            ) : null}
            {receiveTiles.length === 0 && offer.receiveCash === 0 ? (
              <p className="text-[11px] text-slate-500">Nothing</p>
            ) : null}
          </div>
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between rounded-lg border border-white/[0.06] bg-black/15 px-3 py-2 text-[10px] text-slate-500">
        <span>Your cash: <span className="font-mono text-gold-300">{formatMoney(to.cash)}</span></span>
        <span>After trade: <span className="font-mono text-slate-300">{formatMoney(to.cash - offer.receiveCash + offer.giveCash)}</span></span>
      </div>
      {offer.receiveCash > to.cash ? (
        <p className="mt-2 text-[10px] text-rose-300">This offer is no longer valid â€” you do not have enough cash.</p>
      ) : null}
    </Modal>
  );
}

export function TradeModal({ game }: { game: GameState }) {
  const modal = useGameStore((state) => state.modal);
  const setModal = useGameStore((state) => state.setModal);
  const dispatch = useGameStore((state) => state.dispatch);
  const mode = useGameStore((state) => state.mode);
  const viewerId = useGameStore((state) => state.viewerId);
  const busy = useGameStore((state) => state.busy);
  const online = useGameStore((state) => state.online);

  const player = currentPlayer(game);
  const others = game.players.filter((entry) => !entry.bankrupt && entry.id !== player.id);
  const [partnerId, setPartnerId] = useState(others[0]?.id ?? "");
  const [giveProps, setGiveProps] = useState<number[]>([]);
  const [receiveProps, setReceiveProps] = useState<number[]>([]);
  const [giveCash, setGiveCash] = useState(0);
  const [receiveCash, setReceiveCash] = useState(0);

  useEffect(() => {
    if (modal !== "trade") return;
    setPartnerId((current) => (others.some((entry) => entry.id === current) ? current : others[0]?.id ?? ""));
    setGiveProps([]);
    setReceiveProps([]);
    setGiveCash(0);
    setReceiveCash(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modal, game.turn, player.id]);

  const partner = game.players.find((entry) => entry.id === partnerId) ?? others[0];
  const pending = game.pendingTrade;
  const target = pending ? game.players.find((entry) => entry.id === pending.toId) : null;
  const isMyTurn =
    mode === "local" ? true : mode === "ai" ? !player.isAI : player.id === viewerId;
  const canAct = isMyTurn && !busy && (mode !== "online" || online.connected);

  const canRespond = useMemo(() => {
    if (!pending || !target || target.isAI) return false;
    if (mode === "local") return true;
    return target.id === viewerId;
  }, [pending, target, mode, viewerId]);

  const toggle = (index: number, list: number[], setList: (next: number[]) => void) => {
    setList(list.includes(index) ? list.filter((entry) => entry !== index) : [...list, index]);
  };

  const partnerProperties = partner
    ? game.owners.map((owner, index) => (owner === partner.id ? index : -1)).filter((index) => index >= 0)
    : [];

  const totalValue = (indices: number[]) =>
    indices.reduce((sum, index) => sum + (getTile(index, game.settings.boardId).price ?? 0), 0);

  const canSubmit =
    canAct &&
    Boolean(partner) &&
    (giveProps.length > 0 || receiveProps.length > 0 || giveCash > 0 || receiveCash > 0) &&
    giveCash <= player.cash &&
    receiveCash <= (partner?.cash ?? 0);

  return (
    <>
      <Modal
        open={modal === "trade" && !pending}
        onClose={() => setModal(null)}
        title="Propose a trade"
        subtitle="Swap businesses and cash. The other player must confirm."
        size="lg"
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setModal(null)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              icon={<Gavel size={14} />}
              disabled={!canSubmit}
              onClick={() => {
                if (!partner) return;
                dispatch({
                  type: "PROPOSE_TRADE",
                  toId: partner.id,
                  giveProperties: giveProps,
                  giveCash: Math.max(0, Math.round(giveCash)),
                  receiveProperties: receiveProps,
                  receiveCash: Math.max(0, Math.round(receiveCash)),
                });
                setModal(null);
              }}
            >
              Send offer
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div>
            <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">Trade with</div>
            <PlayerChooser game={game} selectedId={partner?.id ?? ""} excludeId={player.id} onSelect={(id) => {
              setPartnerId(id);
              setReceiveProps([]);
              setReceiveCash(0);
            }} />
          </div>

          {partner ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-white/[0.08] bg-white/[0.025] p-3">
                <div className="mb-2 flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
                    <TokenGlyph token={player.token} color={player.color} size={9} className="h-5 w-5" />
                    You give
                  </div>
                  <span className="font-mono text-[9px] text-slate-500">{formatMoney(player.cash)}</span>
                </div>
                <PropertyPicker
                  game={game}
                  player={player}
                  selected={giveProps}
                  disabledIds={receiveProps}
                  onToggle={(index) => toggle(index, giveProps, setGiveProps)}
                />
                <label className="mt-2 block">
                  <span className="mb-1 block text-[9px] uppercase tracking-[0.12em] text-slate-500">Cash</span>
                  <input
                    type="number"
                    min={0}
                    max={player.cash}
                    step={10}
                    value={giveCash}
                    onChange={(event) => setGiveCash(Math.max(0, Math.min(player.cash, Number(event.target.value) || 0)))}
                    className="h-8 w-full rounded-lg border border-white/10 bg-black/25 px-2 font-mono text-xs text-cream-50 outline-none focus:border-gold-500/40"
                  />
                </label>
              </div>

              <div className="rounded-xl border border-white/[0.08] bg-white/[0.025] p-3">
                <div className="mb-2 flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
                    <TokenGlyph token={partner.token} color={partner.color} size={9} className="h-5 w-5" />
                    You receive
                  </div>
                  <span className="font-mono text-[9px] text-slate-500">{formatMoney(partner.cash)}</span>
                </div>
                <PropertyPicker
                  game={game}
                  player={partner}
                  selected={receiveProps}
                  disabledIds={giveProps}
                  onToggle={(index) => toggle(index, receiveProps, setReceiveProps)}
                />
                <label className="mt-2 block">
                  <span className="mb-1 block text-[9px] uppercase tracking-[0.12em] text-slate-500">Cash</span>
                  <input
                    type="number"
                    min={0}
                    max={partner.cash}
                    step={10}
                    value={receiveCash}
                    onChange={(event) => setReceiveCash(Math.max(0, Math.min(partner.cash, Number(event.target.value) || 0)))}
                    className="h-8 w-full rounded-lg border border-white/10 bg-black/25 px-2 font-mono text-xs text-cream-50 outline-none focus:border-gold-500/40"
                  />
                </label>
              </div>
            </div>
          ) : (
            <p className="text-sm text-slate-500">No other active players are available to trade with.</p>
          )}

          <div className="flex items-center justify-between rounded-xl border border-white/[0.07] bg-black/20 px-3 py-2 text-[10px] text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <HandCoins size={12} /> {giveProps.length} out Â· {receiveProps.length} in
            </span>
            <span>
              business value {formatMoney(totalValue(giveProps))} â†” {formatMoney(totalValue(receiveProps))}
            </span>
          </div>

          <div className="rounded-lg border border-amber-400/15 bg-amber-500/[0.05] px-3 py-2 text-[10px] leading-relaxed text-amber-100/60">
            businesses with buildings anywhere in their color group cannot be traded. Mortgaged businesses keep their
            mortgage when they change hands.
          </div>
        </div>
      </Modal>

      {pending && target && canRespond ? (
        <TradeResponse game={game} offer={pending} onClose={() => dispatch({ type: "RESPOND_TRADE", accept: false })} />
      ) : null}
    </>
  );
}


