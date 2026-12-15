"use client";

import { Building2, Coins, Home, Lock, Minus, Plus, Unlock, Warehouse } from "lucide-react";
import { GROUP_COLORS, GROUP_NAMES, getTile } from "@/game/board";
import {
  canBuildHouse,
  canMortgage,
  canSellHouse,
  canUnmortgage,
  currentPlayer,
  netWorth,
  rentLabel,
} from "@/game/selectors";
import { mortgageValue, unmortgageCost } from "@/game/engine";
import type { GameState, PropertyColor } from "@/game/types";
import { formatMoney, cn } from "@/lib/utils";
import { useGameStore } from "@/store/gameStore";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";

const GROUP_ORDER: PropertyColor[] = [
  "brown",
  "lightblue",
  "pink",
  "orange",
  "red",
  "yellow",
  "green",
  "darkblue",
  "railroad",
  "utility",
];

export function PropertyManager({ game }: { game: GameState }) {
  const modal = useGameStore((state) => state.modal);
  const setModal = useGameStore((state) => state.setModal);
  const dispatch = useGameStore((state) => state.dispatch);
  const mode = useGameStore((state) => state.mode);
  const viewerId = useGameStore((state) => state.viewerId);
  const online = useGameStore((state) => state.online);
  const busy = useGameStore((state) => state.busy);

  const player = currentPlayer(game);
  const isMyTurn =
    mode === "local" ? true : mode === "ai" ? !player.isAI : player.id === viewerId;
  const canAct = isMyTurn && !busy && (mode !== "online" || online.connected);

  const owned = game.owners
    .map((owner, index) => (owner === player.id ? getTile(index, game.settings.boardId) : null))
    .filter((tile): tile is NonNullable<typeof tile> => Boolean(tile));
  owned.sort((a, b) => {
    const ai = a.color ? GROUP_ORDER.indexOf(a.color) : 99;
    const bi = b.color ? GROUP_ORDER.indexOf(b.color) : 99;
    return ai - bi || a.index - b.index;
  });

  return (
    <Modal
      open={modal === "manage"}
      onClose={() => setModal(null)}
      title="Manage your portfolio"
      subtitle={`${player.name} · ${formatMoney(player.cash)} cash · ${formatMoney(netWorth(game, player.id))} net worth`}
      size="lg"
      footer={
        <>
          <div className="mr-auto flex items-center gap-3 text-[10px] uppercase tracking-[0.12em] text-slate-500">
            <span className="inline-flex items-center gap-1">
              <Warehouse size={11} /> {game.housesRemaining} houses
            </span>
            <span className="inline-flex items-center gap-1">
              <Building2 size={11} /> {game.hotelsRemaining} hotels
            </span>
          </div>
          <Button variant="ghost" size="sm" onClick={() => setModal(null)}>
            Done
          </Button>
        </>
      }
    >
      {!canAct ? (
        <div className="mb-3 rounded-xl border border-amber-400/20 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200">
          You can review the portfolio now, but transactions are only available on your turn.
        </div>
      ) : null}
      {owned.length === 0 ? (
        <div className="rounded-xl border border-white/10 bg-white/[0.03] px-4 py-8 text-center">
          <Building2 size={24} className="mx-auto text-slate-600" />
          <p className="mt-2 text-sm text-slate-400">You do not own any businesses yet.</p>
          <p className="mt-1 text-xs text-slate-600">Land on unowned tiles and buy or bid at auction.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {owned.map((tile) => {
            const level = game.houses[tile.index];
            const mortgaged = game.mortgaged[tile.index];
            const build = canBuildHouse(game, player.id, tile.index);
            const sell = canSellHouse(game, player.id, tile.index);
            const mortgage = canMortgage(game, player.id, tile.index);
            const unmortgage = canUnmortgage(game, player.id, tile.index);
            return (
              <div
                key={tile.index}
                className={cn(
                  "rounded-xl border border-white/[0.08] bg-white/[0.028] p-2.5",
                  mortgaged && "border-rose-400/20 bg-rose-500/[0.04]",
                )}
              >
                <div className="flex items-start gap-2.5">
                  <span
                    className="mt-0.5 h-9 w-2 shrink-0 rounded-sm ring-1 ring-inset ring-black/20"
                    style={{ backgroundColor: tile.color ? GROUP_COLORS[tile.color] : "#64748b" }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-sm font-medium text-cream-50">{tile.name}</span>
                      {tile.color ? (
                        <span className="rounded bg-white/[0.06] px-1.5 py-0.5 text-[8px] font-semibold uppercase tracking-[0.08em] text-slate-400">
                          {GROUP_NAMES[tile.color]}
                        </span>
                      ) : null}
                      {mortgaged ? (
                        <span className="inline-flex items-center gap-0.5 rounded bg-rose-500/15 px-1.5 py-0.5 text-[8px] font-semibold uppercase tracking-[0.08em] text-rose-300">
                          <Lock size={8} /> Mortgaged
                        </span>
                      ) : null}
                      {level > 0 ? (
                        <span className="inline-flex items-center gap-0.5 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[8px] font-semibold uppercase tracking-[0.08em] text-emerald-300">
                          <Home size={8} /> {level >= 5 ? "Hotel" : `${level} house${level > 1 ? "s" : ""}`}
                        </span>
                      ) : null}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-slate-400">
                      <span>Rent {rentLabel(game, tile)}</span>
                      {tile.price ? <span>Price {formatMoney(tile.price)}</span> : null}
                      {tile.houseCost ? <span>Build {formatMoney(tile.houseCost)}</span> : null}
                      <span className="text-slate-600">
                        Mortgage {formatMoney(mortgageValue(tile.index))} · Lift {formatMoney(unmortgageCost(tile.index))}
                      </span>
                    </div>
                  </div>
                </div>

                {tile.color && tile.type === "property" ? (
                  <div className="mt-2 flex flex-wrap items-center gap-1.5 border-t border-white/[0.06] pt-2">
                    <Button
                      size="sm"
                      variant="outline"
                      icon={<Plus size={12} />}
                      disabled={!canAct || !build.ok}
                      title={build.reason}
                      onClick={() => dispatch({ type: "BUILD_HOUSE", tileIndex: tile.index })}
                    >
                      Build
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      icon={<Minus size={12} />}
                      disabled={!canAct || !sell.ok}
                      title={sell.reason}
                      onClick={() => dispatch({ type: "SELL_HOUSE", tileIndex: tile.index })}
                    >
                      Sell
                    </Button>
                    {mortgaged ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        icon={<Unlock size={12} />}
                        disabled={!canAct || !unmortgage.ok}
                        title={unmortgage.reason}
                        onClick={() => dispatch({ type: "UNMORTGAGE", tileIndex: tile.index })}
                      >
                        Lift mortgage {formatMoney(unmortgageCost(tile.index))}
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        variant="secondary"
                        icon={<Coins size={12} />}
                        disabled={!canAct || !mortgage.ok}
                        title={mortgage.reason}
                        onClick={() => dispatch({ type: "MORTGAGE", tileIndex: tile.index })}
                      >
                        Mortgage {formatMoney(mortgageValue(tile.index))}
                      </Button>
                    )}
                    {!build.ok && build.reason ? (
                      <span className="ml-auto text-[9px] text-slate-600">{build.reason}</span>
                    ) : null}
                  </div>
                ) : (
                  <div className="mt-2 flex flex-wrap items-center gap-1.5 border-t border-white/[0.06] pt-2">
                    {mortgaged ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        icon={<Unlock size={12} />}
                        disabled={!canAct || !unmortgage.ok}
                        title={unmortgage.reason}
                        onClick={() => dispatch({ type: "UNMORTGAGE", tileIndex: tile.index })}
                      >
                        Lift mortgage {formatMoney(unmortgageCost(tile.index))}
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        variant="secondary"
                        icon={<Coins size={12} />}
                        disabled={!canAct || !mortgage.ok}
                        title={mortgage.reason}
                        onClick={() => dispatch({ type: "MORTGAGE", tileIndex: tile.index })}
                      >
                        Mortgage {formatMoney(mortgageValue(tile.index))}
                      </Button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </Modal>
  );
}
