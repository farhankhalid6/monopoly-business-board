import type { CardDefinition } from "./types";

export const CHANCE_CARDS: CardDefinition[] = [
  {
    id: "chance-go",
    deck: "chance",
    title: "Advance to GO",
    description: "Advance to GO and collect $200.",
    effect: { kind: "move-to", tile: 0, collectGo: true },
  },
  {
    id: "chance-illinois",
    deck: "chance",
    title: "Advance to Illinois Avenue",
    description: "Advance to Illinois Avenue. If you pass GO, collect $200.",
    effect: { kind: "move-to", tile: 24, collectGo: true },
  },
  {
    id: "chance-st-charles",
    deck: "chance",
    title: "Advance to St. Charles Place",
    description: "Advance to St. Charles Place. If you pass GO, collect $200.",
    effect: { kind: "move-to", tile: 11, collectGo: true },
  },
  {
    id: "chance-utility",
    deck: "chance",
    title: "Advance to the nearest Utility",
    description: "Advance to the nearest Utility. If unowned you may buy it. If owned, pay the owner 10× your dice roll.",
    effect: { kind: "nearest", target: "utility", doubleRent: true },
  },
  {
    id: "chance-railroad-1",
    deck: "chance",
    title: "Advance to the nearest Railroad",
    description: "Advance to the nearest Railroad. If owned, pay the owner twice the normal rent.",
    effect: { kind: "nearest", target: "railroad", doubleRent: true },
  },
  {
    id: "chance-dividend",
    deck: "chance",
    title: "Bank pays you dividend",
    description: "The bank pays you a dividend of $50.",
    effect: { kind: "money", amount: 50 },
  },
  {
    id: "chance-jail-free",
    deck: "chance",
    title: "Get Out of Jail Free",
    description: "Keep this card until you need it, then use it to leave jail.",
    effect: { kind: "get-out-free" },
  },
  {
    id: "chance-back-3",
    deck: "chance",
    title: "Go back three spaces",
    description: "Move back three spaces and resolve the tile you land on.",
    effect: { kind: "move-back", steps: 3 },
  },
  {
    id: "chance-go-jail",
    deck: "chance",
    title: "Go directly to Jail",
    description: "Go directly to Jail. Do not pass GO and do not collect $200.",
    effect: { kind: "go-to-jail" },
  },
  {
    id: "chance-repairs",
    deck: "chance",
    title: "General repairs",
    description: "Make general repairs to your buildings: pay $25 per house and $100 per hotel.",
    effect: { kind: "repairs", perHouse: 25, perHotel: 100 },
  },
  {
    id: "chance-speeding",
    deck: "chance",
    title: "Speeding fine",
    description: "Pay a speeding fine of $15.",
    effect: { kind: "money", amount: -15 },
  },
  {
    id: "chance-reading",
    deck: "chance",
    title: "Take a trip to Reading Railroad",
    description: "Advance to Reading Railroad. If you pass GO, collect $200.",
    effect: { kind: "move-to", tile: 5, collectGo: true },
  },
  {
    id: "chance-boardwalk",
    deck: "chance",
    title: "Advance to Boardwalk",
    description: "Advance to Boardwalk.",
    effect: { kind: "move-to", tile: 39, collectGo: true },
  },
  {
    id: "chance-chairman",
    deck: "chance",
    title: "Elected Chairman of the Board",
    description: "Pay each other player $50.",
    effect: { kind: "pay-each", amount: 50 },
  },
  {
    id: "chance-loan",
    deck: "chance",
    title: "Building loan matures",
    description: "Collect $150 from the bank.",
    effect: { kind: "money", amount: 150 },
  },
  {
    id: "chance-railroad-2",
    deck: "chance",
    title: "Advance to the nearest Railroad",
    description: "Advance to the nearest Railroad. If owned, pay the owner twice the normal rent.",
    effect: { kind: "nearest", target: "railroad", doubleRent: true },
  },
];

export const COMMUNITY_CHEST_CARDS: CardDefinition[] = [
  {
    id: "chest-go",
    deck: "community",
    title: "Advance to GO",
    description: "Advance to GO and collect $200.",
    effect: { kind: "move-to", tile: 0, collectGo: true },
  },
  {
    id: "chest-bank-error",
    deck: "community",
    title: "Bank error in your favor",
    description: "Collect $200 from the bank.",
    effect: { kind: "money", amount: 200 },
  },
  {
    id: "chest-doctor",
    deck: "community",
    title: "Doctor's fee",
    description: "Pay the doctor $50.",
    effect: { kind: "money", amount: -50 },
  },
  {
    id: "chest-stock",
    deck: "community",
    title: "From sale of stock",
    description: "Collect $50.",
    effect: { kind: "money", amount: 50 },
  },
  {
    id: "chest-jail-free",
    deck: "community",
    title: "Get Out of Jail Free",
    description: "Keep this card until you need it, then use it to leave jail.",
    effect: { kind: "get-out-free" },
  },
  {
    id: "chest-go-jail",
    deck: "community",
    title: "Go directly to Jail",
    description: "Go directly to Jail. Do not pass GO and do not collect $200.",
    effect: { kind: "go-to-jail" },
  },
  {
    id: "chest-holiday",
    deck: "community",
    title: "Holiday fund matures",
    description: "Receive $100 from the bank.",
    effect: { kind: "money", amount: 100 },
  },
  {
    id: "chest-refund",
    deck: "community",
    title: "Income tax refund",
    description: "Collect $20.",
    effect: { kind: "money", amount: 20 },
  },
  {
    id: "chest-birthday",
    deck: "community",
    title: "It's your birthday",
    description: "Collect $10 from every other player.",
    effect: { kind: "collect-each", amount: 10 },
  },
  {
    id: "chest-life",
    deck: "community",
    title: "Life insurance matures",
    description: "Collect $100.",
    effect: { kind: "money", amount: 100 },
  },
  {
    id: "chest-hospital",
    deck: "community",
    title: "Pay hospital fees",
    description: "Pay $100.",
    effect: { kind: "money", amount: -100 },
  },
  {
    id: "chest-school",
    deck: "community",
    title: "Pay school fees",
    description: "Pay $50.",
    effect: { kind: "money", amount: -50 },
  },
  {
    id: "chest-consultancy",
    deck: "community",
    title: "Receive consultancy fee",
    description: "Collect $25.",
    effect: { kind: "money", amount: 25 },
  },
  {
    id: "chest-repairs",
    deck: "community",
    title: "Street repairs",
    description: "Pay $40 per house and $115 per hotel.",
    effect: { kind: "repairs", perHouse: 40, perHotel: 115 },
  },
  {
    id: "chest-beauty",
    deck: "community",
    title: "Won second prize in a beauty contest",
    description: "Collect $10.",
    effect: { kind: "money", amount: 10 },
  },
  {
    id: "chest-inherit",
    deck: "community",
    title: "You inherit $100",
    description: "Collect $100.",
    effect: { kind: "money", amount: 100 },
  },
];

export const ALL_CARDS: CardDefinition[] = [...CHANCE_CARDS, ...COMMUNITY_CHEST_CARDS];

export const CARD_BY_ID: Record<string, CardDefinition> = Object.fromEntries(
  ALL_CARDS.map((card) => [card.id, card]),
);

export function getCard(id: string): CardDefinition {
  return CARD_BY_ID[id];
}
