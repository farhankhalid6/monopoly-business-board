import { BOARD, PLAYER_COLORS, getTile, groupTiles, isOwnable, RAILROADS } from "./board";
import { CHANCE_CARDS, COMMUNITY_CHEST_CARDS, getCard } from "./cards";
import { makeSeed, randomInt, shuffle } from "./rng";
import type {
  CardDeck,
  CardDefinition,
  DebtCreditor,
  GameAction,
  GameConfig,
  GameLogEntry,
  GamePhase,
  GameState,
  LogType,
  Player,
  PropertyColor,
  TradeOffer,
} from "./types";

export const STARTING_CASH = 1500;
export const GO_SALARY = 200;
export const JAIL_FINE = 50;
export const MAX_LOG_ENTRIES = 320;
export const MAX_HOUSES = 32;
export const MAX_HOTELS = 12;

type PostPhase = "awaiting-roll" | "awaiting-end-turn";

export class GameError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GameError";
  }
}

export function formatMoney(amount: number): string {
  const sign = amount < 0 ? "-" : "";
  return `${sign}$${Math.abs(Math.round(amount)).toLocaleString("en-US")}`;
}

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new GameError(message);
}

export function getPlayer(state: GameState, playerId: string): Player {
  const player = state.players.find((entry) => entry.id === playerId);
  assert(player, `Unknown player: ${playerId}`);
  return player;
}

export function currentPlayer(state: GameState): Player {
  return state.players[state.currentPlayerIndex];
}

export function activePlayers(state: GameState): Player[] {
  return state.players.filter((player) => !player.bankrupt);
}

export function isActive(player: Player): boolean {
  return !player.bankrupt;
}

function log(
  state: GameState,
  type: LogType,
  message: string,
  extra: Partial<Omit<GameLogEntry, "id" | "seq" | "turn" | "type" | "message" | "timestamp">> = {},
): void {
  const seq = state.logSeq++;
  const entry: GameLogEntry = {
    id: `log-${seq}`,
    seq,
    turn: state.turn,
    type,
    message,
    timestamp: Date.now(),
    ...extra,
  };
  state.log.push(entry);
  if (state.log.length > MAX_LOG_ENTRIES) {
    state.log = state.log.slice(-MAX_LOG_ENTRIES);
  }
}

function credit(state: GameState, playerId: string, amount: number): void {
  if (amount <= 0) return;
  const player = getPlayer(state, playerId);
  player.cash += amount;
}

function addToPot(state: GameState, amount: number): void {
  if (state.settings.houseRules.freeParkingPot) {
    state.freeParkingPot += amount;
  }
}

/**
 * Charge a player. If they cannot cover the total, the game pauses in a debt
 * state so they can mortgage/sell assets before paying or declaring bankruptcy.
 */
function chargePlayer(
  state: GameState,
  debtorId: string,
  creditors: DebtCreditor[],
  reason: string,
  resumePhase: PostPhase,
  resumeJailMove?: number,
  toPot = true,
): boolean {
  const debtor = getPlayer(state, debtorId);
  const total = creditors.reduce((sum, creditor) => sum + creditor.amount, 0);
  if (total <= 0) return true;

  if (debtor.cash >= total) {
    debtor.cash -= total;
    for (const creditor of creditors) {
      if (creditor.id === "bank") {
        if (toPot) addToPot(state, creditor.amount);
      } else {
        credit(state, creditor.id, creditor.amount);
      }
    }
    return true;
  }

  state.pendingDebt = {
    debtorId,
    creditors: creditors.map((creditor) => ({ ...creditor })),
    total,
    reason,
    resumePhase,
    resumeJailMove,
  };
  state.phase = "awaiting-debt";
  log(
    state,
    "debt",
    `${debtor.name} owes ${formatMoney(total)} for ${reason} but only has ${formatMoney(debtor.cash)}. Raise funds or declare bankruptcy.`,
    { playerId: debtorId, amount: total },
  );
  return false;
}

function settlePhase(state: GameState, phase: PostPhase): void {
  if (
    state.phase !== "awaiting-buy" &&
    state.phase !== "auction" &&
    state.phase !== "awaiting-debt" &&
    state.phase !== "awaiting-trade" &&
    state.phase !== "game-over"
  ) {
    state.phase = phase;
  }
}

export function mortgageValue(tileIndex: number): number {
  const tile = getTile(tileIndex);
  return tile.price ? Math.floor(tile.price / 2) : 0;
}

export function unmortgageCost(tileIndex: number): number {
  return Math.ceil(mortgageValue(tileIndex) * 1.1);
}

export function groupHasBuildings(state: GameState, color: PropertyColor | undefined): boolean {
  return groupTiles(color).some((index) => state.houses[index] > 0);
}

export function ownsFullGroup(state: GameState, playerId: string, color: PropertyColor | undefined): boolean {
  const group = groupTiles(color);
  if (group.length === 0) return false;
  return group.every((index) => state.owners[index] === playerId);
}

export function hasMonopoly(state: GameState, playerId: string, tileIndex: number): boolean {
  const tile = getTile(tileIndex, state.settings.boardId);
  if (tile.type !== "property") return false;
  return ownsFullGroup(state, playerId, tile.color);
}

export function calculateRent(
  state: GameState,
  tileIndex: number,
  diceTotal: number,
  multiplier?: number,
): number {
  const tile = getTile(tileIndex, state.settings.boardId);
  const ownerId = state.owners[tileIndex];
  if (!ownerId || state.mortgaged[tileIndex]) return 0;

  if (tile.type === "property" && tile.rent) {
    const level = state.houses[tileIndex];
    if (level > 0) return tile.rent[Math.min(level, 5)];
    const doubled = ownsFullGroup(state, ownerId, tile.color) ? 2 : 1;
    return tile.rent[0] * doubled;
  }

  if (tile.type === "railroad") {
    const owned = RAILROADS.filter((index) => state.owners[index] === ownerId).length;
    const base = 25 * Math.pow(2, Math.max(0, owned - 1));
    return base * (multiplier ?? 1);
  }

  if (tile.type === "utility") {
    const owned = [12, 28].filter((index) => state.owners[index] === ownerId).length;
    const factor = multiplier ?? (owned >= 2 ? 10 : 4);
    return Math.max(1, diceTotal) * factor;
  }

  return 0;
}

export function createGame(config: GameConfig): GameState {
  const playerCount = config.players.length;
  assert(playerCount >= 2, "At least two players are required.");
  assert(playerCount <= 6, "At most six players are supported.");

  const names = new Set(config.players.map((player) => player.name.trim().toLowerCase()));
  assert(names.size === playerCount, "Player names must be unique.");
  assert(
    config.players.every((player) => player.name.trim().length > 0),
    "Every player needs a name.",
  );
  const tokens = new Set(config.players.map((player) => player.token));
  assert(tokens.size === playerCount, "Every player needs a different token.");

  const seed = config.seed ?? makeSeed();
  const rng = { rngState: seed >>> 0 };
  const startingCash = Math.max(500, Math.round(config.settings.startingCash || STARTING_CASH));

  const players: Player[] = config.players.map((player, index) => ({
    id: `p${index + 1}`,
    name: player.name.trim().slice(0, 18),
    token: player.token,
    color: PLAYER_COLORS[index % PLAYER_COLORS.length],
    cash: startingCash,
    position: 0,
    inJail: false,
    jailTurns: 0,
    getOutOfJailCards: [],
    bankrupt: false,
    isAI: player.isAI,
    difficulty: player.isAI ? player.difficulty ?? "medium" : undefined,
  }));

  const state: GameState = {
    version: 1,
    id: config.id ?? `game-${seed.toString(16)}-${Date.now().toString(36)}`,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    players,
    currentPlayerIndex: 0,
    phase: "awaiting-roll",
    dice: null,
    doublesCount: 0,
    turn: 1,
    owners: Array.from({ length: BOARD.length }, () => null),
    houses: Array.from({ length: BOARD.length }, () => 0),
    mortgaged: Array.from({ length: BOARD.length }, () => false),
    housesRemaining: MAX_HOUSES,
    hotelsRemaining: MAX_HOTELS,
    chance: { drawPile: shuffle(CHANCE_CARDS.map((card) => card.id), rng), discard: [] },
    community: { drawPile: shuffle(COMMUNITY_CHEST_CARDS.map((card) => card.id), rng), discard: [] },
    log: [],
    logSeq: 0,
    pendingBuy: null,
    pendingBuyPostPhase: null,
    auction: null,
    pendingDebt: null,
    pendingTrade: null,
    settings: {
      startingCash,
      maxPlayers: Math.max(playerCount, config.settings.maxPlayers || 0),
      boardId: config.settings.boardId ?? "classic",
      houseRules: {
        freeParkingPot: config.settings.houseRules.freeParkingPot,
        doubleGo: config.settings.houseRules.doubleGo,
        auctions: config.settings.houseRules.auctions,
        limitedBuildingSupply: config.settings.houseRules.limitedBuildingSupply,
      },
    },
    seed,
    rngState: rng.rngState,
    winnerId: null,
    bankruptOrder: [],
    freeParkingPot: 0,
  };

  log(state, "system", `Game created with ${playerCount} players. Each starts with ${formatMoney(startingCash)}.`);
  log(state, "turn", `${players[0].name}, you're up first. Roll the dice!`, { playerId: players[0].id });
  return state;
}

function createTradeId(state: GameState): string {
  return `trade-${state.turn}-${state.logSeq}-${Math.random().toString(36).slice(2, 7)}`;
}

function nextActiveIndex(state: GameState, fromIndex: number): number {
  const count = state.players.length;
  for (let offset = 1; offset <= count; offset += 1) {
    const index = (fromIndex + offset) % count;
    if (!state.players[index].bankrupt) return index;
  }
  return fromIndex;
}

function finishGameIfNeeded(state: GameState): boolean {
  const remaining = activePlayers(state);
  if (remaining.length <= 1 && state.phase !== "game-over") {
    state.phase = "game-over";
    state.winnerId = remaining[0]?.id ?? null;
    if (remaining[0]) {
      log(state, "game-over", remaining[0].name === "You" ? "You win the game!" : `${remaining[0].name} wins the game!`, { playerId: remaining[0].id });
    } else {
      log(state, "game-over", "The game is over.");
    }
    return true;
  }
  return false;
}

function advanceTurn(state: GameState): void {
  if (state.pendingTrade) {
    state.pendingTrade = null;
  }
  state.dice = null;
  state.doublesCount = 0;
  state.pendingBuy = null;
  state.pendingBuyPostPhase = null;
  state.auction = null;
  state.pendingDebt = null;
  state.pendingTrade = null;

  if (finishGameIfNeeded(state)) return;

  state.currentPlayerIndex = nextActiveIndex(state, state.currentPlayerIndex);
  state.turn += 1;
  state.phase = "awaiting-roll";
  const player = currentPlayer(state);
  log(state, "turn", player.name === "You" ? "Your turn." : `${player.name}'s turn.`, { playerId: player.id });
  if (player.inJail) {
    log(state, "jail", `${player.name} is in Jail (attempt ${player.jailTurns + 1} of 3).`, {
      playerId: player.id,
    });
  }
}

function goToJail(state: GameState, playerId: string, reason: string): void {
  const player = getPlayer(state, playerId);
  player.position = 10;
  player.inJail = true;
  player.jailTurns = 0;
  state.doublesCount = 0;
  log(state, "jail", `${player.name} goes to Jail. ${reason}`, { playerId, tile: 10 });
}

function resolveTile(
  state: GameState,
  playerId: string,
  tileIndex: number,
  postPhase: PostPhase,
  options: { rentMultiplier?: number; note?: string } = {},
): void {
  const tile = getTile(tileIndex, state.settings.boardId);
  const player = getPlayer(state, playerId);

  if (isOwnable(tile)) {
    const ownerId = state.owners[tileIndex];
    if (!ownerId) {
      state.pendingBuy = tileIndex;
      state.pendingBuyPostPhase = postPhase;
      state.phase = "awaiting-buy";
      log(
        state,
        "system",
        `${player.name} landed on ${tile.name}. It is unowned and available for ${formatMoney(tile.price ?? 0)}.`,
        { playerId, tile: tileIndex },
      );
      return;
    }

    if (ownerId === playerId) {
      log(state, "system", `${player.name} landed on their own ${tile.name}.`, { playerId, tile: tileIndex });
      settlePhase(state, postPhase);
      return;
    }

    if (state.mortgaged[tileIndex]) {
      log(state, "system", `${tile.name} is mortgaged â€” no rent is due.`, { playerId, tile: tileIndex });
      settlePhase(state, postPhase);
      return;
    }

    const owner = getPlayer(state, ownerId);
    const diceTotal = state.dice ? state.dice[0] + state.dice[1] : 7;
    const rent = calculateRent(state, tileIndex, diceTotal, options.rentMultiplier);
    if (rent <= 0) {
      settlePhase(state, postPhase);
      return;
    }

    const paid = chargePlayer(
      state,
      playerId,
      [{ id: ownerId, amount: rent }],
      `rent at ${tile.name}`,
      postPhase,
    );
    if (paid) {
      log(
        state,
        "rent",
        `${player.name} paid ${formatMoney(rent)} rent to ${owner.name} for ${tile.name}.`,
        { playerId, tile: tileIndex, amount: rent, data: { ownerId } },
      );
      settlePhase(state, postPhase);
    }
    return;
  }

  switch (tile.type) {
    case "tax": {
      const amount = tile.taxAmount ?? 0;
      const paid = chargePlayer(state, playerId, [{ id: "bank", amount }], tile.name, postPhase, undefined, true);
      if (paid) {
        log(state, "tax", `${player.name} paid ${formatMoney(amount)} for ${tile.name}.`, {
          playerId,
          tile: tileIndex,
          amount,
        });
        if (state.settings.houseRules.freeParkingPot) {
          log(state, "system", `${formatMoney(amount)} was added to the Free Parking pot.`);
        }
        settlePhase(state, postPhase);
      }
      return;
    }
    case "chance":
    case "chest": {
      const deck: CardDeck = tile.type === "chance" ? "chance" : "community";
      const card = drawCard(state, deck);
      log(state, "card", `${player.name} drew ${card.title}: ${card.description}`, {
        playerId,
        tile: tileIndex,
        data: { cardId: card.id, deck, title: card.title, description: card.description },
      });
      applyCardEffect(state, playerId, card, postPhase);
      settlePhase(state, postPhase);
      return;
    }
    case "go-to-jail":
      goToJail(state, playerId, "The Go To Jail tile was landed on.");
      state.phase = postPhase;
      return;
    case "free-parking": {
      const pot = state.freeParkingPot;
      if (state.settings.houseRules.freeParkingPot && pot > 0) {
        credit(state, playerId, pot);
        state.freeParkingPot = 0;
        log(state, "free-parking", `${player.name} collected the Free Parking pot: ${formatMoney(pot)}.`, {
          playerId,
          tile: tileIndex,
          amount: pot,
        });
      } else {
        log(state, "system", `${player.name} is resting on Free Parking.`, { playerId, tile: tileIndex });
      }
      state.phase = postPhase;
      return;
    }
    case "jail":
      log(state, "system", `${player.name} is just visiting Jail.`, { playerId, tile: tileIndex });
      state.phase = postPhase;
      return;
    case "go":
      log(state, "system", `${player.name} landed on GO.`, { playerId, tile: tileIndex });
      state.phase = postPhase;
      return;
    default:
      state.phase = postPhase;
  }
}

function movePlayer(
  state: GameState,
  playerId: string,
  steps: number,
  postPhase: PostPhase,
  options: { rentMultiplier?: number } = {},
): void {
  const player = getPlayer(state, playerId);
  const from = player.position;
  const target = (from + steps) % BOARD.length;
  const passedGo = from + steps >= BOARD.length;
  const path: number[] = [];
  for (let i = 1; i <= steps; i += 1) {
    path.push((from + i) % BOARD.length);
  }
  player.position = target;

  if (passedGo) {
    credit(state, playerId, GO_SALARY);
    log(state, "go", `${player.name} passed GO and collected ${formatMoney(GO_SALARY)}.`, {
      playerId,
      tile: 0,
      amount: GO_SALARY,
    });
    if (state.settings.houseRules.doubleGo && target === 0) {
      credit(state, playerId, GO_SALARY);
      log(state, "go", `${player.name} landed exactly on GO and collected a ${formatMoney(GO_SALARY)} bonus.`, {
        playerId,
        tile: 0,
        amount: GO_SALARY,
      });
    }
  }

  log(state, "move", `${player.name} moved ${steps} space${steps === 1 ? "" : "s"} to ${getTile(target, state.settings.boardId).name}.`, {
    playerId,
    tile: target,
    data: { from, to: target, path, steps },
  });
  resolveTile(state, playerId, target, postPhase, options);
}

function teleportTo(
  state: GameState,
  playerId: string,
  target: number,
  collectGo: boolean,
  postPhase: PostPhase,
  options: { rentMultiplier?: number } = {},
): void {
  const player = getPlayer(state, playerId);
  const from = player.position;
  const passedGo = collectGo && target < from;
  player.position = target;

  if (passedGo) {
    credit(state, playerId, GO_SALARY);
    log(state, "go", `${player.name} passed GO and collected ${formatMoney(GO_SALARY)}.`, {
      playerId,
      tile: 0,
      amount: GO_SALARY,
    });
  }
  if (collectGo && target === 0) {
    if (!passedGo) {
      credit(state, playerId, GO_SALARY);
      log(state, "go", `${player.name} advanced to GO and collected ${formatMoney(GO_SALARY)}.`, {
        playerId,
        tile: 0,
        amount: GO_SALARY,
      });
    }
    if (state.settings.houseRules.doubleGo) {
      credit(state, playerId, GO_SALARY);
      log(state, "go", `${player.name}'s double-GO house rule awarded another ${formatMoney(GO_SALARY)}.`, {
        playerId,
        tile: 0,
        amount: GO_SALARY,
      });
    }
  }

  log(state, "move", `${player.name} advanced to ${getTile(target, state.settings.boardId).name}.`, {
    playerId,
    tile: target,
    data: { from, to: target, path: [target], steps: 1, teleport: true },
  });
  resolveTile(state, playerId, target, postPhase, options);
}

function moveBack(state: GameState, playerId: string, steps: number, postPhase: PostPhase): void {
  const player = getPlayer(state, playerId);
  const from = player.position;
  const target = (from - steps + BOARD.length) % BOARD.length;
  player.position = target;
  log(state, "move", `${player.name} moved back ${steps} spaces to ${getTile(target, state.settings.boardId).name}.`, {
    playerId,
    tile: target,
    data: { from, to: target, path: [target], steps: -steps },
  });
  resolveTile(state, playerId, target, postPhase);
}

function findNearest(from: number, type: "railroad" | "utility"): { index: number; steps: number } {
  for (let step = 1; step <= BOARD.length; step += 1) {
    const index = (from + step) % BOARD.length;
    if (getTile(index).type === type) return { index, steps: step };
  }
  return { index: from, steps: 0 };
}

function drawCard(state: GameState, deck: CardDeck): CardDefinition {
  const deckState = deck === "chance" ? state.chance : state.community;
  if (deckState.drawPile.length === 0) {
    deckState.drawPile = shuffle(deckState.discard, state);
    deckState.discard = [];
  }
  assert(deckState.drawPile.length > 0, "The card deck is empty.");
  const cardId = deckState.drawPile.shift() as string;
  const card = getCard(cardId);
  assert(card, `Unknown card: ${cardId}`);
  if (card.effect.kind !== "get-out-free") {
    deckState.discard.push(cardId);
  }
  return card;
}

function applyCardEffect(state: GameState, playerId: string, card: CardDefinition, postPhase: PostPhase): void {
  const player = getPlayer(state, playerId);
  const effect = card.effect;

  switch (effect.kind) {
    case "money": {
      if (effect.amount >= 0) {
        credit(state, playerId, effect.amount);
        log(state, "card", `${player.name} collected ${formatMoney(effect.amount)}.`, {
          playerId,
          amount: effect.amount,
        });
        settlePhase(state, postPhase);
      } else {
        const amount = Math.abs(effect.amount);
        const paid = chargePlayer(state, playerId, [{ id: "bank", amount }], card.title, postPhase, undefined, true);
        if (paid) {
          log(state, "card", `${player.name} paid ${formatMoney(amount)}.`, { playerId, amount: -amount });
          settlePhase(state, postPhase);
        }
      }
      return;
    }
    case "move-to":
      teleportTo(state, playerId, effect.tile, effect.collectGo, postPhase);
      return;
    case "move-back":
      moveBack(state, playerId, effect.steps, postPhase);
      return;
    case "nearest": {
      const nearest = findNearest(player.position, effect.target);
      const multiplier = effect.doubleRent ? (effect.target === "utility" ? 10 : 2) : undefined;
      movePlayer(state, playerId, nearest.steps, postPhase, { rentMultiplier: multiplier });
      return;
    }
    case "go-to-jail":
      goToJail(state, playerId, "A card sent them there.");
      state.phase = postPhase;
      return;
    case "get-out-free":
      player.getOutOfJailCards.push(card.id);
      log(state, "card", `${player.name} keeps a Get Out of Jail Free card.`, { playerId });
      settlePhase(state, postPhase);
      return;
    case "pay-each": {
      const others = activePlayers(state).filter((other) => other.id !== playerId);
      const creditors: DebtCreditor[] = others.map((other) => ({ id: other.id, amount: effect.amount }));
      const total = creditors.reduce((sum, creditor) => sum + creditor.amount, 0);
      const paid = chargePlayer(state, playerId, creditors, card.title, postPhase);
      if (paid) {
        log(state, "card", `${player.name} paid ${formatMoney(effect.amount)} to each other player (${formatMoney(total)} total).`, {
          playerId,
          amount: -total,
        });
        settlePhase(state, postPhase);
      }
      return;
    }
    case "collect-each": {
      let collected = 0;
      for (const other of activePlayers(state)) {
        if (other.id === playerId) continue;
        const payment = Math.min(other.cash, effect.amount);
        other.cash -= payment;
        credit(state, playerId, payment);
        collected += payment;
        if (payment < effect.amount) {
          log(
            state,
            "system",
            `${other.name} could only pay ${formatMoney(payment)} of the ${formatMoney(effect.amount)} owed.`,
            { playerId: other.id, amount: payment },
          );
        }
      }
      log(state, "card", `${player.name} collected ${formatMoney(collected)} from the other players.`, {
        playerId,
        amount: collected,
      });
      settlePhase(state, postPhase);
      return;
    }
    case "repairs": {
      let houses = 0;
      let hotels = 0;
      for (const index of state.owners.map((owner, tileIndex) => (owner === playerId ? tileIndex : -1)).filter((i) => i >= 0)) {
        const level = state.houses[index];
        if (level >= 5) hotels += 1;
        else houses += level;
      }
      const total = houses * effect.perHouse + hotels * effect.perHotel;
      if (total <= 0) {
        log(state, "card", `${player.name} owns no buildings, so no repairs are due.`, { playerId });
        settlePhase(state, postPhase);
        return;
      }
      const paid = chargePlayer(state, playerId, [{ id: "bank", amount: total }], card.title, postPhase, undefined, true);
      if (paid) {
        log(
          state,
          "card",
          `${player.name} paid ${formatMoney(total)} for repairs (${houses} house${houses === 1 ? "" : "s"}, ${hotels} hotel${hotels === 1 ? "" : "s"}).`,
          { playerId, amount: -total },
        );
        settlePhase(state, postPhase);
      }
      return;
    }
    default:
      settlePhase(state, postPhase);
  }
}

function rollDice(state: GameState): void {
  const d1 = randomInt(state, 1, 6);
  const d2 = randomInt(state, 1, 6);
  applyRoll(state, currentPlayer(state).id, [d1, d2]);
}

/** Applies a pre-generated roll. Exported for deterministic tests. */
export function applyRoll(state: GameState, playerId: string, dice: [number, number]): void {
  const player = currentPlayer(state);
  assert(player.id === playerId, "Only the current player can roll.");
  assert(state.phase === "awaiting-roll", "It is not time to roll.");
  assert(dice[0] >= 1 && dice[0] <= 6 && dice[1] >= 1 && dice[1] <= 6, "Invalid dice values.");

  state.dice = [dice[0], dice[1]];
  const total = dice[0] + dice[1];
  const doubles = dice[0] === dice[1];
  log(state, "roll", `${player.name} rolled ${dice[0]} + ${dice[1]} = ${total}${doubles ? " (doubles)" : ""}.`, {
    playerId,
    amount: total,
    data: { dice: [dice[0], dice[1]], doubles },
  });

  if (player.inJail) {
    if (doubles) {
      player.inJail = false;
      player.jailTurns = 0;
      log(state, "jail-escape", `${player.name} rolled doubles and leaves Jail.`, { playerId });
      state.doublesCount = 0;
      movePlayer(state, playerId, total, "awaiting-end-turn");
      return;
    }

    player.jailTurns += 1;
    if (player.jailTurns >= 3) {
      log(state, "jail", `${player.name} failed a third escape attempt and must pay the ${formatMoney(JAIL_FINE)} fine.`, {
        playerId,
        amount: JAIL_FINE,
      });
      const paid = chargePlayer(
        state,
        playerId,
        [{ id: "bank", amount: JAIL_FINE }],
        "Jail fine",
        "awaiting-end-turn",
        total,
        true,
      );
      if (paid) {
        player.inJail = false;
        player.jailTurns = 0;
        log(state, "jail-escape", `${player.name} paid the fine and moves ${total} spaces.`, { playerId, amount: -JAIL_FINE });
        movePlayer(state, playerId, total, "awaiting-end-turn");
      }
    } else {
      state.phase = "awaiting-end-turn";
      log(state, "jail", `${player.name} stays in Jail.`, { playerId });
    }
    return;
  }

  if (doubles) {
    state.doublesCount += 1;
    if (state.doublesCount >= 3) {
      log(state, "jail", `Three doubles in a row! ${player.name} is sent to Jail.`, { playerId });
      goToJail(state, playerId, "Three consecutive doubles were rolled.");
      state.phase = "awaiting-end-turn";
      return;
    }
  } else {
    state.doublesCount = 0;
  }

  const postPhase: PostPhase = doubles ? "awaiting-roll" : "awaiting-end-turn";
  movePlayer(state, playerId, total, postPhase);
}

function startAuction(state: GameState, tileIndex: number, postPhase: PostPhase): void {
  const active = activePlayers(state);
  const startingBidder = currentPlayer(state);
  state.pendingBuy = null;
  state.pendingBuyPostPhase = null;
  state.phase = "auction";
  state.auction = {
    tileIndex,
    activePlayerIds: active.map((player) => player.id),
    currentBidderId: startingBidder.id,
    highBid: 0,
    highBidderId: null,
    minIncrement: 10,
    history: [],
    postPhase,
  };
  log(state, "auction-start", `Auction started for ${getTile(tileIndex, state.settings.boardId).name}. Minimum bid is $10.`, {
    tile: tileIndex,
  });
}

export function auctionMinimumBid(state: GameState): number {
  const auction = state.auction;
  if (!auction) return 0;
  return auction.highBid === 0 ? 10 : auction.highBid + auction.minIncrement;
}

function finishAuction(state: GameState, winnerId: string | null, amount: number): void {
  const auction = state.auction;
  if (!auction) return;
  const tile = getTile(auction.tileIndex, state.settings.boardId);
  if (winnerId) {
    const winner = getPlayer(state, winnerId);
    assert(winner.cash >= amount, "The winning bidder cannot cover their bid.");
    winner.cash -= amount;
    state.owners[auction.tileIndex] = winnerId;
    log(
      state,
      "auction-win",
      `${winner.name} won ${tile.name} at auction for ${formatMoney(amount)}.`,
      { playerId: winnerId, tile: auction.tileIndex, amount },
    );
  } else {
    log(state, "auction-none", `No one bid on ${tile.name}; it remains unowned.`, { tile: auction.tileIndex });
  }
  const postPhase = auction.postPhase;
  state.auction = null;
  state.phase = postPhase;
}

function advanceAuction(state: GameState): void {
  const auction = state.auction;
  if (!auction) return;

  if (auction.activePlayerIds.length === 0) {
    finishAuction(state, null, 0);
    return;
  }

  if (auction.activePlayerIds.length === 1) {
    const lone = auction.activePlayerIds[0];
    if (auction.highBidderId === lone) {
      finishAuction(state, auction.highBidderId, auction.highBid);
      return;
    }
    auction.currentBidderId = lone;
    return;
  }

  const currentIndex = auction.activePlayerIds.indexOf(auction.currentBidderId);
  auction.currentBidderId = auction.activePlayerIds[(currentIndex + 1) % auction.activePlayerIds.length];
}

function tradePropertiesValidate(
  state: GameState,
  playerId: string,
  businesses: number[],
  direction: "offer" | "request",
): void {
  const unique = new Set(businesses);
  assert(unique.size === businesses.length, "a business cannot appear twice in a trade.");
  for (const index of businesses) {
    const tile = getTile(index, state.settings.boardId);
    assert(isOwnable(tile), `${tile.name} cannot be traded.`);
    assert(state.owners[index] === playerId, `${tile.name} is not owned by the ${direction === "offer" ? "offering" : "receiving"} player.`);
    assert(!groupHasBuildings(state, tile.color), `Sell all buildings in the ${tile.color} group before trading ${tile.name}.`);
  }
}

function completeTrade(state: GameState, offer: TradeOffer): void {
  const from = getPlayer(state, offer.fromId);
  const to = getPlayer(state, offer.toId);
  assert(from.cash >= offer.giveCash, "The offering player no longer has enough cash.");
  assert(to.cash >= offer.receiveCash, "The receiving player no longer has enough cash.");
  tradePropertiesValidate(state, from.id, offer.giveProperties, "offer");
  tradePropertiesValidate(state, to.id, offer.receiveProperties, "request");

  from.cash = from.cash - offer.giveCash + offer.receiveCash;
  to.cash = to.cash - offer.receiveCash + offer.giveCash;
  for (const index of offer.giveProperties) state.owners[index] = to.id;
  for (const index of offer.receiveProperties) state.owners[index] = from.id;

  const parts: string[] = [];
  if (offer.giveProperties.length) {
    parts.push(offer.giveProperties.map((index) => getTile(index, state.settings.boardId).name).join(", "));
  }
  if (offer.giveCash) parts.push(formatMoney(offer.giveCash));
  const gave = parts.length ? parts.join(" + ") : "nothing";
  const receivedParts: string[] = [];
  if (offer.receiveProperties.length) {
    receivedParts.push(offer.receiveProperties.map((index) => getTile(index, state.settings.boardId).name).join(", "));
  }
  if (offer.receiveCash) receivedParts.push(formatMoney(offer.receiveCash));
  const received = receivedParts.length ? receivedParts.join(" + ") : "nothing";

  log(state, "trade-accept", `Trade completed: ${from.name} gave ${gave} to ${to.name} for ${received}.`, {
    playerId: from.id,
    data: { tradeId: offer.id },
  });
  state.pendingTrade = null;
  state.phase = offer.resumePhase;
}

function liquidateBuildings(state: GameState, debtor: Player): number {
  let refunded = 0;
  for (const index of state.owners.map((owner, tileIndex) => (owner === debtor.id ? tileIndex : -1)).filter((i) => i >= 0)) {
    const level = state.houses[index];
    if (level <= 0) continue;
    const tile = getTile(index, state.settings.boardId);
    const refund = Math.floor((tile.houseCost ?? 0) / 2) * level;
    refunded += refund;
    debtor.cash += refund;
    if (level >= 5) {
      state.hotelsRemaining += 1;
      state.housesRemaining += 4;
    } else {
      state.housesRemaining += level;
    }
    state.houses[index] = 0;
  }
  return refunded;
}

function transferAssetsToCreditor(state: GameState, debtor: Player, creditorId: string): void {
  const creditor = getPlayer(state, creditorId);
  liquidateBuildings(state, debtor);
  const cash = debtor.cash;
  debtor.cash = 0;
  creditor.cash += cash;
  for (let index = 0; index < state.owners.length; index += 1) {
    if (state.owners[index] === debtor.id) {
      state.owners[index] = creditorId;
    }
  }
  for (const cardId of debtor.getOutOfJailCards) {
    creditor.getOutOfJailCards.push(cardId);
  }
  debtor.getOutOfJailCards = [];
  log(state, "bankrupt", `${debtor.name} is bankrupt. All assets transfer to ${creditor.name} (${formatMoney(cash)} cash).`, {
    playerId: debtor.id,
    amount: cash,
  });
}

function bankruptToBank(state: GameState, debtor: Player): void {
  liquidateBuildings(state, debtor);
  for (const index of state.owners.map((owner, tileIndex) => (owner === debtor.id ? tileIndex : -1)).filter((i) => i >= 0)) {
    state.houses[index] = 0;
    state.mortgaged[index] = false;
    state.owners[index] = null;
  }
  debtor.cash = 0;
  debtor.getOutOfJailCards = [];
  log(state, "bankrupt", `${debtor.name} is bankrupt. Their businesses return to the bank.`, {
    playerId: debtor.id,
  });
}

function declareBankruptcy(state: GameState): void {
  const debt = state.pendingDebt;
  assert(debt, "There is no debt to declare bankruptcy on.");
  const debtor = getPlayer(state, debt.debtorId);
  const playerCreditors = debt.creditors.filter((creditor) => creditor.id !== "bank");
  let primary: string | null = null;
  if (playerCreditors.length > 0) {
    primary = [...playerCreditors].sort((a, b) => b.amount - a.amount)[0].id;
  }

  if (primary && playerCreditors.length === 1) {
    transferAssetsToCreditor(state, debtor, primary);
  } else if (primary) {
    liquidateBuildings(state, debtor);
    const totalClaims = playerCreditors.reduce((sum, creditor) => sum + creditor.amount, 0);
    const cash = debtor.cash;
    debtor.cash = 0;
    let distributed = 0;
    playerCreditors.forEach((claim, index) => {
      const isLast = index === playerCreditors.length - 1;
      const share = isLast
        ? Math.max(0, cash - distributed)
        : Math.floor((cash * claim.amount) / Math.max(1, totalClaims));
      distributed += share;
      credit(state, claim.id, share);
    });
    for (let index = 0; index < state.owners.length; index += 1) {
      if (state.owners[index] === debtor.id) state.owners[index] = primary;
    }
    for (const cardId of debtor.getOutOfJailCards) {
      getPlayer(state, primary).getOutOfJailCards.push(cardId);
    }
    debtor.getOutOfJailCards = [];
    log(
      state,
      "bankrupt",
      `${debtor.name} is bankrupt. Cash was distributed among creditors; ${getPlayer(state, primary).name} receives the businesses.`,
      { playerId: debtor.id, amount: cash },
    );
  } else {
    bankruptToBank(state, debtor);
  }

  debtor.bankrupt = true;
  debtor.position = 10;
  debtor.inJail = false;
  state.bankruptOrder.push(debtor.id);
  state.pendingDebt = null;
  state.pendingBuy = null;
  state.pendingBuyPostPhase = null;
  state.auction = null;
  state.pendingTrade = null;

  if (!finishGameIfNeeded(state)) {
    if (debtor.id === currentPlayer(state).id) {
      advanceTurn(state);
    } else {
      state.phase = debt.resumePhase;
    }
  }
}

function buildHouse(
  state: GameState,
  playerId: string,
  tileIndex: number,
): void {
  const player = getPlayer(state, playerId);
  const tile = getTile(tileIndex, state.settings.boardId);
  assert(tile.type === "property" && tile.rent && tile.houseCost, "Only colored businesses can be developed.");
  assert(state.owners[tileIndex] === playerId, "You do not own this business.");
  assert(ownsFullGroup(state, playerId, tile.color), "You need the complete color group before building.");
  assert(!groupTiles(tile.color).some((index) => state.mortgaged[index]), "Unmortgage the entire group before building.");
  assert(!state.mortgaged[tileIndex], "this business is mortgaged.");

  const group = groupTiles(tile.color);
  const level = state.houses[tileIndex];
  const minLevel = Math.min(...group.map((index) => state.houses[index]));
  assert(level === minLevel, "Houses must be built evenly across the color group.");
  assert(level < 5, "this business already has a hotel.");
  assert(player.cash >= tile.houseCost, "Not enough cash to build.");

  if (level === 4) {
    assert(state.hotelsRemaining > 0, "No hotels remain in the bank.");
    if (state.settings.houseRules.limitedBuildingSupply) {
      assert(state.housesRemaining >= 4, "Not enough houses in the bank to exchange for a hotel.");
      state.housesRemaining -= 4;
    }
    state.hotelsRemaining -= 1;
    state.houses[tileIndex] = 5;
    player.cash -= tile.houseCost;
    log(state, "build", `${player.name} built a hotel on ${tile.name} for ${formatMoney(tile.houseCost)}.`, {
      playerId,
      tile: tileIndex,
      amount: -tile.houseCost,
    });
  } else {
    if (state.settings.houseRules.limitedBuildingSupply) {
      assert(state.housesRemaining > 0, "No houses remain in the bank.");
      state.housesRemaining -= 1;
    }
    state.houses[tileIndex] = level + 1;
    player.cash -= tile.houseCost;
    log(
      state,
      "build",
      `${player.name} built a house on ${tile.name} for ${formatMoney(tile.houseCost)} (${level + 1}/5).`,
      { playerId, tile: tileIndex, amount: -tile.houseCost },
    );
  }
}

function sellHouse(state: GameState, playerId: string, tileIndex: number): void {
  const player = getPlayer(state, playerId);
  const tile = getTile(tileIndex, state.settings.boardId);
  assert(tile.type === "property" && tile.houseCost, "Only colored businesses can be sold.");
  assert(state.owners[tileIndex] === playerId, "You do not own this business.");
  const level = state.houses[tileIndex];
  assert(level > 0, "There are no buildings to sell.");

  const group = groupTiles(tile.color);
  const maxLevel = Math.max(...group.map((index) => state.houses[index]));
  assert(level === maxLevel, "Buildings must be sold evenly across the color group.");

  const refund = Math.floor(tile.houseCost / 2);
  if (level >= 5) {
    if (state.settings.houseRules.limitedBuildingSupply) {
      assert(state.housesRemaining >= 4, "The bank does not have four houses to return for this hotel.");
      state.housesRemaining -= 4;
    }
    state.hotelsRemaining += 1;
    state.houses[tileIndex] = 4;
  } else {
    state.houses[tileIndex] = level - 1;
    if (state.settings.houseRules.limitedBuildingSupply) state.housesRemaining += 1;
  }
  player.cash += refund;
  log(state, "sell-house", `${player.name} sold a building on ${tile.name} for ${formatMoney(refund)}.`, {
    playerId,
    tile: tileIndex,
    amount: refund,
  });
}

function mortgage(state: GameState, playerId: string, tileIndex: number): void {
  const player = getPlayer(state, playerId);
  const tile = getTile(tileIndex, state.settings.boardId);
  assert(isOwnable(tile), "That tile cannot be mortgaged.");
  assert(state.owners[tileIndex] === playerId, "You do not own this business.");
  assert(!state.mortgaged[tileIndex], "this business is already mortgaged.");
  assert(!groupHasBuildings(state, tile.color), "Sell all buildings in this color group first.");
  const value = mortgageValue(tileIndex);
  state.mortgaged[tileIndex] = true;
  player.cash += value;
  log(state, "mortgage", `${player.name} mortgaged ${tile.name} for ${formatMoney(value)}.`, {
    playerId,
    tile: tileIndex,
    amount: value,
  });
}

function unmortgage(state: GameState, playerId: string, tileIndex: number): void {
  const player = getPlayer(state, playerId);
  const tile = getTile(tileIndex, state.settings.boardId);
  assert(state.owners[tileIndex] === playerId, "You do not own this business.");
  assert(state.mortgaged[tileIndex], "this business is not mortgaged.");
  const cost = unmortgageCost(tileIndex);
  assert(player.cash >= cost, "Not enough cash to lift the mortgage.");
  player.cash -= cost;
  state.mortgaged[tileIndex] = false;
  log(state, "unmortgage", `${player.name} lifted the mortgage on ${tile.name} for ${formatMoney(cost)}.`, {
    playerId,
    tile: tileIndex,
    amount: -cost,
  });
}

function assertTurnPhase(state: GameState, phases: GamePhase[]): void {
  assert(phases.includes(state.phase), `That action is not available right now (${state.phase}).`);
}

export function reduce(state: GameState, action: GameAction): GameState {
  const next = structuredClone(state) as GameState;
  next.updatedAt = Date.now();
  const player = currentPlayer(next);

  switch (action.type) {
    case "ROLL_DICE":
      assertTurnPhase(next, ["awaiting-roll"]);
      rollDice(next);
      break;

    case "PAY_JAIL_FINE": {
      assertTurnPhase(next, ["awaiting-roll"]);
      assert(player.inJail, "You are not in Jail.");
      assert(player.cash >= JAIL_FINE, "Not enough cash to pay the fine. Mortgage or sell assets first.");
      player.cash -= JAIL_FINE;
      if (next.settings.houseRules.freeParkingPot) next.freeParkingPot += JAIL_FINE;
      player.inJail = false;
      player.jailTurns = 0;
      log(next, "jail-escape", `${player.name} paid ${formatMoney(JAIL_FINE)} to leave Jail.`, {
        playerId: player.id,
        amount: -JAIL_FINE,
      });
      break;
    }

    case "USE_JAIL_CARD": {
      assertTurnPhase(next, ["awaiting-roll"]);
      assert(player.inJail, "You are not in Jail.");
      assert(player.getOutOfJailCards.length > 0, "You do not have a Get Out of Jail Free card.");
      const cardId = player.getOutOfJailCards.pop() as string;
      const card = getCard(cardId);
      const deck = card?.deck === "chance" ? next.chance : next.community;
      deck.discard.push(cardId);
      player.inJail = false;
      player.jailTurns = 0;
      log(next, "jail-escape", `${player.name} used a Get Out of Jail Free card.`, {
        playerId: player.id,
      });
      break;
    }

    case "BUY_PROPERTY": {
      assertTurnPhase(next, ["awaiting-buy"]);
      assert(next.pendingBuy !== null, "There is no business to buy.");
      const tileIndex = next.pendingBuy;
      const tile = getTile(tileIndex, state.settings.boardId);
      assert(isOwnable(tile), "That tile cannot be bought.");
      assert(!next.owners[tileIndex], "That business already has an owner.");
      const price = tile.price ?? 0;
      assert(player.cash >= price, "You do not have enough cash to buy this business.");
      player.cash -= price;
      next.owners[tileIndex] = player.id;
      log(next, "buy", `${player.name} bought ${tile.name} for ${formatMoney(price)}.`, {
        playerId: player.id,
        tile: tileIndex,
        amount: -price,
      });
      const postPhase = next.pendingBuyPostPhase ?? "awaiting-end-turn";
      next.pendingBuy = null;
      next.pendingBuyPostPhase = null;
      next.phase = postPhase;
      break;
    }

    case "DECLINE_PROPERTY": {
      assertTurnPhase(next, ["awaiting-buy"]);
      assert(next.pendingBuy !== null, "There is no business to decline.");
      const tileIndex = next.pendingBuy;
      const postPhase = next.pendingBuyPostPhase ?? "awaiting-end-turn";
      log(next, "decline", `${player.name} declined to buy ${getTile(tileIndex, state.settings.boardId).name}.`, {
        playerId: player.id,
        tile: tileIndex,
      });
      if (next.settings.houseRules.auctions) {
        startAuction(next, tileIndex, postPhase);
      } else {
        next.pendingBuy = null;
        next.pendingBuyPostPhase = null;
        next.phase = postPhase;
      }
      break;
    }

    case "PLACE_BID": {
      assertTurnPhase(next, ["auction"]);
      assert(next.auction, "There is no auction in progress.");
      const auction = next.auction;
      const bidder = getPlayer(next, auction.currentBidderId);
      assert(Number.isFinite(action.amount), "Enter a valid bid.");
      const amount = Math.max(0, Math.round(action.amount));
      const minimum = auctionMinimumBid(next);
      assert(amount >= minimum, `The minimum bid is ${formatMoney(minimum)}.`);
      assert(amount <= bidder.cash, `${bidder.name} only has ${formatMoney(bidder.cash)}.`);
      auction.highBid = amount;
      auction.highBidderId = bidder.id;
      auction.history.push({ playerId: bidder.id, amount });
      log(next, "auction-bid", `${bidder.name} bid ${formatMoney(amount)} for ${getTile(auction.tileIndex, state.settings.boardId).name}.`, {
        playerId: bidder.id,
        tile: auction.tileIndex,
        amount,
      });
      advanceAuction(next);
      break;
    }

    case "PASS_BID": {
      assertTurnPhase(next, ["auction"]);
      assert(next.auction, "There is no auction in progress.");
      const auction = next.auction;
      const bidderId = auction.currentBidderId;
      assert(
        auction.highBidderId !== bidderId,
        "You are the highest bidder â€” wait to be outbid or raise your bid.",
      );
      auction.activePlayerIds = auction.activePlayerIds.filter((id) => id !== bidderId);
      auction.history.push({ playerId: bidderId, amount: null });
      log(next, "auction-pass", `${getPlayer(next, bidderId).name} passed.`, {
        playerId: bidderId,
        tile: auction.tileIndex,
      });
      advanceAuction(next);
      break;
    }

    case "END_TURN": {
      assertTurnPhase(next, ["awaiting-end-turn"]);
      advanceTurn(next);
      break;
    }

    case "BUILD_HOUSE": {
      assertTurnPhase(next, ["awaiting-roll", "awaiting-end-turn"]);
      buildHouse(next, player.id, action.tileIndex);
      break;
    }

    case "SELL_HOUSE": {
      assertTurnPhase(next, ["awaiting-roll", "awaiting-end-turn", "awaiting-debt"]);
      sellHouse(next, player.id, action.tileIndex);
      break;
    }

    case "MORTGAGE": {
      assertTurnPhase(next, ["awaiting-roll", "awaiting-end-turn", "awaiting-debt"]);
      mortgage(next, player.id, action.tileIndex);
      break;
    }

    case "UNMORTGAGE": {
      assertTurnPhase(next, ["awaiting-roll", "awaiting-end-turn"]);
      unmortgage(next, player.id, action.tileIndex);
      break;
    }

    case "PROPOSE_TRADE": {
      assertTurnPhase(next, ["awaiting-roll", "awaiting-end-turn"]);
      assert(!next.pendingTrade, "There is already a trade offer pending.");
      const to = next.players.find((entry) => entry.id === action.toId);
      assert(to, "Choose a player to trade with.");
      assert(!to.bankrupt && to.id !== player.id, "Invalid trade partner.");
      assert(Number.isInteger(action.giveCash) && action.giveCash >= 0, "Invalid cash amount.");
      assert(Number.isInteger(action.receiveCash) && action.receiveCash >= 0, "Invalid cash amount.");
      assert(action.giveCash <= player.cash, "You do not have enough cash for that offer.");
      assert(action.receiveCash <= to.cash, "The other player does not have enough cash for that request.");
      tradePropertiesValidate(next, player.id, action.giveProperties, "offer");
      tradePropertiesValidate(next, to.id, action.receiveProperties, "request");
      const overlap = action.giveProperties.filter((index) => action.receiveProperties.includes(index));
      assert(overlap.length === 0, "a business cannot be on both sides of a trade.");
      const offer: TradeOffer = {
        id: createTradeId(next),
        fromId: player.id,
        toId: to.id,
        giveProperties: [...action.giveProperties],
        giveCash: action.giveCash,
        receiveProperties: [...action.receiveProperties],
        receiveCash: action.receiveCash,
        status: "pending",
        resumePhase: next.phase === "awaiting-roll" ? "awaiting-roll" : "awaiting-end-turn",
        createdAt: Date.now(),
      };
      next.pendingTrade = offer;
      next.phase = "awaiting-trade";
      log(
        next,
        "trade-propose",
        `${player.name} proposed a trade to ${to.name}.`,
        { playerId: player.id, data: { tradeId: offer.id } },
      );
      break;
    }

    case "RESPOND_TRADE": {
      assertTurnPhase(next, ["awaiting-trade"]);
      assert(next.pendingTrade, "There is no trade to respond to.");
      const offer = next.pendingTrade;
      if (action.accept) {
        completeTrade(next, offer);
      } else {
        log(next, "trade-reject", `${getPlayer(next, offer.toId).name} rejected the trade.`, {
          playerId: offer.toId,
          data: { tradeId: offer.id },
        });
        next.pendingTrade = null;
        next.phase = offer.resumePhase;
      }
      break;
    }

    case "CANCEL_TRADE": {
      assertTurnPhase(next, ["awaiting-trade"]);
      assert(next.pendingTrade, "There is no trade to cancel.");
      const offer = next.pendingTrade;
      log(next, "trade-reject", `${getPlayer(next, offer.fromId).name} withdrew the trade offer.`, {
        playerId: offer.fromId,
        data: { tradeId: offer.id },
      });
      next.pendingTrade = null;
      next.phase = offer.resumePhase;
      break;
    }

    case "PAY_DEBT": {
      assertTurnPhase(next, ["awaiting-debt"]);
      assert(next.pendingDebt, "There is no debt to pay.");
      const debt = next.pendingDebt;
      const debtor = getPlayer(next, debt.debtorId);
      assert(debtor.cash >= debt.total, `You need ${formatMoney(debt.total)} but only have ${formatMoney(debtor.cash)}.`);
      debtor.cash -= debt.total;
      for (const creditor of debt.creditors) {
        if (creditor.id === "bank") {
          if (next.settings.houseRules.freeParkingPot && debt.reason !== "rent") {
            next.freeParkingPot += creditor.amount;
          }
        } else {
          credit(next, creditor.id, creditor.amount);
        }
      }
      log(next, "debt-paid", `${debtor.name} paid ${formatMoney(debt.total)} for ${debt.reason}.`, {
        playerId: debtor.id,
        amount: -debt.total,
      });
      const resume = debt.resumePhase;
      const jailMove = debt.resumeJailMove;
      next.pendingDebt = null;
      next.phase = resume;
      if (jailMove && jailMove > 0) {
        debtor.inJail = false;
        debtor.jailTurns = 0;
        movePlayer(next, debtor.id, jailMove, "awaiting-end-turn");
      }
      break;
    }

    case "DECLARE_BANKRUPTCY": {
      assertTurnPhase(next, ["awaiting-debt"]);
      declareBankruptcy(next);
      break;
    }

    default: {
      const exhaustive: never = action;
      throw new GameError(`Unknown action: ${JSON.stringify(exhaustive)}`);
    }
  }

  finishGameIfNeeded(next);
  return next;
}

/** Human-readable label for the current phase. */
export function phaseLabel(phase: GamePhase): string {
  switch (phase) {
    case "awaiting-roll":
      return "Roll the dice";
    case "awaiting-buy":
      return "business available";
    case "auction":
      return "Auction in progress";
    case "awaiting-trade":
      return "Trade offer";
    case "awaiting-debt":
      return "Debt to settle";
    case "awaiting-end-turn":
      return "End your turn";
    case "game-over":
      return "Game over";
  }
}

