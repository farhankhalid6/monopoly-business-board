"use client";

import { motion } from "framer-motion";
import { useEffect, useMemo, useState } from "react";
import { cn } from "@/lib/utils";

const PIPS: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

const FACE_ROTATION: Record<number, { x: number; y: number }> = {
  1: { x: 0, y: 0 },
  2: { x: 0, y: 180 },
  3: { x: 0, y: -90 },
  4: { x: 0, y: 90 },
  5: { x: -90, y: 0 },
  6: { x: 90, y: 0 },
};

function Face({ value, className }: { value: number; className: string }) {
  const pips = PIPS[value] ?? [];
  return (
    <div className={cn("dice-face-3d", className)}>
      {Array.from({ length: 9 }).map((_, index) => (
        <span
          key={index}
          className={cn(
            "dice-pip h-[5px] w-[5px] self-center justify-self-center rounded-full bg-ink-900 sm:h-[6px] sm:w-[6px]",
            pips.includes(index) ? "opacity-100" : "opacity-0",
          )}
        />
      ))}
    </div>
  );
}

function Die3D({ value, rolling, delay = 0 }: { value: number; rolling?: boolean; delay?: number }) {
  const [spin, setSpin] = useState({ x: 0, y: 0 });
  const target = FACE_ROTATION[value] ?? FACE_ROTATION[1];

  useEffect(() => {
    if (rolling) {
      setSpin((s) => ({ x: s.x + 360 + Math.floor(Math.random() * 2) * 90, y: s.y + 360 + Math.floor(Math.random() * 2) * 90 }));
      return;
    }
    // Snap to the correct face with a few full turns for flair.
    setSpin((s) => {
      const baseX = Math.ceil(s.x / 360) * 360;
      const baseY = Math.ceil(s.y / 360) * 360;
      return { x: baseX + 720 + target.x, y: baseY + 720 + target.y };
    });
  }, [rolling, value, target.x, target.y]);

  return (
    <div className="dice-scene h-11 w-11 sm:h-14 sm:w-14" style={{ perspective: "500px" }}>
      <motion.div
        className="dice-cube relative h-full w-full"
        animate={{ rotateX: spin.x, rotateY: spin.y }}
        transition={{ duration: rolling ? 0.55 : 0.9, ease: rolling ? "linear" : [0.2, 0.8, 0.2, 1], delay }}
        style={{ transformStyle: "preserve-3d" }}
      >
        <Face value={1} className="dice-front" />
        <Face value={2} className="dice-back" />
        <Face value={3} className="dice-right" />
        <Face value={4} className="dice-left" />
        <Face value={5} className="dice-top" />
        <Face value={6} className="dice-bottom" />
      </motion.div>
    </div>
  );
}

export function Dice({
  value,
  rolling,
  onRoll,
  disabled,
}: {
  value: [number, number] | null;
  rolling?: boolean;
  onRoll?: () => void;
  disabled?: boolean;
}) {
  const [v1, v2] = value ?? [1, 1];
  const total = useMemo(() => (value ? value[0] + value[1] : null), [value]);

  return (
    <button
      type="button"
      onClick={onRoll}
      disabled={disabled || !onRoll}
      className={cn(
        "group relative flex items-center gap-4 rounded-2xl border px-4 py-3 transition",
        "border-gold-500/25 bg-gradient-to-b from-white/[0.08] to-black/20 shadow-lg",
        disabled || !onRoll ? "cursor-default opacity-95" : "cursor-pointer hover:-translate-y-0.5 hover:border-gold-400/40 hover:shadow-xl active:translate-y-0",
      )}
      aria-label="Roll dice"
      title={disabled || !onRoll ? "Dice" : "Roll the dice"}
    >
      <div className="flex items-center gap-3">
        <Die3D value={v1} rolling={rolling} />
        <Die3D value={v2} rolling={rolling} delay={0.04} />
      </div>
      <div className="flex flex-col items-start">
        <span className="text-[9px] font-semibold uppercase tracking-[0.2em] text-slate-400">
          {rolling ? "Rolling" : "Dice"}
        </span>
        <span className="font-display text-xl font-bold tracking-tight text-gold-300">
          {rolling ? "…" : total ?? "Roll"}
        </span>
      </div>
      {!disabled && onRoll ? (
        <span className="absolute -top-2 right-3 rounded-full border border-gold-500/30 bg-ink-850 px-2 py-0.5 text-[8px] font-bold uppercase tracking-[0.14em] text-gold-300 shadow">
          Roll
        </span>
      ) : null}
    </button>
  );
}
