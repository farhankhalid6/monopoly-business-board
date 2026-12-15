"use client";

import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, CheckCircle2, Info, X } from "lucide-react";
import { useGameStore } from "@/store/gameStore";

export function Toasts() {
  const toast = useGameStore((state) => state.toast);
  const dismiss = useGameStore((state) => state.dismissToast);

  const Icon = toast?.tone === "error" ? AlertTriangle : toast?.tone === "success" ? CheckCircle2 : Info;
  const tone =
    toast?.tone === "error"
      ? "border-rose-400/25 bg-rose-950/80 text-rose-100"
      : toast?.tone === "success"
        ? "border-emerald-400/25 bg-emerald-950/80 text-emerald-100"
        : "border-gold-500/25 bg-ink-900/90 text-cream-100";

  return (
    <div className="pointer-events-none fixed inset-x-0 top-3 z-[100] flex justify-center px-3 sm:top-5">
      <AnimatePresence>
        {toast ? (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: -12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            className={`pointer-events-auto flex max-w-md items-start gap-2 rounded-xl border px-3.5 py-2.5 shadow-2xl backdrop-blur-md ${tone}`}
          >
            <Icon size={15} className="mt-0.5 shrink-0 opacity-80" />
            <p className="text-xs leading-relaxed">{toast.message}</p>
            <button type="button" onClick={() => dismiss(toast.id)} className="ml-1 rounded p-0.5 opacity-50 hover:opacity-100" aria-label="Dismiss">
              <X size={13} />
            </button>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
