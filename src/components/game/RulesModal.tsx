"use client";

import { BookOpen, Building2, Dices, Gavel, HandCoins, Landmark, Lock, Skull, Sparkles } from "lucide-react";
import type { GameState } from "@/game/types";
import { useGameStore } from "@/store/gameStore";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";

const RULES = [
  {
    icon: Dices,
    title: "The turn",
    body: "Roll two dice and move clockwise. Doubles grant another roll, but three doubles in a row send you to Jail. Passing GO pays $200.",
  },
  {
    icon: Landmark,
    title: "Buying business",
    body: "Landing on an unowned business lets you buy it at list price. Decline and it goes to auction — every active player can bid, starting at $10.",
  },
  {
    icon: Building2,
    title: "Rent & monopolies",
    body: "Rent goes to the owner. Own every business in a color group and base rent doubles. Build houses and hotels to raise rent to its full table value.",
  },
  {
    icon: HandCoins,
    title: "Building evenly",
    body: "You may only build with the full color group, free of mortgages, and houses must be spread evenly. A hotel needs four houses and returns them to the bank.",
  },
  {
    icon: Lock,
    title: "Jail",
    body: "Roll doubles, pay $50, or use a Get Out of Jail Free card. After three failed attempts the $50 fine is mandatory. You still collect rent while in Jail.",
  },
  {
    icon: Gavel,
    title: "Mortgages",
    body: "Mortgage a business for half its price. Mortgaged tiles collect no rent. Lift the mortgage for the loan plus 10% interest. Sell all buildings in a group first.",
  },
  {
    icon: Sparkles,
    title: "Cards",
    body: "Chance and Community Chest cards move you, pay you, charge repairs, or send you to Jail. Get Out of Jail Free cards are kept until used.",
  },
  {
    icon: HandCoins,
    title: "Trading",
    body: "On your turn, offer cash and businesses to another player. The other player must confirm. businesses with buildings anywhere in their group cannot be traded.",
  },
  {
    icon: Skull,
    title: "Debt & bankruptcy",
    body: "If a payment exceeds your cash, sell buildings and mortgage business to raise the difference. If you cannot, declare bankruptcy and your assets transfer to your creditor.",
  },
];

export function RulesModal({ game }: { game: GameState | null }) {
  const modal = useGameStore((state) => state.modal);
  const setModal = useGameStore((state) => state.setModal);

  return (
    <Modal
      open={modal === "rules"}
      onClose={() => setModal(null)}
      title="How to play"
      subtitle="A complete game of business, rent and ruin."
      size="lg"
      footer={
        <>
          {game ? (
            <div className="mr-auto text-[10px] uppercase tracking-[0.12em] text-slate-500">
              Turn {game.turn} · {game.players.filter((player) => !player.bankrupt).length} players active
            </div>
          ) : null}
          <Button variant="primary" size="sm" onClick={() => setModal(null)}>
            Got it
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex items-start gap-3 rounded-xl border border-gold-500/20 bg-gold-500/[0.06] p-3">
          <BookOpen size={18} className="mt-0.5 shrink-0 text-gold-300" />
          <p className="text-xs leading-relaxed text-slate-300">
            Be the last player standing. Buy and improve business, collect rent, trade for complete color groups, and
            bankrupt your opponents. A player with no assets left to cover a debt is eliminated.
          </p>
        </div>

        <div className="grid gap-2 sm:grid-cols-2">
          {RULES.map((rule) => {
            const Icon = rule.icon;
            return (
              <div key={rule.title} className="rounded-xl border border-white/[0.07] bg-white/[0.025] p-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-cream-100">
                  <Icon size={14} className="text-gold-400" />
                  {rule.title}
                </div>
                <p className="mt-1.5 text-[11px] leading-relaxed text-slate-400">{rule.body}</p>
              </div>
            );
          })}
        </div>

        {game ? (
          <div>
            <h3 className="mb-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">House rules in this game</h3>
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              {[
                ["Free Parking pot", game.settings.houseRules.freeParkingPot],
                ["Double GO bonus", game.settings.houseRules.doubleGo],
                ["Auctions on decline", game.settings.houseRules.auctions],
                ["Limited building supply", game.settings.houseRules.limitedBuildingSupply],
              ].map(([label, enabled]) => (
                <div key={String(label)} className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-black/15 px-2.5 py-1.5">
                  <span className="text-slate-400">{label}</span>
                  <span className={enabled ? "text-emerald-300" : "text-slate-600"}>{enabled ? "On" : "Off"}</span>
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </Modal>
  );
}
