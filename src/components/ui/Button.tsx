"use client";

import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "success" | "outline";
type Size = "sm" | "md" | "lg" | "icon";

const variants: Record<Variant, string> = {
  primary:
    "bg-gradient-to-b from-gold-300 to-gold-500 text-ink-950 shadow-[0_8px_24px_-8px_rgba(212,175,55,.65)] hover:from-gold-300 hover:to-gold-400 active:translate-y-px",
  secondary:
    "bg-white/[0.07] text-slate-100 border border-white/10 hover:bg-white/[0.12] active:translate-y-px",
  ghost: "text-slate-300 hover:bg-white/[0.06] hover:text-white",
  danger:
    "bg-gradient-to-b from-rose-500 to-rose-700 text-white shadow-[0_8px_24px_-10px_rgba(244,63,94,.6)] hover:brightness-105 active:translate-y-px",
  success:
    "bg-gradient-to-b from-emerald-500 to-emerald-700 text-white shadow-[0_8px_24px_-10px_rgba(16,185,129,.55)] hover:brightness-105 active:translate-y-px",
  outline:
    "border border-gold-500/40 text-gold-300 hover:bg-gold-500/10 hover:text-gold-200 active:translate-y-px",
};

const sizes: Record<Size, string> = {
  sm: "h-8 px-3 text-[11px] gap-1.5 rounded-lg",
  md: "h-10 px-4 text-sm gap-2 rounded-xl",
  lg: "h-12 px-6 text-sm gap-2.5 rounded-xl",
  icon: "h-9 w-9 rounded-lg",
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  icon?: ReactNode;
  loading?: boolean;
}

export function Button({
  className,
  variant = "secondary",
  size = "md",
  icon,
  loading,
  children,
  disabled,
  ...props
}: ButtonProps) {
  return (
    <button
      className={cn(
        "inline-flex select-none items-center justify-center font-medium transition-colors disabled:pointer-events-none disabled:opacity-40",
        variants[variant],
        sizes[size],
        className,
      )}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? (
        <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
      ) : (
        icon
      )}
      {children}
    </button>
  );
}
