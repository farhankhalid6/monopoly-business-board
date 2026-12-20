import { describe, expect, it } from "vitest";
import { BOARD, BOARD_PRESETS, isOwnable, PROPERTY_GROUPS, RAILROADS, UTILITIES, getTile } from "../board";
import { applyRoll, createGame, reduce, GameError } from "../engine";
import { canBuildHouse, netWorth } from "../selectors";
import type { GameConfig, GameState } from "../types";

function config(overrides: Partial<GameConfig> = {}): GameConfig {
  return {
    seed: 12345,
    players: [
      { name: "Alice", token: "car", isAI: false },
      { name: "Bob", token: "ship", isAI: false },
    ],
    settings: {
      startingCash: 1500,
      maxPlayers: 6,
      houseRules: {
        freeParkingPot: true,
        doubleGo: false,
        auctions: true,
        limitedBuildingSupply: true,
      },
    },
    ...overrides,
  };
}

function game(): GameState {
  return createGame(config());
}

function place(state: GameState, playerIndex: number, position: number): void {
  state.players[playerIndex].position = position;
}

function clone(state: GameState): GameState {
  return structuredClone(state);
}

describe("board", () => {
  it("has 40 tiles in the standard arrangement", () => {
    expect(BOARD).toHaveLength(40);
    expect(BOARD[0].name).toBe("GO");
    expect(BOARD[10].type).toBe("jail");
    expect(BOARD[20].type).toBe("free-parking");
    expect(BOARD[30].type).toBe("go-to-jail");
    expect(BOARD[39].name).toBe("Grand Hotel");
  });

  it("contains 22 properties, 4 railroads and 2 utilities", () => {
    const properties = BOARD.filter((tile) => tile.type === "property");
    const railroads = BOARD.filter((tile) => tile.type === "railroad");
    const utilities = BOARD.filter((tile) => tile.type === "utility");
    expect(properties).toHaveLength(22);
    expect(railroads).toHaveLength(4);
    expect(utilities).toHaveLength(2);
    expect(Object.values(PROPERTY_GROUPS).flat()).toHaveLength(22);
    expect(RAILROADS).toHaveLength(4);
    expect(UTILITIES).toHaveLength(2);
  });
});

describe("game setup", () => {
  it("starts players with configured cash and a shuffled deck", () => {
    const state = game();
    expect(state.players).toHaveLength(2);
    expect(state.players[0].cash).toBe(1500);
    expect(state.players[0].position).toBe(0);
    expect(state.phase).toBe("awaiting-roll");
    expect(state.chance.drawPile).toHaveLength(16);
    expect(state.community.drawPile).toHaveLength(16);
    expect(state.owners.every((owner) => owner === null)).toBe(true);
  });

  it("rejects duplicate names and tokens", () => {
    expect(() =>
      createGame(
        config({
          players: [
            { name: "Alice", token: "car", isAI: false },
            { name: "Alice", token: "ship", isAI: false },
          ],
        }),
      ),
    ).toThrow(GameError);
    expect(() =>
      createGame(
        config({
          players: [
            { name: "Alice", token: "car", isAI: false },
            { name: "Bob", token: "car", isAI: false },
          ],
        }),
      ),
    ).toThrow(GameError);
  });
});

describe("dice and movement", () => {
  it("moves by the dice total", () => {
    const state = game();
    applyRoll(state, "p1", [3, 4]);
    expect(state.players[0].position).toBe(7);
    expect(state.phase).toBe("awaiting-end-turn");
  });

  it("awards $200 for passing GO", () => {
    const state = game();
    place(state, 0, 38);
    applyRoll(state, "p1", [1, 2]);
    expect(state.players[0].position).toBe(1);
    expect(state.players[0].cash).toBe(1700);
    expect(state.pendingBuy).toBe(1);
  });

  it("gives another roll after doubles and jails on three doubles", () => {
    const state = game();
    place(state, 0, 10);
    applyRoll(state, "p1", [1, 1]);
    expect(state.phase).toBe("awaiting-buy");
    expect(state.doublesCount).toBe(1);
    const afterBuy = reduce(state, { type: "DECLINE_PROPERTY" });
    // decline opens an auction; resolve it by passing both bidders
    const auction1 = reduce(afterBuy, { type: "PASS_BID" });
    const afterAuction1 = reduce(auction1, { type: "PASS_BID" });
    expect(afterAuction1.phase).toBe("awaiting-roll");

    applyRoll(afterAuction1, "p1", [2, 2]);
    expect(afterAuction1.phase).toBe("awaiting-buy");
    const auction2 = reduce(reduce(afterAuction1, { type: "DECLINE_PROPERTY" }), { type: "PASS_BID" });
    const afterAuction2 = reduce(auction2, { type: "PASS_BID" });
    applyRoll(afterAuction2, "p1", [3, 3]);
    expect(afterAuction2.players[0].inJail).toBe(true);
    expect(afterAuction2.players[0].position).toBe(10);
    expect(afterAuction2.phase).toBe("awaiting-end-turn");
  });

  it("prevents duplicate rolls", () => {
    const state = reduce(game(), { type: "ROLL_DICE" });
    expect(() => reduce(state, { type: "ROLL_DICE" })).toThrow(GameError);
  });
});

describe("buying property", () => {
  it("buys an unowned property and deducts the price", () => {
    const state = game();
    place(state, 0, 0);
    applyRoll(state, "p1", [1, 2]);
    expect(state.pendingBuy).toBe(3);
    const next = reduce(state, { type: "BUY_PROPERTY" });
    expect(next.owners[3]).toBe("p1");
    expect(next.players[0].cash).toBe(1440);
    expect(next.phase).toBe("awaiting-end-turn");
  });

  it("cannot buy without enough cash", () => {
    const state = game();
    state.players[0].cash = 10;
    place(state, 0, 0);
    applyRoll(state, "p1", [1, 2]);
    expect(() => reduce(state, { type: "BUY_PROPERTY" })).toThrow(GameError);
  });
});

describe("rent", () => {
  it("pays base rent to another player", () => {
    const state = game();
    state.owners[3] = "p2";
    applyRoll(state, "p1", [1, 2]);
    expect(state.players[0].cash).toBe(1496);
    expect(state.players[1].cash).toBe(1504);
    expect(state.phase).toBe("awaiting-end-turn");
  });

  it("doubles base rent with a complete color group", () => {
    const state = game();
    state.owners[1] = "p2";
    state.owners[3] = "p2";
    place(state, 0, 39);
    applyRoll(state, "p1", [1, 1]);
    // doubles: passed GO ($200), then landed on Mediterranean; monopoly rent is $4
    expect(state.players[0].cash).toBe(1696);
    expect(state.players[1].cash).toBe(1504);
    expect(state.phase).toBe("awaiting-roll");
  });

  it("charges house rent", () => {
    const state = game();
    state.owners[1] = "p2";
    state.owners[3] = "p2";
    state.houses[1] = 2;
    place(state, 0, 39);
    applyRoll(state, "p1", [1, 1]);
    expect(state.players[0].cash).toBe(1700 - 30);
  });

  it("charges no rent on a mortgaged property", () => {
    const state = game();
    state.owners[3] = "p2";
    state.mortgaged[3] = true;
    applyRoll(state, "p1", [1, 2]);
    expect(state.players[0].cash).toBe(1500);
  });

  it("charges railroad rent based on the number owned", () => {
    const state = game();
    state.owners[5] = "p2";
    state.owners[15] = "p2";
    place(state, 0, 0);
    applyRoll(state, "p1", [2, 3]);
    expect(state.players[0].cash).toBe(1500 - 50);
  });

  it("charges utility rent based on the dice roll", () => {
    const state = game();
    state.owners[12] = "p2";
    state.owners[28] = "p2";
    place(state, 0, 7);
    applyRoll(state, "p1", [2, 3]);
    expect(state.players[0].cash).toBe(1500 - 50);
  });
});

describe("tax, cards and go", () => {
  it("charges income tax", () => {
    const state = game();
    applyRoll(state, "p1", [1, 3]);
    expect(state.players[0].cash).toBe(1300);
    expect(state.freeParkingPot).toBe(200);
  });

  it("draws Chance and executes movement", () => {
    const state = game();
    state.chance.drawPile = ["chance-go", ...state.chance.drawPile.filter((id) => id !== "chance-go")];
    state.players[0].position = 5;
    applyRoll(state, "p1", [1, 1]);
    expect(state.players[0].position).toBe(0);
    expect(state.players[0].cash).toBe(1700);
    expect(state.phase).toBe("awaiting-roll");
  });

  it("collects Free Parking pot with the house rule", () => {
    const state = game();
    state.freeParkingPot = 120;
    state.players[0].position = 16;
    applyRoll(state, "p1", [2, 2]);
    expect(state.players[0].position).toBe(20);
    expect(state.players[0].cash).toBe(1620);
    expect(state.freeParkingPot).toBe(0);
  });
});

describe("building", () => {
  it("requires a full color group", () => {
    const state = game();
    state.owners[1] = "p1";
    state.players[0].cash = 1500;
    expect(canBuildHouse(state, "p1", 1).ok).toBe(false);
  });

  it("builds evenly and enforces the hotel exchange", () => {
    let state = game();
    state.owners[1] = "p1";
    state.owners[3] = "p1";
    state.players[0].cash = 1500;
    state = reduce(state, { type: "BUILD_HOUSE", tileIndex: 1 });
    expect(state.houses[1]).toBe(1);
    expect(state.players[0].cash).toBe(1450);
    expect(() => reduce(state, { type: "BUILD_HOUSE", tileIndex: 1 })).toThrow(GameError);

    state.houses[3] = 1;
    state = reduce(state, { type: "BUILD_HOUSE", tileIndex: 1 });
    expect(state.houses[1]).toBe(2);

    state.houses[1] = 4;
    state.houses[3] = 4;
    state = reduce(state, { type: "BUILD_HOUSE", tileIndex: 1 });
    expect(state.houses[1]).toBe(5);
    expect(state.hotelsRemaining).toBe(11);
    expect(state.housesRemaining).toBe(26);
  });

  it("prevents building with a mortgage in the group", () => {
    const state = game();
    state.owners[1] = "p1";
    state.owners[3] = "p1";
    state.mortgaged[3] = true;
    expect(canBuildHouse(state, "p1", 1).ok).toBe(false);
  });
});

describe("mortgages", () => {
  it("mortgages and unmortgages for the correct amounts", () => {
    let state = game();
    state.owners[1] = "p1";
    state = reduce(state, { type: "MORTGAGE", tileIndex: 1 });
    expect(state.mortgaged[1]).toBe(true);
    expect(state.players[0].cash).toBe(1530);
    state = reduce(state, { type: "UNMORTGAGE", tileIndex: 1 });
    expect(state.mortgaged[1]).toBe(false);
    expect(state.players[0].cash).toBe(1497);
  });
});

describe("auctions", () => {
  it("hands a declined property to the highest bidder", () => {
    let state = game();
    place(state, 0, 0);
    applyRoll(state, "p1", [1, 2]);
    state = reduce(state, { type: "DECLINE_PROPERTY" });
    expect(state.phase).toBe("auction");
    state = reduce(state, { type: "PLACE_BID", amount: 20 });
    expect(state.auction?.currentBidderId).toBe("p2");
    state = reduce(state, { type: "PASS_BID" });
    expect(state.owners[3]).toBe("p1");
    expect(state.players[0].cash).toBe(1480);
    expect(state.phase).toBe("awaiting-end-turn");
  });

  it("leaves the property unowned if everyone passes", () => {
    let state = game();
    place(state, 0, 0);
    applyRoll(state, "p1", [1, 2]);
    state = reduce(state, { type: "DECLINE_PROPERTY" });
    state = reduce(state, { type: "PASS_BID" });
    state = reduce(state, { type: "PASS_BID" });
    expect(state.owners[3]).toBeNull();
    expect(state.phase).toBe("awaiting-end-turn");
  });
});

describe("jail", () => {
  it("lets a player leave jail with doubles without an extra turn", () => {
    const state = game();
    state.players[0].inJail = true;
    state.players[0].position = 10;
    applyRoll(state, "p1", [1, 1]);
    expect(state.players[0].inJail).toBe(false);
    expect(state.players[0].position).toBe(12);
    expect(state.phase).toBe("awaiting-buy");
  });

  it("charges the fine after three failed escape attempts and moves", () => {
    const state = game();
    state.players[0].inJail = true;
    state.players[0].position = 10;
    state.players[0].jailTurns = 2;
    applyRoll(state, "p1", [1, 2]);
    expect(state.players[0].inJail).toBe(false);
    expect(state.players[0].cash).toBe(1450);
    expect(state.players[0].position).toBe(13);
    expect(state.phase).toBe("awaiting-buy");
  });

  it("pays the jail fine and then allows a roll", () => {
    let state = game();
    state.players[0].inJail = true;
    state.players[0].position = 10;
    state = reduce(state, { type: "PAY_JAIL_FINE" });
    expect(state.players[0].inJail).toBe(false);
    expect(state.players[0].cash).toBe(1450);
    expect(state.phase).toBe("awaiting-roll");
  });
});

describe("debt and bankruptcy", () => {
  it("pauses on unpayable rent and allows bankruptcy transfer", () => {
    let state = game();
    state.owners[3] = "p2";
    state.players[0].cash = 0;
    state.players[0].position = 0;
    applyRoll(state, "p1", [1, 2]);
    expect(state.phase).toBe("awaiting-debt");
    expect(state.pendingDebt?.total).toBe(4);
    state = reduce(state, { type: "DECLARE_BANKRUPTCY" });
    expect(state.players[0].bankrupt).toBe(true);
    expect(state.phase).toBe("game-over");
    expect(state.winnerId).toBe("p2");
  });

  it("mortgages assets to pay a debt", () => {
    let state = game();
    state.owners[3] = "p2";
    state.owners[1] = "p1";
    state.players[0].cash = 0;
    state.players[0].position = 0;
    applyRoll(state, "p1", [1, 2]);
    expect(state.phase).toBe("awaiting-debt");
    state = reduce(state, { type: "MORTGAGE", tileIndex: 1 });
    expect(state.players[0].cash).toBe(30);
    state = reduce(state, { type: "PAY_DEBT" });
    expect(state.phase).toBe("awaiting-end-turn");
    expect(state.players[0].cash).toBe(26);
    expect(state.players[1].cash).toBe(1504);
  });
});

describe("trades", () => {
  it("swaps property and cash after confirmation", () => {
    let state = game();
    state.owners[1] = "p1";
    state.owners[3] = "p2";
    state = reduce(state, {
      type: "PROPOSE_TRADE",
      toId: "p2",
      giveProperties: [1],
      giveCash: 100,
      receiveProperties: [3],
      receiveCash: 0,
    });
    expect(state.phase).toBe("awaiting-trade");
    state = reduce(state, { type: "RESPOND_TRADE", accept: true });
    expect(state.owners[3]).toBe("p1");
    expect(state.owners[1]).toBe("p2");
    expect(state.players[0].cash).toBe(1400);
    expect(state.players[1].cash).toBe(1600);
  });

  it("rejects trades involving built-up groups", () => {
    const state = game();
    state.owners[1] = "p1";
    state.owners[3] = "p1";
    state.houses[3] = 1;
    expect(() =>
      reduce(state, {
        type: "PROPOSE_TRADE",
        toId: "p2",
        giveProperties: [1],
        giveCash: 0,
        receiveProperties: [],
        receiveCash: 0,
      }),
    ).toThrow(GameError);
  });
});

describe("net worth", () => {
  it("includes cash, property and buildings", () => {
    const state = game();
    state.owners[1] = "p1";
    state.houses[1] = 2;
    expect(netWorth(state, "p1")).toBe(1500 + 60 + 100);
  });
});

describe("board presets", () => {
  it("every preset has 40 tiles and a logo on each ownable tile", () => {
    for (const preset of BOARD_PRESETS) {
      expect(preset.board).toHaveLength(40);
      for (const tile of preset.board) {
        if (isOwnable(tile)) expect(tile.logo, `${preset.id}:${tile.name}`).toBeTruthy();
      }
    }
  });

  it("keeps the selected boardId when a game is created", () => {
    const state = createGame({
      ...config(),
      settings: { ...config().settings, boardId: "countries" },
    });
    expect(state.settings.boardId).toBe("countries");
    expect(getTile(1, state.settings.boardId).name).toBe("Australia");
    expect(getTile(39, state.settings.boardId).name).toBe("India");
  });
});
