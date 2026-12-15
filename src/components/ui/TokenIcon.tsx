"use client";

import { Anchor, Bike, Car, Crown, Plane, Rocket, Ship, TrainFront, type LucideIcon } from "lucide-react";
import type { TokenId } from "@/game/types";
import { cn } from "@/lib/utils";

const TOKEN_ICONS: Record<TokenId, LucideIcon> = {
  car: Car,
  ship: Ship,
  plane: Plane,
  train: TrainFront,
  bike: Bike,
  rocket: Rocket,
  crown: Crown,
  anchor: Anchor,
};

export function TokenGlyph({
  token,
  className,
  color,
  size = 16,
}: {
  token: TokenId;
  className?: string;
  color?: string;
  size?: number;
}) {
  const Icon = TOKEN_ICONS[token] ?? Car;
  if (!color) {
    return <Icon size={size} className={className} strokeWidth={2.2} />;
  }
  return (
    <span
      className={cn(
        "inline-flex items-center justify-center rounded-full text-white shadow-sm ring-1 ring-white/30",
        className,
      )}
      style={{ backgroundColor: color }}
    >
      <Icon size={size} strokeWidth={2.2} />
    </span>
  );
}

export function tokenIcon(token: TokenId): LucideIcon {
  return TOKEN_ICONS[token] ?? Car;
}
