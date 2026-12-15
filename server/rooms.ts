import type { Server, Socket } from "socket.io";
import { decideAI } from "../src/game/ai";
import { createGame, reduce } from "../src/game/engine";
import type {
  GameAction,
  GameSettings,
  GameState,
  PublicRoomPlayer,
  RoomSnapshot,
  TokenId,
} from "../src/game/types";

interface RoomPlayer {
  id: string;
  name: string;
  token: TokenId;
  secret: string;
  socketId: string | null;
  connected: boolean;
  disconnectedAt: number | null;
  isHost: boolean;
}

interface Room {
  code: string;
  hostId: string;
  players: RoomPlayer[];
  game: GameState | null;
  status: "lobby" | "playing" | "finished";
  createdAt: number;
  lastActivity: number;
  lastAutoAt: number;
}

const rooms = new Map<string, Room>();
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function newCode(): string {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    let code = "";
    for (let i = 0; i < 5; i += 1) code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
    if (!rooms.has(code)) return code;
  }
  throw new Error("Could not allocate a room code.");
}

function sanitizeGame(game: GameState): GameState {
  const clone = structuredClone(game);
  clone.seed = 0;
  clone.rngState = 0;
  clone.chance = { drawPile: game.chance.drawPile.map(() => "hidden"), discard: [] };
  clone.community = { drawPile: game.community.drawPile.map(() => "hidden"), discard: [] };
  return clone;
}

function publicPlayers(room: Room): PublicRoomPlayer[] {
  return room.players.map((player) => ({
    id: player.id,
    name: player.name,
    token: player.token,
    color: room.game?.players.find((entry) => entry.id === player.id)?.color ?? "#d4af37",
    isHost: player.isHost,
    connected: player.connected,
  }));
}

function snapshot(room: Room): RoomSnapshot {
  return {
    code: room.code,
    hostId: room.hostId,
    status: room.status,
    players: publicPlayers(room),
    game: room.game ? sanitizeGame(room.game) : null,
    createdAt: room.createdAt,
    lastActivity: room.lastActivity,
  };
}

function broadcastRoom(io: Server, room: Room): void {
  room.lastActivity = Date.now();
  const roomSnapshot = snapshot(room);
  for (const player of room.players) {
    if (!player.connected || !player.socketId) continue;
    io.to(player.socketId).emit("room:update", {
      room: roomSnapshot,
      you: { playerId: player.id, isHost: player.isHost },
    });
  }
}

function findPlayerBySecret(room: Room, secret: string): RoomPlayer | undefined {
  return room.players.find((player) => player.secret === secret);
}

function actorForState(game: GameState): string | null {
  if (game.phase === "awaiting-trade") return game.pendingTrade?.toId ?? null;
  if (game.phase === "auction") return game.auction?.currentBidderId ?? null;
  if (game.phase === "awaiting-debt") return game.pendingDebt?.debtorId ?? null;
  return game.players[game.currentPlayerIndex]?.id ?? null;
}

function actorForAction(game: GameState, action: GameAction): string | null {
  switch (action.type) {
    case "RESPOND_TRADE":
      return game.pendingTrade?.toId ?? null;
    case "CANCEL_TRADE":
      return game.pendingTrade?.fromId ?? null;
    case "PLACE_BID":
    case "PASS_BID":
      return game.auction?.currentBidderId ?? null;
    case "PAY_DEBT":
    case "DECLARE_BANKRUPTCY":
      return game.pendingDebt?.debtorId ?? null;
    default:
      return game.players[game.currentPlayerIndex]?.id ?? null;
  }
}

function fallbackAction(game: GameState): GameAction | null {
  switch (game.phase) {
    case "awaiting-buy":
      return { type: "DECLINE_PROPERTY" };
    case "awaiting-roll":
      return { type: "ROLL_DICE" };
    case "awaiting-end-turn":
      return { type: "END_TURN" };
    case "awaiting-debt":
      return { type: "DECLARE_BANKRUPTCY" };
    case "awaiting-trade":
      return { type: "RESPOND_TRADE", accept: false };
    case "auction": {
      const auction = game.auction;
      if (!auction) return null;
      if (auction.highBidderId === auction.currentBidderId) {
        return { type: "PLACE_BID", amount: auction.highBid + auction.minIncrement };
      }
      return { type: "PASS_BID" };
    }
    default:
      return null;
  }
}

function transferHostIfNeeded(room: Room): void {
  const host = room.players.find((player) => player.id === room.hostId);
  if (host?.connected) return;
  const nextHost = room.players.find((player) => player.connected);
  if (nextHost) {
    room.players.forEach((player) => {
      player.isHost = player.id === nextHost.id;
    });
    room.hostId = nextHost.id;
  }
}

function joinSocket(socket: Socket, room: Room, player: RoomPlayer): void {
  player.socketId = socket.id;
  player.connected = true;
  player.disconnectedAt = null;
  socket.join(room.code);
  room.lastActivity = Date.now();
}

export function registerSocketHandlers(io: Server): void {
  io.on("connection", (socket) => {
    socket.on(
      "room:create",
      (payload: { name?: string; token?: TokenId; secret?: string }, ack?: (result: unknown) => void) => {
        try {
          const name = (payload?.name ?? "").trim().slice(0, 18);
          const token = payload?.token;
          const secret = payload?.secret;
          if (name.length < 1) throw new Error("Enter your name.");
          if (!token) throw new Error("Choose a token.");
          if (!secret || secret.length < 8) throw new Error("Invalid session.");

          const code = newCode();
          const player: RoomPlayer = {
            id: "p1",
            name,
            token,
            secret,
            socketId: socket.id,
            connected: true,
            disconnectedAt: null,
            isHost: true,
          };
          const room: Room = {
            code,
            hostId: player.id,
            players: [player],
            game: null,
            status: "lobby",
            createdAt: Date.now(),
            lastActivity: Date.now(),
            lastAutoAt: 0,
          };
          rooms.set(code, room);
          socket.join(code);
          ack?.({ ok: true, code });
          broadcastRoom(io, room);
        } catch (error) {
          const message = error instanceof Error ? error.message : "Could not create room.";
          socket.emit("room:error", { message });
          ack?.({ ok: false, message });
        }
      },
    );

    socket.on(
      "room:join",
      (
        payload: { code?: string; name?: string; token?: TokenId; secret?: string },
        ack?: (result: unknown) => void,
      ) => {
        try {
          const code = (payload?.code ?? "").trim().toUpperCase();
          const name = (payload?.name ?? "").trim().slice(0, 18);
          const token = payload?.token;
          const secret = payload?.secret;
          const room = rooms.get(code);
          if (!room) throw new Error("Room not found. Check the code.");
          if (room.status !== "lobby") throw new Error("That game has already started.");
          if (room.players.length >= 6) throw new Error("That room is full.");
          if (name.length < 1) throw new Error("Enter your name.");
          if (!token) throw new Error("Choose a token.");
          if (!secret || secret.length < 8) throw new Error("Invalid session.");
          if (room.players.some((player) => player.name.toLowerCase() === name.toLowerCase())) {
            throw new Error("That name is already taken in this room.");
          }
          if (room.players.some((player) => player.token === token)) {
            throw new Error("That token is already taken in this room.");
          }
          const player: RoomPlayer = {
            id: `p${room.players.length + 1}`,
            name,
            token,
            secret,
            socketId: socket.id,
            connected: true,
            disconnectedAt: null,
            isHost: false,
          };
          room.players.push(player);
          joinSocket(socket, room, player);
          ack?.({ ok: true, code });
          broadcastRoom(io, room);
        } catch (error) {
          const message = error instanceof Error ? error.message : "Could not join room.";
          socket.emit("room:error", { message });
          ack?.({ ok: false, message });
        }
      },
    );

    socket.on("room:rejoin", (payload: { code?: string; secret?: string }) => {
      const code = (payload?.code ?? "").trim().toUpperCase();
      const room = rooms.get(code);
      if (!room) {
        socket.emit("room:closed", { message: "That room no longer exists." });
        return;
      }
      const player = findPlayerBySecret(room, payload?.secret ?? "");
      if (!player) {
        socket.emit("room:closed", { message: "Your seat in that room is no longer available." });
        return;
      }
      joinSocket(socket, room, player);
      broadcastRoom(io, room);
    });

    socket.on("room:leave", (payload: { code?: string; secret?: string }) => {
      const room = rooms.get((payload?.code ?? "").trim().toUpperCase());
      if (!room) {
        socket.emit("room:left");
        return;
      }
      const player = findPlayerBySecret(room, payload?.secret ?? "");
      if (!player) {
        socket.emit("room:left");
        return;
      }
      if (room.status === "lobby") {
        room.players = room.players.filter((entry) => entry.id !== player.id);
        if (room.players.length === 0) {
          rooms.delete(room.code);
        } else {
          if (player.isHost) {
            const nextHost = room.players[0];
            nextHost.isHost = true;
            room.hostId = nextHost.id;
          }
          broadcastRoom(io, room);
        }
      } else {
        player.connected = false;
        player.socketId = null;
        player.disconnectedAt = Date.now();
        transferHostIfNeeded(room);
        broadcastRoom(io, room);
      }
      socket.leave(room.code);
      socket.emit("room:left");
    });

    socket.on(
      "game:start",
      (payload: { code?: string; secret?: string; config?: { settings?: GameSettings } }) => {
        const room = rooms.get((payload?.code ?? "").trim().toUpperCase());
        if (!room) {
          socket.emit("room:error", { message: "Room not found." });
          return;
        }
        const player = findPlayerBySecret(room, payload?.secret ?? "");
        if (!player) {
          socket.emit("room:error", { message: "You are not seated in this room." });
          return;
        }
        if (player.id !== room.hostId) {
          socket.emit("room:error", { message: "Only the host can start the game." });
          return;
        }
        if (room.status !== "lobby") {
          socket.emit("room:error", { message: "The game has already started." });
          return;
        }
        if (room.players.length < 2) {
          socket.emit("room:error", { message: "At least two players are needed." });
          return;
        }
        try {
          const settings = payload?.config?.settings;
          if (!settings) throw new Error("Game settings are missing.");
          const game = createGame({
            id: `online-${room.code}-${Date.now().toString(36)}`,
            players: room.players.map((entry) => ({
              name: entry.name,
              token: entry.token,
              isAI: false,
            })),
            settings,
          });
          room.game = game;
          room.status = "playing";
          room.lastActivity = Date.now();
          broadcastRoom(io, room);
        } catch (error) {
          socket.emit("room:error", {
            message: error instanceof Error ? error.message : "Could not start the game.",
          });
        }
      },
    );

    socket.on(
      "game:action",
      (payload: { code?: string; secret?: string; action?: GameAction }) => {
        const room = rooms.get((payload?.code ?? "").trim().toUpperCase());
        if (!room || !room.game) {
          socket.emit("room:error", { message: "Game not found." });
          return;
        }
        const player = findPlayerBySecret(room, payload?.secret ?? "");
        if (!player) {
          socket.emit("room:error", { message: "You are not seated in this room." });
          return;
        }
        if (!payload.action) return;
        const requiredActor = actorForAction(room.game, payload.action);
        if (requiredActor !== player.id) {
          socket.emit("room:error", { message: "It is not your action to take." });
          return;
        }
        try {
          const next = reduce(room.game, payload.action);
          room.game = next;
          if (next.phase === "game-over") room.status = "finished";
          room.lastActivity = Date.now();
          broadcastRoom(io, room);
        } catch (error) {
          socket.emit("room:error", {
            message: error instanceof Error ? error.message : "That move is not legal.",
          });
        }
      },
    );

    socket.on("disconnect", () => {
      for (const room of rooms.values()) {
        const player = room.players.find((entry) => entry.socketId === socket.id);
        if (!player) continue;
        player.connected = false;
        player.socketId = null;
        player.disconnectedAt = Date.now();
        transferHostIfNeeded(room);
        broadcastRoom(io, room);
      }
    });
  });

  setInterval(() => {
    const now = Date.now();
    for (const [code, room] of rooms) {
      const anyConnected = room.players.some((player) => player.connected);
      if (!anyConnected && now - room.lastActivity > 15 * 60 * 1000) {
        rooms.delete(code);
        continue;
      }
      if (room.status !== "playing" || !room.game) continue;
      const actorId = actorForState(room.game);
      if (!actorId) continue;
      const actor = room.players.find((player) => player.id === actorId);
      if (!actor || actor.connected || !actor.disconnectedAt) continue;
      if (now - actor.disconnectedAt < 10000) continue;
      if (now - room.lastAutoAt < 1800) continue;
      room.lastAutoAt = now;
      let action = decideAI(room.game, actorId);
      if (!action) action = fallbackAction(room.game);
      if (!action) continue;
      try {
        const next = reduce(room.game, action);
        room.game = next;
        if (next.phase === "game-over") room.status = "finished";
        room.lastActivity = Date.now();
        broadcastRoom(io, room);
      } catch {
        const fallback = fallbackAction(room.game);
        if (!fallback) continue;
        try {
          const next = reduce(room.game, fallback);
          room.game = next;
          if (next.phase === "game-over") room.status = "finished";
          room.lastActivity = Date.now();
          broadcastRoom(io, room);
        } catch {
          // Ignore and retry on the next sweep.
        }
      }
    }
  }, 5000).unref?.();
}
