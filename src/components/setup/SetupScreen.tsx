"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Dices, Globe, LogIn, Plus, Sparkles, Wifi, WifiOff } from "lucide-react";
import { useState } from "react";
import { PLAYER_COLORS, TOKENS, BOARD_PRESETS } from "@/game/board";
import type { GameSettings, TokenId } from "@/game/types";
import { cn, formatMoney } from "@/lib/utils";
import { useGameStore } from "@/store/gameStore";
import { Button } from "@/components/ui/Button";
import { TokenGlyph } from "@/components/ui/TokenIcon";
import { OnlineLobby } from "@/components/online/OnlineLobby";

const TOKEN_POOL: TokenId[] = TOKENS.map((token) => token.id);

function TokenPicker({
  value,
  used,
  onSelect,
}: {
  value: TokenId;
  used: TokenId[];
  onSelect: (token: TokenId) => void;
}) {
  const [open, setOpen] = useState(false);
  const current = TOKENS.find((token) => token.id === value);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex h-10 items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-2.5 text-cream-50 transition hover:border-gold-500/30 hover:bg-white/[0.07]"
        aria-label="Choose token"
      >
        <TokenGlyph token={value} size={15} className="text-cream-100" />
        <span className="hidden text-[11px] text-slate-300 sm:inline">{current?.name}</span>
      </button>
      <AnimatePresence>
        {open ? (
          <>
            <button type="button" className="fixed inset-0 z-40" aria-label="Close" onClick={() => setOpen(false)} />
            <motion.div
              initial={{ opacity: 0, y: 6, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 6, scale: 0.96 }}
              className="absolute right-0 top-full z-50 mt-2 grid w-[260px] grid-cols-4 gap-1.5 rounded-2xl border border-white/10 bg-[#121b2a]/95 p-2 shadow-2xl backdrop-blur-xl"
            >
              {TOKENS.map((token) => {
                const taken = used.includes(token.id) && token.id !== value;
                return (
                  <button
                    key={token.id}
                    type="button"
                    disabled={taken}
                    onClick={() => {
                      onSelect(token.id);
                      setOpen(false);
                    }}
                    title={token.name}
                    className={cn(
                      "flex flex-col items-center gap-1 rounded-xl border px-1 py-2 transition",
                      token.id === value
                        ? "border-gold-500/45 bg-gold-500/10 text-gold-200"
                        : "border-white/[0.06] bg-white/[0.03] text-slate-300 hover:border-white/15 hover:bg-white/[0.07]",
                      taken && "cursor-not-allowed opacity-25",
                    )}
                  >
                    <TokenGlyph token={token.id} size={17} />
                    <span className="text-[8px] leading-none">{token.name}</span>
                  </button>
                );
              })}
            </motion.div>
          </>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

export function SetupScreen() {
  const online = useGameStore((state) => state.online);
  const createRoom = useGameStore((state) => state.createRoom);
  const joinRoom = useGameStore((state) => state.joinRoom);
  const notify = useGameStore((state) => state.notify);

  const [name, setName] = useState("Player");
  const [token, setToken] = useState<TokenId>("car");
  const [roomCode, setRoomCode] = useState("");
  const [startingCash, setStartingCash] = useState(1500);
  const [boardId, setBoardId] = useState<GameSettings["boardId"]>("classic");
  const [houseRules, setHouseRules] = useState<GameSettings["houseRules"]>({
    freeParkingPot: true,
    doubleGo: false,
    auctions: true,
    limitedBuildingSupply: true,
  });

  const settings: GameSettings = { startingCash, houseRules, maxPlayers: 6, boardId };

  const beginCreate = () => {
    if (!name.trim()) return notify("Enter your name.", "error");
    createRoom(name.trim(), token);
  };
  const beginJoin = () => {
    if (!name.trim()) return notify("Enter your name.", "error");
    if (roomCode.trim().length < 5) return notify("Enter a room code.", "error");
    joinRoom(roomCode.trim().toUpperCase(), name.trim(), token);
  };

  return (
    <div className="relative min-h-screen overflow-hidden px-4 py-6 sm:px-6 sm:py-10">
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute left-1/2 top-[-10%] h-[520px] w-[900px] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse,rgba(45,90,140,.28),transparent_65%)]" />
        <div className="absolute bottom-[-10%] right-[-5%] h-[420px] w-[520px] rounded-full bg-[radial-gradient(ellipse,rgba(140,105,35,.18),transparent_65%)]" />
      </div>

      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 lg:flex-row lg:items-start">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="flex-1 pt-2 lg:pt-8">
          <div className="inline-flex items-center gap-2 rounded-full border border-gold-500/20 bg-gold-500/[0.06] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.22em] text-gold-300">
            <Globe size={12} />
            Online business board game
          </div>
          <h1 className="mt-5 font-display text-5xl font-bold tracking-[0.04em] text-cream-50 sm:text-7xl">
            Own the
            <span className="block text-gold-300">board.</span>
          </h1>
          <p className="mt-4 max-w-xl text-sm leading-relaxed text-slate-300 sm:text-base">
            Buy businesses, collect rent, build your empire, and bankrupt your rivals. Create a private room, share the code, and play online.
          </p>

          <div className="mt-8 grid max-w-xl grid-cols-2 gap-3 sm:grid-cols-3">
            {[
              { label: "Players", value: "2–6 online" },
              { label: "Businesses", value: "22 brands" },
              { label: "Board", value: "40 spaces" },
            ].map((item) => (
              <div key={item.label} className="rounded-2xl border border-white/[0.08] bg-white/[0.03] px-4 py-3">
                <div className="text-[10px] uppercase tracking-[0.16em] text-slate-500">{item.label}</div>
                <div className="mt-1 text-sm font-semibold text-cream-100">{item.value}</div>
              </div>
            ))}
          </div>

          <div className="mt-8 hidden max-w-xl rounded-3xl border border-white/[0.08] bg-[#121b2a]/55 p-5 lg:block">
            <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-400">How it works</div>
            <ul className="mt-3 space-y-2 text-sm text-slate-300">
              <li>Host creates a room and gets a 5-letter code.</li>
              <li>Friends join from another browser/device using the code.</li>
              <li>The server runs the game rules, so turns stay fair and synced.</li>
            </ul>
          </div>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }} className="w-full lg:max-w-[560px]">
          <div className="panel rounded-3xl p-5 sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-gold-300">Online room</div>
                <h2 className="mt-2 font-display text-2xl font-bold text-cream-50">Set up your seat</h2>
                <p className="mt-1 text-sm text-slate-400">Pick a name and token, then host or join.</p>
              </div>
              <div className={cn("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em]", online.connected ? "border-emerald-400/20 bg-emerald-500/10 text-emerald-300" : "border-white/10 bg-white/[0.04] text-slate-400")}>
                {online.connected ? <Wifi size={11} /> : <WifiOff size={11} />}
                {online.connected ? "Server online" : "Offline"}
              </div>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-[1fr_auto]">
              <label className="block">
                <span className="mb-1.5 block text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400">Display name</span>
                <input
                  value={name}
                  maxLength={18}
                  onChange={(e) => setName(e.target.value)}
                  className="h-11 w-full rounded-xl border border-white/10 bg-black/25 px-3 text-sm text-cream-50 outline-none transition focus:border-gold-500/40"
                  placeholder="Your name"
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400">Token</span>
                <TokenPicker value={token} used={[]} onSelect={setToken} />
              </label>
            </div>

            {!online.room ? (
              <div className="mt-5 space-y-3">
                <div className="rounded-2xl border border-gold-500/20 bg-gold-500/[0.05] p-4">
                  <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-gold-300">
                    <Sparkles size={12} /> Host a room
                  </div>
                  <p className="mt-1.5 text-[12px] leading-relaxed text-slate-400">Create a private room and share the code. Up to six players can join.</p>
                  <Button variant="primary" className="mt-3 w-full" icon={<Plus size={14} />} loading={online.pending} onClick={beginCreate}>
                    Create room
                  </Button>
                </div>

                <div className="rounded-2xl border border-white/[0.08] bg-white/[0.025] p-4">
                  <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400">Join a room</div>
                  <div className="mt-2.5 flex gap-2">
                    <input
                      value={roomCode}
                      maxLength={6}
                      onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                      className="h-11 min-w-0 flex-1 rounded-xl border border-white/10 bg-black/25 px-3 font-mono text-base tracking-[0.3em] text-cream-50 outline-none transition focus:border-gold-500/40"
                      placeholder="CODE"
                    />
                    <Button variant="secondary" icon={<LogIn size={15} />} loading={online.pending} onClick={beginJoin}>
                      Join
                    </Button>
                  </div>
                  <p className="mt-1.5 text-[10px] text-slate-600">Codes are five letters, shared by the host.</p>
                </div>

                <details className="rounded-2xl border border-white/[0.07] bg-white/[0.02] px-4 py-3">
                  <summary className="cursor-pointer list-none text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">Board &amp; game options</summary>
                  <div className="mt-3 space-y-3">
                    <label className="block">
                      <span className="mb-1.5 block text-[10px] uppercase tracking-[0.14em] text-slate-500">Board</span>
                      <select value={boardId} onChange={(e) => setBoardId(e.target.value as GameSettings["boardId"])} className="h-10 w-full rounded-xl border border-white/10 bg-black/25 px-3 text-sm text-cream-50 outline-none">
                        {BOARD_PRESETS.map((b) => <option key={b.id} value={b.id} className="bg-[#121b2a]">{b.name}</option>)}
                      </select>
                      <span className="mt-1 block text-[11px] text-slate-500">{BOARD_PRESETS.find((b) => b.id === boardId)?.description}</span>
                    </label>
                    <label className="block">
                      <span className="mb-1.5 block text-[10px] uppercase tracking-[0.14em] text-slate-500">Starting cash</span>
                      <select value={startingCash} onChange={(e) => setStartingCash(Number(e.target.value))} className="h-10 w-full rounded-xl border border-white/10 bg-black/25 px-3 text-sm text-cream-50 outline-none">
                        {[1000, 1500, 2000, 2500].map((v) => <option key={v} value={v} className="bg-[#121b2a]">{formatMoney(v)}</option>)}
                      </select>
                    </label>
                    {([
                      ["freeParkingPot", "Free Parking pot", "Fees collect in the center and go to whoever lands on Free Parking."],
                      ["doubleGo", "Double GO bonus", "Landing exactly on GO pays $400."],
                      ["auctions", "Auctions", "Declined businesses go to auction."],
                      ["limitedBuildingSupply", "Limited upgrades", "House/hotel supply is limited like the classic rules."],
                    ] as const).map(([key, label, hint]) => (
                      <label key={key} className="flex items-start gap-3 text-sm text-slate-300">
                        <input type="checkbox" checked={houseRules[key]} onChange={(e) => setHouseRules((s) => ({ ...s, [key]: e.target.checked }))} className="mt-1 accent-[#d4af37]" />
                        <span>
                          <span className="block text-cream-100">{label}</span>
                          <span className="block text-[11px] text-slate-500">{hint}</span>
                        </span>
                      </label>
                    ))}
                  </div>
                </details>

                {online.error ? <div className="rounded-xl border border-rose-400/20 bg-rose-500/10 px-3 py-2 text-[11px] text-rose-200">{online.error}</div> : null}
              </div>
            ) : (
              <div className="mt-5">
                <OnlineLobby settings={settings} />
              </div>
            )}
          </div>

          <p className="mt-3 px-2 text-center text-[10px] uppercase tracking-[0.14em] text-slate-600">
            <span className="inline-flex items-center gap-1.5"><Dices size={11} /> Server-authoritative online play</span>
          </p>
        </motion.div>
      </div>
    </div>
  );
}
