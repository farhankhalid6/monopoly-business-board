import { getTile, groupTiles, isOwnable, RAILROADS } from "./board";
import { calculateRent, mortgageValue, ownsFullGroup, unmortgageCost } from "./engine";
import type { GamePhase, GameState, Player, Tile } from "./types";

export function playerById(state: GameState, playerId: string): Player | undefined {
  return state.players.find((player) => player.id === playerId);
}

export function currentPlayer(state: GameState): Player {
  return state.players[state.currentPlayerIndex];
}

export function activePlayers(state: GameState): Player[] {
  return state.players.filter((player) => !player.bankrupt);
}

export function isPlayersTurn(state: GameState, playerId: string): boolean {
  return !state.players.find((player) => player.id === playerId)?.bankrupt && currentPlayer(state).id === playerId;
}

export function ownedTiles(state: GameState, playerId: string): Tile[] {
  return state.owners
    .map((owner, index) => (owner === playerId ? getTile(index, state.settings.boardId) : null))
    .filter((tile): tile is Tile => tile !== null);
}

export function netWorth(state: GameState, playerId: string): number {
  const player = playerById(state, playerId);
  if (!player) return 0;
  let total = player.cash;
  for (let index = 0; index < state.owners.length; index += 1) {
    if (state.owners[index] !== playerId) continue;
    const tile = getTile(index, state.settings.boardId);
    total += tile.price ?? 0;
    const level = state.houses[index];
    if (level > 0) {
      total += (tile.houseCost ?? 0) * level;
    }
    if (state.mortgaged[index]) total -= Math.floor((tile.price ?? 0) / 2);
  }
  return total;
}

export function playerRankings(state: GameState): Array<{ player: Player; worth: number }> {
  return state.players
    .filter((player) => !player.bankrupt)
    .map((player) => ({ player, worth: netWorth(state, player.id) }))
    .sort((a, b) => b.worth - a.worth);
}

export function groupProgress(
  state: GameState,
  playerId: string,
  tile: Tile,
): { owned: number; total: number; complete: boolean } {
  const group = groupTiles(tile.color);
  const owned = group.filter((index) => state.owners[index] === playerId).length;
  return { owned, total: group.length, complete: group.length > 0 && owned === group.length };
}

export function rentPreview(state: GameState, tileIndex: number, diceTotal = 7): number {
  return calculateRent(state, tileIndex, diceTotal);
}

export function rentLabel(state: GameState, tile: Tile, diceTotal = 7): string {
  if (!isOwnable(tile)) return "";
  const ownerId = state.owners[tile.index];
  if (ownerId && state.mortgaged[tile.index]) return "Mortgaged · no rent";

  if (tile.type === "property" && tile.rent) {
    const level = state.houses[tile.index];
    if (level >= 5) return `Hotel · $${tile.rent[5]}`;
    if (level > 0) return `${level} house${level > 1 ? "s" : ""} · $${tile.rent[level]}`;
    if (ownerId && ownsFullGroup(state, ownerId, tile.color)) return `Monopoly · $${tile.rent[0] * 2}`;
    return `$${tile.rent[0]}`;
  }
  if (tile.type === "railroad") {
    const count = ownerId ? RAILROADS.filter((index) => state.owners[index] === ownerId).length : 1;
    return `$${25 * Math.pow(2, Math.max(0, count - 1))}`;
  }
  return `$${diceTotal * 4}`;
}

export function canBuildHouse(
  state: GameState,
  playerId: string,
  tileIndex: number,
  phase: GamePhase = state.phase,
): { ok: boolean; reason?: string } {
  if (phase !== "awaiting-roll" && phase !== "awaiting-end-turn") return { ok: false, reason: "Not your action phase." };
  const tile = getTile(tileIndex, state.settings.boardId);
  if (tile.type !== "property" || !tile.rent || !tile.houseCost) return { ok: false, reason: "Not developable." };
  if (state.owners[tileIndex] !== playerId) return { ok: false, reason: "You don't own this." };
  if (!ownsFullGroup(state, playerId, tile.color)) return { ok: false, reason: "Complete the color group first." };
  if (groupTiles(tile.color).some((index) => state.mortgaged[index])) return { ok: false, reason: "Unmortgage the group first." };
  const level = state.houses[tileIndex];
  if (level >= 5) return { ok: false, reason: "Hotel already built." };
  const group = groupTiles(tile.color);
  const minLevel = Math.min(...group.map((index) => state.houses[index]));
  if (level !== minLevel) return { ok: false, reason: "Build evenly across the group." };
  const player = playerById(state, playerId);
  if (!player || player.cash < tile.houseCost) return { ok: false, reason: "Not enough cash." };
  if (level === 4) {
    if (state.hotelsRemaining <= 0) return { ok: false, reason: "No hotels left in the bank." };
    if (state.settings.houseRules.limitedBuildingSupply && state.housesRemaining < 4) {
      return { ok: false, reason: "Not enough houses to exchange." };
    }
  } else if (state.settings.houseRules.limitedBuildingSupply && state.housesRemaining <= 0) {
    return { ok: false, reason: "No houses left in the bank." };
  }
  return { ok: true };
}

export function canSellHouse(
  state: GameState,
  playerId: string,
  tileIndex: number,
  phase: GamePhase = state.phase,
): { ok: boolean; reason?: string } {
  if (phase !== "awaiting-roll" && phase !== "awaiting-end-turn" && phase !== "awaiting-debt") {
    return { ok: false, reason: "Not your action phase." };
  }
  const tile = getTile(tileIndex, state.settings.boardId);
  if (tile.type !== "property") return { ok: false, reason: "Not developable." };
  if (state.owners[tileIndex] !== playerId) return { ok: false, reason: "You don't own this." };
  const level = state.houses[tileIndex];
  if (level <= 0) return { ok: false, reason: "No buildings to sell." };
  const group = groupTiles(tile.color);
  const maxLevel = Math.max(...group.map((index) => state.houses[index]));
  if (level !== maxLevel) return { ok: false, reason: "Sell evenly across the group." };
  if (level >= 5 && state.settings.houseRules.limitedBuildingSupply && state.housesRemaining < 4) {
    return { ok: false, reason: "Bank needs four houses to break the hotel." };
  }
  return { ok: true };
}

export function canMortgage(
  state: GameState,
  playerId: string,
  tileIndex: number,
  phase: GamePhase = state.phase,
): { ok: boolean; reason?: string } {
  if (phase !== "awaiting-roll" && phase !== "awaiting-end-turn" && phase !== "awaiting-debt") {
    return { ok: false, reason: "Not your action phase." };
  }
  const tile = getTile(tileIndex, state.settings.boardId);
  if (!isOwnable(tile)) return { ok: false, reason: "Not mortgageable." };
  if (state.owners[tileIndex] !== playerId) return { ok: false, reason: "You don't own this." };
  if (state.mortgaged[tileIndex]) return { ok: false, reason: "Already mortgaged." };
  if (groupTiles(tile.color).some((index) => state.houses[index] > 0)) {
    return { ok: false, reason: "Sell buildings in this group first." };
  }
  return { ok: true };
}

export function canUnmortgage(
  state: GameState,
  playerId: string,
  tileIndex: number,
  phase: GamePhase = state.phase,
): { ok: boolean; reason?: string } {
  if (phase !== "awaiting-roll" && phase !== "awaiting-end-turn") return { ok: false, reason: "Not your action phase." };
  const tile = getTile(tileIndex, state.settings.boardId);
  if (state.owners[tileIndex] !== playerId) return { ok: false, reason: "You don't own this." };
  if (!state.mortgaged[tileIndex]) return { ok: false, reason: "Not mortgaged." };
  const player = playerById(state, playerId);
  if (!player || player.cash < unmortgageCost(tileIndex)) return { ok: false, reason: "Not enough cash." };
  return { ok: true };
}

export function businessValue(tile: Tile): number {
  return tile.price ?? 0;
}

export { mortgageValue, unmortgageCost };
