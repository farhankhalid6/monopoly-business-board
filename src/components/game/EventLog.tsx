"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowLeftRight,
  Banknote,
  Building2,
  CircleDollarSign,
  Clock3,
  Dices,
  FileText,
  Gavel,
  Landmark,
  Lock,
  ScrollText,
  Skull,
  Sparkles,
  TrainFront,
  Wallet,
} from "lucide-react";
import type { GameLogEntry, GameState, LogType } from "@/game/types";
import { formatMoney, cn } from "@/lib/utils";

const ICONS: Partial<Record<LogType, typeof Dices>> = {
  system: FileText,
  turn: Clock3,
  roll: Dices,
  move: TrainFront,
  buy: Building2,
  rent: Banknote,
  tax: Landmark,
  card: Sparkles,
  jail: Lock,
  "jail-escape": ScrollText,
  build: Building2,
  "sell-house": Building2,
  mortgage: CircleDollarSign,
  unmortgage: Wallet,
  "auction-win": Gavel,
  "auction-start": Gavel,
  "auction-bid": Gavel,
  "auction-pass": Gavel,
  "trade-accept": ArrowLeftRight,
  "trade-propose": ArrowLeftRight,
  bankrupt: Skull,
  "debt-paid": Wallet,
  "free-parking": CircleDollarSign,
  "game-over": Sparkles,
};

const TRANSACTION_TYPES = new Set<LogType>([
  "buy",
  "rent",
  "tax",
  "auction-win",
  "build",
  "sell-house",
  "mortgage",
  "unmortgage",
  "trade-accept",
  "debt-paid",
  "bankrupt",
  "card",
  "free-parking",
]);

function toneFor(entry: GameLogEntry): string {
  switch (entry.type) {
    case "rent":
    case "tax":
    case "buy":
    case "build":
    case "auction-win":
    case "mortgage":
    case "sell-house":
    case "debt-paid":
      return "text-rose-300";
    case "unmortgage":
    case "free-parking":
      return "text-emerald-300";
    case "bankrupt":
      return "text-rose-400";
    case "jail":
      return "text-amber-300";
    case "jail-escape":
      return "text-emerald-300";
    case "trade-accept":
      return "text-sky-300";
    case "card":
      return (entry.amount ?? 0) >= 0 ? "text-emerald-300" : "text-rose-300";
    case "game-over":
      return "text-gold-300";
    default:
      return "text-slate-300";
  }
}

function amountFor(entry: GameLogEntry): string | null {
  if (!entry.amount || !TRANSACTION_TYPES.has(entry.type)) return null;
  if (entry.type === "rent" || entry.type === "tax" || entry.type === "buy" || entry.type === "build") {
    return `-${formatMoney(Math.abs(entry.amount))}`;
  }
  return `${entry.amount > 0 ? "+" : ""}${formatMoney(entry.amount)}`;
}

export function EventLog({ game }: { game: GameState }) {
  const [tab, setTab] = useState<"log" | "money">("log");
  const scrollerRef = useRef<HTMLDivElement>(null);
  const entries = tab === "log" ? game.log : game.log.filter((entry) => TRANSACTION_TYPES.has(entry.type));

  useEffect(() => {
    const element = scrollerRef.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [game.log.length, tab]);

  return (
    <div className="panel flex min-h-0 flex-col rounded-2xl">
      <div className="flex items-center justify-between border-b border-white/[0.07] px-3 py-2.5">
        <div className="flex items-center gap-2">
          <FileText size={14} className="text-gold-400" />
          <h2 className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-400">Game feed</h2>
        </div>
        <div className="flex rounded-lg border border-white/10 bg-black/20 p-0.5">
          <button
            type="button"
            onClick={() => setTab("log")}
            className={cn(
              "rounded-md px-2 py-1 text-[9px] font-semibold uppercase tracking-[0.1em] transition",
              tab === "log" ? "bg-gold-500/15 text-gold-300" : "text-slate-500 hover:text-slate-300",
            )}
          >
            All
          </button>
          <button
            type="button"
            onClick={() => setTab("money")}
            className={cn(
              "rounded-md px-2 py-1 text-[9px] font-semibold uppercase tracking-[0.1em] transition",
              tab === "money" ? "bg-gold-500/15 text-gold-300" : "text-slate-500 hover:text-slate-300",
            )}
          >
            Money
          </button>
        </div>
      </div>

      <div ref={scrollerRef} className="min-h-0 flex-1 overflow-y-auto px-2 py-2 min-[1180px]:max-h-[calc(100vh-29rem)]">
        <div className="space-y-0.5">
          {entries.length === 0 ? (
            <div className="px-2 py-6 text-center text-xs text-slate-500">No entries yet.</div>
          ) : null}
          {entries.slice(-80).map((entry) => {
            const Icon = ICONS[entry.type] ?? FileText;
            const amount = amountFor(entry);
            return (
              <div
                key={entry.id}
                className="flex items-start gap-2 rounded-lg px-1.5 py-1.5 transition-colors hover:bg-white/[0.035]"
              >
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-white/[0.07] bg-white/[0.03]">
                  <Icon size={10} className="text-slate-400" />
                </span>
                <p className="min-w-0 flex-1 text-[11px] leading-relaxed text-slate-400">
                  <span className={cn("mr-1 font-mono text-[8px]", "text-slate-600")}>T{entry.turn}</span>
                  <span className={toneFor(entry)}>{entry.message}</span>
                </p>
                {amount ? (
                  <span className={cn("shrink-0 font-mono text-[10px] font-semibold", toneFor(entry))}>{amount}</span>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
