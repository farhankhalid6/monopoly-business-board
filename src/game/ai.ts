import { getTile, isOwnable } from "./board";
import { calculateRent, groupHasBuildings, unmortgageCost, ownsFullGroup } from "./engine";
import {
  activePlayers,
  canBuildHouse,
  canMortgage,
  canSellHouse,
  canUnmortgage,
  currentPlayer,
  playerById,
} from "./selectors";
import type { AIDifficulty, GameAction, GameState, Player, Tile } from "./types";

interface DifficultyProfile {
  reserve: number;
  buyChance: number;
  buildChance: number;
  auctionAggression: number;
  tradeThreshold: number;
}

const PROFILES: Record<AIDifficulty, DifficultyProfile> = {
  easy: { reserve: 20, buyChance: 0.72, buildChance: 0.3, auctionAggression: 0.55, tradeThreshold: 0.9 },
  medium: { reserve: 140, buyChance: 0.94, buildChance: 0.82, auctionAggression: 0.82, tradeThreshold: 1.02 },
  hard: { reserve: 260, buyChance: 1, buildChance: 1, auctionAggression: 1, tradeThreshold: 1.12 },
};

function profileFor(player: Player): DifficultyProfile {
  return PROFILES[player.difficulty ?? "medium"];
}

function ownedCountInGroup(state: GameState, playerId: string, tile: Tile): number {
  if (!tile.color) return 0;
  const group = tile.color === "railroad" ? [5, 15, 25, 35] : tile.color === "utility" ? [12, 28] : [];
  const indices = group.length ? group : getGroupIndices(tile);
  return indices.filter((index) => state.owners[index] === playerId).length;
}

function getGroupIndices(tile: Tile): number[] {
  const map: Record<string, number[]> = {
    brown: [1, 3],
    lightblue: [6, 8, 9],
    pink: [11, 13, 14],
    orange: [16, 18, 19],
    red: [21, 23, 24],
    yellow: [26, 27, 29],
    green: [31, 32, 34],
    darkblue: [37, 39],
    railroad: [5, 15, 25, 35],
    utility: [12, 28],
  };
  return tile.color ? map[tile.color] ?? [] : [];
}

function strategicValue(state: GameState, playerId: string, tileIndex: number): number {
  const tile = getTile(tileIndex);
  const base = tile.price ?? 0;
  if (tile.type === "property" && tile.color) {
    const group = getGroupIndices(tile);
    const owned = group.filter((index) => state.owners[index] === playerId).length;
    const missing = group.length - owned;
    let value = base;
    if (missing === 1) value += base * 0.9;
    else if (missing === 0) value += base * 2.2;
    else if (missing === 2) value += base * 0.25;
    const rent = calculateRent(state, tileIndex, 7);
    value += Math.min(rent * 2, base * 0.8);
    return value;
  }
  if (tile.type === "railroad") {
    return base + ownedCountInGroup(state, playerId, tile) * 60;
  }
  if (tile.type === "utility") return base + 30;
  return base;
}

function wantsToBuy(state: GameState, player: Player, tileIndex: number): boolean {
  const tile = getTile(tileIndex);
  if (!isOwnable(tile)) return false;
  const price = tile.price ?? 0;
  if (player.cash < price) return false;
  const profile = profileFor(player);
  const group = tile.type === "property" ? getGroupIndices(tile) : [];
  const owned = group.filter((index) => state.owners[index] === player.id).length;
  const completesSet = group.length > 0 && owned === group.length - 1;
  const cashAfter = player.cash - price;

  if (completesSet) return cashAfter >= 0;
  if (cashAfter < profile.reserve) return false;
  if (tile.type === "railroad" || tile.type === "utility") return true;
  const strategic = strategicValue(state, player.id, tileIndex);
  if (strategic >= price * 1.25) return true;
  return Math.random() < profile.buyChance;
}

function chooseBuy(state: GameState, player: Player): GameAction | null {
  if (state.pendingBuy === null) return null;
  if (wantsToBuy(state, player, state.pendingBuy)) return { type: "BUY_PROPERTY" };
  return { type: "DECLINE_PROPERTY" };
}

function chooseAuctionAction(state: GameState, player: Player): GameAction | null {
  const auction = state.auction;
  if (!auction || auction.currentBidderId !== player.id) return null;
  const profile = profileFor(player);
  const minBid = auction.highBid === 0 ? 10 : auction.highBid + auction.minIncrement;
  const tile = getTile(auction.tileIndex);
  const value = strategicValue(state, player.id, auction.tileIndex);
  const group = tile.type === "property" ? getGroupIndices(tile) : [];
  const owned = group.filter((index) => state.owners[index] === player.id).length;
  const completesSet = group.length > 0 && owned === group.length - 1;
  const ceiling = Math.min(
    player.cash - Math.max(0, profile.reserve * (completesSet ? 0.2 : 1)),
    value * (completesSet ? 1.7 : 1.15),
  );

  if (minBid > player.cash) return { type: "PASS_BID" };
  if (minBid <= ceiling && Math.random() < profile.auctionAggression) {
    return { type: "PLACE_BID", amount: minBid };
  }
  if (auction.highBidderId === player.id) {
    // The engine prevents the current high bidder from passing; raise once if still affordable.
    if (minBid <= ceiling) return { type: "PLACE_BID", amount: minBid };
    return null;
  }
  return { type: "PASS_BID" };
}

function chooseJailAction(state: GameState, player: Player): GameAction {
  const profile = profileFor(player);
  const lateGame = state.turn > 24;
  if (player.getOutOfJailCards.length > 0) {
    if (player.jailTurns >= 1 || lateGame || player.cash < 120) return { type: "USE_JAIL_CARD" };
    return { type: "ROLL_DICE" };
  }
  if (player.cash > 180 + profile.reserve && (player.jailTurns >= 1 || lateGame)) {
    return { type: "PAY_JAIL_FINE" };
  }
  return { type: "ROLL_DICE" };
}

function chooseBuildAction(state: GameState, player: Player): GameAction | null {
  const profile = profileFor(player);
  if (Math.random() > profile.buildChance) return null;

  const candidates = state.owners
    .map((owner, index) => (owner === player.id ? index : -1))
    .filter((index) => index >= 0 && state.houses[index] < 5);
  let best: { index: number; score: number } | null = null;
  for (const index of candidates) {
    const check = canBuildHouse(state, player.id, index);
    if (!check.ok) continue;
    const tile = getTile(index);
    const level = state.houses[index];
    const rentNow = calculateRent(state, index, 7);
    const nextRent = tile.rent ? tile.rent[Math.min(level + 1, 5)] : rentNow;
    const score = (nextRent - rentNow) / Math.max(1, tile.houseCost ?? 1) + (level === 4 ? 1 : 0);
    if (!best || score > best.score) best = { index, score };
  }
  if (!best) return null;
  const tile = getTile(best.index);
  const cost = tile.houseCost ?? 0;
  if (player.cash - cost < profile.reserve) return null;
  return { type: "BUILD_HOUSE", tileIndex: best.index };
}

function chooseUnmortgageAction(state: GameState, player: Player): GameAction | null {
  const profile = profileFor(player);
  const candidates = state.owners
    .map((owner, index) => (owner === player.id && state.mortgaged[index] ? index : -1))
    .filter((index) => index >= 0);
  for (const index of candidates) {
    const cost = unmortgageCost(index);
    if (player.cash - cost > profile.reserve + 120) {
      const check = canUnmortgage(state, player.id, index);
      if (check.ok) return { type: "UNMORTGAGE", tileIndex: index };
    }
  }
  return null;
}

function hasProposedTradeThisTurn(state: GameState, playerId: string): boolean {
  return state.log.some(
    (entry) =>
      entry.turn === state.turn &&
      entry.type === "trade-propose" &&
      entry.playerId === playerId,
  );
}

function chooseTradeProposal(state: GameState, player: Player): GameAction | null {
  if (hasProposedTradeThisTurn(state, player.id)) return null;
  if (state.turn < 3) return null;
  const profile = profileFor(player);
  if (Math.random() > (player.difficulty === "hard" ? 0.8 : player.difficulty === "medium" ? 0.35 : 0.12)) {
    return null;
  }

  for (let index = 0; index < state.owners.length; index += 1) {
    const tile = getTile(index);
    if (tile.type !== "property" || !tile.color) continue;
    const ownerId = state.owners[index];
    if (!ownerId || ownerId === player.id) continue;
    if (groupHasBuildings(state, tile.color)) continue;
    const group = getGroupIndices(tile);
    const owned = group.filter((tileIndex) => state.owners[tileIndex] === player.id).length;
    if (owned !== group.length - 1) continue;
    const owner = playerById(state, ownerId);
    if (!owner || owner.bankrupt) continue;
    if (owner.isAI && owner.difficulty === "hard" && Math.random() < 0.5) continue;

    const price = tile.price ?? 0;
    const maxOffer = Math.min(
      player.cash - profile.reserve,
      Math.floor(price * (owner.isAI ? 1.6 : 1.9)),
    );
    if (maxOffer < Math.floor(price * 0.55)) continue;
    const offer = Math.max(1, maxOffer);
    return {
      type: "PROPOSE_TRADE",
      toId: owner.id,
      giveProperties: [],
      giveCash: offer,
      receiveProperties: [index],
      receiveCash: 0,
    };
  }
  return null;
}

function respondToTrade(state: GameState, player: Player): GameAction | null {
  const offer = state.pendingTrade;
  if (!offer || offer.toId !== player.id) return null;
  const profile = profileFor(player);
  let gain = offer.giveCash;
  let loss = offer.receiveCash;
  for (const index of offer.giveProperties) {
    gain += strategicValue(state, player.id, index);
    const tile = getTile(index);
    if (tile.type === "property" && tile.color) {
      const group = getGroupIndices(tile);
      const owned = group.filter((tileIndex) => state.owners[tileIndex] === player.id).length;
      if (owned === group.length - 1) gain += (tile.price ?? 0) * 1.2;
    }
  }
  for (const index of offer.receiveProperties) {
    loss += strategicValue(state, player.id, index);
    const tile = getTile(index);
    if (tile.type === "property" && tile.color) {
      const group = getGroupIndices(tile);
      const ownedByOther = group.filter((tileIndex) => state.owners[tileIndex] === offer.fromId).length;
      if (ownedByOther === group.length - 1) loss += (tile.price ?? 0) * 1.5;
    }
  }
  const cashAfter = player.cash - offer.receiveCash + offer.giveCash;
  const acceptable = gain > loss * profile.tradeThreshold && cashAfter >= profile.reserve * 0.6;
  const randomFactor = player.difficulty === "easy" ? Math.random() * 0.25 : 0;
  const accept = acceptable && Math.random() > randomFactor;
  return { type: "RESPOND_TRADE", accept };
}

function chooseDebtAction(state: GameState, player: Player): GameAction {
  const debt = state.pendingDebt;
  if (!debt) return { type: "END_TURN" };
  if (player.cash >= debt.total) return { type: "PAY_DEBT" };

  // Sell buildings first, then mortgage the least useful holdings.
  const sellable = state.owners
    .map((owner, index) => (owner === player.id && state.houses[index] > 0 ? index : -1))
    .filter((index) => index >= 0)
    .sort((a, b) => (getTile(a).price ?? 0) - (getTile(b).price ?? 0));
  for (const index of sellable) {
    if (canSellHouse(state, player.id, index).ok) return { type: "SELL_HOUSE", tileIndex: index };
  }
  const mortgageable = state.owners
    .map((owner, index) => (owner === player.id && !state.mortgaged[index] ? index : -1))
    .filter((index) => index >= 0)
    .sort((a, b) => strategicValue(state, player.id, a) - strategicValue(state, player.id, b));
  for (const index of mortgageable) {
    if (canMortgage(state, player.id, index).ok) return { type: "MORTGAGE", tileIndex: index };
  }
  return { type: "DECLARE_BANKRUPTCY" };
}

export function decideAI(state: GameState, playerId: string): GameAction | null {
  const player = playerById(state, playerId);
  if (!player || player.bankrupt || state.phase === "game-over") return null;

  if (state.phase === "awaiting-trade") {
    return respondToTrade(state, player);
  }

  if (state.phase === "auction") {
    return chooseAuctionAction(state, player);
  }

  if (state.pendingDebt?.debtorId === player.id) {
    return chooseDebtAction(state, player);
  }

  if (currentPlayer(state).id !== player.id) return null;

  switch (state.phase) {
    case "awaiting-buy":
      return chooseBuy(state, player);
    case "awaiting-debt":
      return chooseDebtAction(state, player);
    case "awaiting-roll": {
      if (player.inJail) return chooseJailAction(state, player);
      const unmortgage = chooseUnmortgageAction(state, player);
      if (unmortgage) return unmortgage;
      const build = chooseBuildAction(state, player);
      if (build) return build;
      const trade = chooseTradeProposal(state, player);
      if (trade) return trade;
      return { type: "ROLL_DICE" };
    }
    case "awaiting-end-turn": {
      const unmortgage = chooseUnmortgageAction(state, player);
      if (unmortgage) return unmortgage;
      const build = chooseBuildAction(state, player);
      if (build) return build;
      const trade = chooseTradeProposal(state, player);
      if (trade) return trade;
      return { type: "END_TURN" };
    }
    default:
      return null;
  }
}

export function aiPersonalityLabel(player: Player): string {
  if (!player.isAI) return "";
  const difficulty = player.difficulty ?? "medium";
  return difficulty.charAt(0).toUpperCase() + difficulty.slice(1);
}
