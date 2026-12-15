export type TileType =
  | "go"
  | "property"
  | "railroad"
  | "utility"
  | "chance"
  | "chest"
  | "tax"
  | "jail"
  | "free-parking"
  | "go-to-jail";

export type PropertyColor =
  | "brown"
  | "lightblue"
  | "pink"
  | "orange"
  | "red"
  | "yellow"
  | "green"
  | "darkblue"
  | "railroad"
  | "utility";

export interface Tile {
  index: number;
  name: string;
  shortName: string;
  type: TileType;
  price?: number;
  /** Rent at [base, 1 house, 2 houses, 3 houses, 4 houses, hotel] */
  rent?: number[];
  houseCost?: number;
  color?: PropertyColor;
  taxAmount?: number;
  description?: string;
  /** Optional logo path shown in UI (e.g. /logos/coffee.svg). */
  logo?: string;
  /** Category label for business groups. */
  category?: string;
}

export type TokenId =
  | "car"
  | "ship"
  | "plane"
  | "train"
  | "bike"
  | "rocket"
  | "crown"
  | "anchor";

export interface TokenDefinition {
  id: TokenId;
  name: string;
}

export type AIDifficulty = "easy" | "medium" | "hard";

export interface PlayerConfig {
  name: string;
  token: TokenId;
  isAI: boolean;
  difficulty?: AIDifficulty;
}

export interface HouseRules {
  /** Landing on Free Parking collects the bank fee pot. */
  freeParkingPot: boolean;
  /** Landing exactly on GO awards $400 instead of $200. */
  doubleGo: boolean;
  /** Allow declining a purchase to trigger an auction. */
  auctions: boolean;
  /** Number of houses/hotels available in the bank. */
  limitedBuildingSupply: boolean;
}

export interface GameSettings {
  startingCash: number;
  houseRules: HouseRules;
  maxPlayers: number;
  /** Selected board preset id. */
  boardId?: "classic" | "india-business" | "international" | "countries" | "indian-states";
}

export interface Player {
  id: string;
  name: string;
  token: TokenId;
  color: string;
  cash: number;
  position: number;
  inJail: boolean;
  jailTurns: number;
  /** Card ids held in hand; each is returned to its deck's discard pile when used. */
  getOutOfJailCards: string[];
  bankrupt: boolean;
  isAI: boolean;
  difficulty?: AIDifficulty;
}

export type GamePhase =
  | "awaiting-roll"
  | "awaiting-buy"
  | "auction"
  | "awaiting-trade"
  | "awaiting-debt"
  | "awaiting-end-turn"
  | "game-over";

export type LogType =
  | "system"
  | "turn"
  | "roll"
  | "move"
  | "buy"
  | "decline"
  | "auction-start"
  | "auction-bid"
  | "auction-pass"
  | "auction-win"
  | "auction-none"
  | "rent"
  | "tax"
  | "card"
  | "jail"
  | "jail-escape"
  | "build"
  | "sell-house"
  | "mortgage"
  | "unmortgage"
  | "trade-propose"
  | "trade-accept"
  | "trade-reject"
  | "debt"
  | "debt-paid"
  | "bankrupt"
  | "go"
  | "free-parking"
  | "game-over";

export interface GameLogEntry {
  id: string;
  seq: number;
  turn: number;
  type: LogType;
  message: string;
  playerId?: string;
  tile?: number;
  amount?: number;
  timestamp: number;
  data?: Record<string, unknown>;
}

export interface DeckState {
  drawPile: string[];
  discard: string[];
}

export interface AuctionState {
  tileIndex: number;
  activePlayerIds: string[];
  currentBidderId: string;
  highBid: number;
  highBidderId: string | null;
  minIncrement: number;
  history: Array<{ playerId: string; amount: number | null }>;
  postPhase: "awaiting-roll" | "awaiting-end-turn";
}

export interface DebtCreditor {
  id: string | "bank";
  amount: number;
}

export interface PendingDebt {
  debtorId: string;
  creditors: DebtCreditor[];
  total: number;
  reason: string;
  resumePhase: "awaiting-roll" | "awaiting-end-turn";
  resumeJailMove?: number;
}

export interface TradeOffer {
  id: string;
  fromId: string;
  toId: string;
  giveProperties: number[];
  giveCash: number;
  receiveProperties: number[];
  receiveCash: number;
  status: "pending" | "accepted" | "rejected";
  resumePhase: "awaiting-roll" | "awaiting-end-turn";
  createdAt: number;
}

export interface GameState {
  version: number;
  id: string;
  createdAt: number;
  updatedAt: number;
  players: Player[];
  currentPlayerIndex: number;
  phase: GamePhase;
  dice: [number, number] | null;
  doublesCount: number;
  turn: number;
  owners: Array<string | null>;
  houses: number[];
  mortgaged: boolean[];
  housesRemaining: number;
  hotelsRemaining: number;
  chance: DeckState;
  community: DeckState;
  log: GameLogEntry[];
  logSeq: number;
  pendingBuy: number | null;
  pendingBuyPostPhase: "awaiting-roll" | "awaiting-end-turn" | null;
  auction: AuctionState | null;
  pendingDebt: PendingDebt | null;
  pendingTrade: TradeOffer | null;
  settings: GameSettings;
  seed: number;
  rngState: number;
  winnerId: string | null;
  bankruptOrder: string[];
  freeParkingPot: number;
}

export interface GameConfig {
  players: PlayerConfig[];
  settings: GameSettings;
  seed?: number;
  id?: string;
}

export type GameAction =
  | { type: "ROLL_DICE" }
  | { type: "BUY_PROPERTY" }
  | { type: "DECLINE_PROPERTY" }
  | { type: "PLACE_BID"; amount: number }
  | { type: "PASS_BID" }
  | { type: "END_TURN" }
  | { type: "BUILD_HOUSE"; tileIndex: number }
  | { type: "SELL_HOUSE"; tileIndex: number }
  | { type: "MORTGAGE"; tileIndex: number }
  | { type: "UNMORTGAGE"; tileIndex: number }
  | { type: "PAY_JAIL_FINE" }
  | { type: "USE_JAIL_CARD" }
  | {
      type: "PROPOSE_TRADE";
      toId: string;
      giveProperties: number[];
      giveCash: number;
      receiveProperties: number[];
      receiveCash: number;
    }
  | { type: "RESPOND_TRADE"; accept: boolean }
  | { type: "CANCEL_TRADE" }
  | { type: "PAY_DEBT" }
  | { type: "DECLARE_BANKRUPTCY" };

export type CardDeck = "chance" | "community";

export type CardEffect =
  | { kind: "money"; amount: number }
  | { kind: "move-to"; tile: number; collectGo: boolean }
  | { kind: "move-back"; steps: number }
  | { kind: "nearest"; target: "railroad" | "utility"; doubleRent?: boolean }
  | { kind: "go-to-jail" }
  | { kind: "get-out-free" }
  | { kind: "pay-each"; amount: number }
  | { kind: "collect-each"; amount: number }
  | { kind: "repairs"; perHouse: number; perHotel: number };

export interface CardDefinition {
  id: string;
  deck: CardDeck;
  title: string;
  description: string;
  effect: CardEffect;
}

export interface PublicRoomPlayer {
  id: string;
  name: string;
  token: TokenId;
  color: string;
  isHost: boolean;
  connected: boolean;
}

export interface RoomSnapshot {
  code: string;
  hostId: string;
  status: "lobby" | "playing" | "finished";
  players: PublicRoomPlayer[];
  game: GameState | null;
  createdAt: number;
  lastActivity: number;
}
