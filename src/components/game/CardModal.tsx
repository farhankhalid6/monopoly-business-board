"use client";

import { motion } from "framer-motion";
import { Sparkles } from "lucide-react";
import { useGameStore } from "@/store/gameStore";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";

export function CardModal() {
  const card = useGameStore((state) => state.cardReveal);
  const dismiss = useGameStore((state) => state.dismissCard);
  const isChance = card?.deck === "chance";

  return (
    <Modal
      open={Boolean(card)}
      onClose={dismiss}
      title={isChance ? "Chance" : "Community Chest"}
      subtitle="A card has been drawn"
      size="sm"
      footer={
        <Button variant="primary" size="md" className="w-full" onClick={dismiss}>
          Continue
        </Button>
      }
    >
      {card ? (
        <motion.div
          initial={{ rotateY: 85, opacity: 0 }}
          animate={{ rotateY: 0, opacity: 1 }}
          transition={{ type: "spring", stiffness: 180, damping: 20 }}
          className={`relative overflow-hidden rounded-xl border p-5 text-center ${
            isChance
              ? "border-gold-500/35 bg-gradient-to-b from-[#1b2a46] to-[#0b1526]"
              : "border-gold-500/35 bg-gradient-to-b from-[#3c2f15] to-[#171105]"
          }`}
        >
          <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 font-display text-[120px] leading-none text-gold-400/[0.06]">
            {isChance ? "?" : "✦"}
          </div>
          <div className="relative">
            <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full border border-gold-500/30 bg-gold-500/10">
              <Sparkles size={18} className="text-gold-300" />
            </div>
            <h3 className="mt-3 font-display text-2xl text-cream-50">{card.title}</h3>
            <div className="gold-rule mx-auto mt-2 h-px w-24" />
            <p className="mt-3 text-sm leading-relaxed text-slate-300">{card.description}</p>
            <div className="mt-4 text-[9px] uppercase tracking-[0.24em] text-gold-400/60">
              {isChance ? "Chance" : "Community Chest"}
            </div>
          </div>
        </motion.div>
      ) : null}
    </Modal>
  );
}
