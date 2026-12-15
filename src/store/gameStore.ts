"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { decideAI } from "@/game/ai";
import { createGame, reduce, GameError } from "@/game/engine";
import type {
  CardDeck,
  GameAction,
  GameConfig,
  GameState,
  RoomSnapshot,
  TradeOffer,
} from "@/game/types";
import { getSocket } from "@/lib/socket";
import { formatMoney, uid } from "@/lib/utils";

export type GameMode = "local" | "ai" | "online";
export type Screen = "setup" | "game";
export type ModalKind = "manage" | "trade" | "rules" | null;

export interface Toast {
  id: string;
  message: string;
  tone: "info" | "error" | "success";
}

export interface CardReveal {
  key: string;
  deck: CardDeck;
  cardId: string;
  title: string;
  description: string;
}

export interface OnlineState {
  connected: boolean;
  code: string | null;
  secret: string | null;
  playerId: string | null;
  isHost: boolean;
  room: RoomSnapshot | null;
  error: string | null;
  pending: boolean;
}

interface GameStore {
  game: GameState | null;
  mode: GameMode;
  viewerId: string | null;
  screen: Screen;
  hydrated: boolean;
  busy: boolean;
  rolling: boolean;
  movement: { playerId: string; path: number[]; index: number } | null;
  displayPositions: Record<string, number>;
  cardReveal: CardReveal | null;
  toast: Toast | null;
  modal: ModalKind;
  online: OnlineState;
  lastSavedAt: number | null;

  startGame: (config: GameConfig, mode: GameMode, viewerId?: string | null) => void;
  dispatch: (action: GameAction) => void;
  runAI: () => void;
  applyServerState: (game: GameState) => void;
  setMode: (mode: GameMode) => void;
  setModal: (modal: ModalKind) => void;
  notify: (message: string, tone?: Toast["tone"]) => void;
  dismissToast: (id?: string) => void;
  dismissCard: () => void;
  resetGame: () => void;
  markHydrated: () => void;

  initOnline: () => void;
  createRoom: (name: string, token: string) => void;
  joinRoom: (code: string, name: string, token: string) => void;
  startOnlineGame: (config: Omit<GameConfig, "players">) => void;
  leaveRoom: () => void;
  sendOnlineAction: (action: GameAction) => void;
}

const defaultOnline: OnlineState = {
  connected: false,
  code: null,
  secret: null,
  playerId: null,
  isHost: false,
  room: null,
  error: null,
  pending: false,
};

const presentationTimers: Array<ReturnType<typeof setTimeout>> = [];

function clearTimers(): void {
  while (presentationTimers.length) {
    const timer = presentationTimers.pop();
    if (timer) clearTimeout(timer);
  }
}

function schedule(fn: () => void, ms: number): void {
  if (typeof window === "undefined") return;
  const timer = setTimeout(() => {
    fn();
  }, ms);
  presentationTimers.push(timer);
}

interface MutableStoreApi {
  getState: () => GameStore;
  setState: (partial: Partial<GameStore> | ((state: GameStore) => Partial<GameStore>)) => void;
}

function presentTransition(store: MutableStoreApi, prev: GameState, next: GameState): void {
  const newLogs = next.log.filter((entry) => entry.seq >= prev.logSeq);
  if (newLogs.length === 0) return;

  const rollLog = newLogs.find((entry) => entry.type === "roll");
  const moveLogs = newLogs.filter((entry) => entry.type === "move");
  const cardLog = [...newLogs]
    .reverse()
    .find((entry) => entry.type === "card" && entry.data && typeof entry.data.cardId === "string");

  let cursor = rollLog ? 700 : 0;
  const displayPositions: Record<string, number> = {};
  let hasMovement = false;

  if (rollLog) {
    store.setState({ rolling: true });
    schedule(() => store.setState({ rolling: false }), 700);
  }

  for (const moveLog of moveLogs) {
    const data = moveLog.data as { from?: number; path?: number[]; to?: number } | undefined;
    const playerId = moveLog.playerId;
    if (!playerId || !data || typeof data.from !== "number") continue;
    const path = Array.isArray(data.path) && data.path.length ? data.path : [data.to ?? next.players.find((p) => p.id === playerId)?.position ?? 0];
    hasMovement = true;
    displayPositions[playerId] = data.from;
    const segmentStart = cursor;
    path.forEach((tileIndex, index) => {
      schedule(() => {
        store.setState((current) => ({
          displayPositions: { ...current.displayPositions, [playerId]: tileIndex },
          movement: { playerId, path, index },
        }));
      }, segmentStart + (index + 1) * 115);
    });
    cursor = segmentStart + path.length * 115 + 140;
    schedule(() => {
      store.setState((current) => {
        const positions = { ...current.displayPositions };
        delete positions[playerId];
        return { displayPositions: positions };
      });
    }, cursor);
  }

  if (cardLog) {
    const data = cardLog.data as { cardId: string; deck: CardDeck; title: string; description: string };
    const key = cardLog.id;
    schedule(() => {
      store.setState({
        cardReveal: {
          key,
          deck: data.deck,
          cardId: data.cardId,
          title: data.title,
          description: data.description,
        },
      });
      schedule(() => {
        const current = store.getState().cardReveal;
        if (current?.key === key) store.setState({ cardReveal: null });
      }, 5000);
    }, Math.max(cursor, 250));
  }

  if (hasMovement || rollLog) {
    store.setState({
      displayPositions: { ...store.getState().displayPositions, ...displayPositions },
      busy: true,
      movement: null,
    });
    schedule(() => {
      store.setState({ busy: false, movement: null });
    }, Math.max(750, cursor + 180));
  }
}

function fallbackAIAction(state: GameState): GameAction | null {
  switch (state.phase) {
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
      const auction = state.auction;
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

export function aiActorFor(state: GameState): string | null {
  if (state.phase === "game-over") return null;
  if (state.phase === "awaiting-trade") {
    const offer = state.pendingTrade;
    if (!offer) return null;
    const target = state.players.find((player) => player.id === offer.toId);
    return target?.isAI ? target.id : null;
  }
  if (state.phase === "auction") {
    const bidderId = state.auction?.currentBidderId;
    const bidder = state.players.find((player) => player.id === bidderId);
    return bidder?.isAI ? bidder.id : null;
  }
  if (state.phase === "awaiting-debt") {
    const debtorId = state.pendingDebt?.debtorId;
    const debtor = state.players.find((player) => player.id === debtorId);
    return debtor?.isAI ? debtor.id : null;
  }
  const current = state.players[state.currentPlayerIndex];
  return current?.isAI ? current.id : null;
}

let listenersReady = false;

export const useGameStore = create<GameStore>()(
  persist(
    (set, get) => ({
      game: null,
      mode: "local",
      viewerId: null,
      screen: "setup",
      hydrated: false,
      busy: false,
      rolling: false,
      movement: null,
      displayPositions: {},
      cardReveal: null,
      toast: null,
      modal: null,
      online: { ...defaultOnline },
      lastSavedAt: null,

      markHydrated: () => set({ hydrated: true }),

      startGame: (config, mode, viewerId = null) => {
        clearTimers();
        const game = createGame(config);
        set({
          game,
          mode,
          viewerId,
          screen: "game",
          busy: false,
          rolling: false,
          movement: null,
          displayPositions: {},
          cardReveal: null,
          toast: null,
          modal: null,
          lastSavedAt: Date.now(),
        });
      },

      dispatch: (action) => {
        const state = get();
        if (!state.game) return;
        if (state.mode === "online") {
          state.sendOnlineAction(action);
          return;
        }
        if (state.busy) {
          state.notify("Wait for the action to finish.", "info");
          return;
        }
        try {
          const next = reduce(state.game, action);
          set({ game: next, lastSavedAt: Date.now(), toast: null });
          presentTransition(useGameStore, state.game, next);
        } catch (error) {
          const message = error instanceof GameError ? error.message : "That action could not be completed.";
          state.notify(message, "error");
        }
      },

      runAI: () => {
        const state = get();
        if (!state.game || state.mode !== "ai" || state.busy) return;
        const actorId = aiActorFor(state.game);
        if (!actorId) return;
        let action = decideAI(state.game, actorId);
        if (!action) action = fallbackAIAction(state.game);
        if (!action) return;
        try {
          const next = reduce(state.game, action);
          set({ game: next, lastSavedAt: Date.now() });
          presentTransition(useGameStore, state.game, next);
        } catch {
          // A stale AI decision should never freeze the game: roll/end turn instead.
          const fallback = fallbackAIAction(state.game);
          if (fallback) {
            try {
              const next = reduce(state.game, fallback);
              set({ game: next, lastSavedAt: Date.now() });
              presentTransition(useGameStore, state.game, next);
            } catch {
              // ignore
            }
          }
        }
      },

      applyServerState: (game) => {
        const state = get();
        if (!state.game) {
          set({ game, lastSavedAt: Date.now() });
          return;
        }
        if (game.updatedAt < state.game.updatedAt) return;
        set({ game, lastSavedAt: Date.now() });
        presentTransition(useGameStore, state.game, game);
      },

      setMode: (mode) => {
        set({ mode });
        if (mode === "online") get().initOnline();
      },

      setModal: (modal) => set({ modal }),

      notify: (message, tone = "info") => {
        const toast: Toast = { id: uid("toast"), message, tone };
        set({ toast });
        schedule(() => {
          if (get().toast?.id === toast.id) set({ toast: null });
        }, 4200);
      },

      dismissToast: (id) => {
        if (!id || get().toast?.id === id) set({ toast: null });
      },

      dismissCard: () => set({ cardReveal: null }),

      resetGame: () => {
        clearTimers();
        set({
          game: null,
          mode: "local",
          viewerId: null,
          screen: "setup",
          busy: false,
          rolling: false,
          movement: null,
          displayPositions: {},
          cardReveal: null,
          modal: null,
          toast: null,
          lastSavedAt: null,
          online: { ...defaultOnline },
        });
      },

      initOnline: () => {
        if (typeof window === "undefined") return;
        const socket = getSocket();
        if (!listenersReady) {
          listenersReady = true;
          socket.on("connect", () => {
            set((state) => ({ online: { ...state.online, connected: true, error: null } }));
            const online = get().online;
            if (!online.pending && online.code && online.secret && online.playerId) {
              socket.emit("room:rejoin", { code: online.code, secret: online.secret });
            }
          });
          socket.on("disconnect", () => {
            set((state) => ({ online: { ...state.online, connected: false } }));
          });
          socket.on("connect_error", () => {
            set((state) => ({
              online: { ...state.online, connected: false, pending: false, error: "Cannot reach the game server." },
            }));
          });
          socket.on(
            "room:update",
            (payload: { room: RoomSnapshot; you?: { playerId: string; isHost: boolean } }) => {
              const room = payload.room;
              set((state) => ({
                mode: "online",
                online: {
                  ...state.online,
                  connected: true,
                  pending: false,
                  error: null,
                  code: room.code,
                  playerId: payload.you?.playerId ?? state.online.playerId,
                  isHost: payload.you?.isHost ?? state.online.isHost,
                  room,
                },
                viewerId: payload.you?.playerId ?? state.viewerId,
                screen: room.game ? "game" : state.screen,
              }));
              if (room.game) get().applyServerState(room.game);
              else set({ screen: "setup" });
            },
          );
          socket.on("room:error", (payload: { message: string }) => {
            set((state) => ({ online: { ...state.online, pending: false, error: payload.message } }));
            get().notify(payload.message, "error");
          });
          socket.on("room:left", () => {
            set({
              online: { ...defaultOnline, connected: get().online.connected },
              screen: "setup",
              game: null,
              viewerId: null,
              mode: "local",
            });
          });
          socket.on("room:closed", (payload: { message?: string }) => {
            get().notify(payload?.message ?? "The room was closed.", "error");
            set({
              online: { ...defaultOnline, connected: get().online.connected },
              screen: "setup",
              game: null,
              viewerId: null,
              mode: "local",
            });
          });
        }
        if (!socket.connected) socket.connect();
        set((state) => ({ online: { ...state.online, pending: state.online.pending } }));
      },

      createRoom: (name, token) => {
        get().initOnline();
        const secret = uid("secret");
        set((state) => ({
          online: { ...state.online, secret, pending: true, error: null },
          mode: "online",
          screen: "setup",
        }));
        getSocket().emit("room:create", { name, token, secret });
      },

      joinRoom: (code, name, token) => {
        get().initOnline();
        const secret = uid("secret");
        set((state) => ({
          online: { ...state.online, secret, code: code.trim().toUpperCase(), pending: true, error: null },
          mode: "online",
          screen: "setup",
        }));
        getSocket().emit("room:join", {
          code: code.trim().toUpperCase(),
          name,
          token,
          secret,
        });
      },

      startOnlineGame: (config) => {
        const online = get().online;
        if (!online.code || !online.secret) return;
        getSocket().emit("game:start", {
          code: online.code,
          secret: online.secret,
          config,
        });
      },

      leaveRoom: () => {
        const online = get().online;
        if (online.code && online.secret && get().online.connected) {
          getSocket().emit("room:leave", { code: online.code, secret: online.secret });
        }
        set({
          online: { ...defaultOnline, connected: get().online.connected },
          screen: "setup",
          game: null,
          viewerId: null,
          mode: "local",
        });
      },

      sendOnlineAction: (action) => {
        const online = get().online;
        if (!online.code || !online.secret) {
          get().notify("You are not connected to a room.", "error");
          return;
        }
        if (!online.connected) {
          get().notify("Connection lost — trying to reconnect.", "error");
          return;
        }
        getSocket().emit("game:action", {
          code: online.code,
          secret: online.secret,
          action,
        });
      },
    }),
    {
      name: "monopoly-save-v1",
      skipHydration: true,
      partialize: (state) => ({
        game: state.game,
        mode: state.mode,
        viewerId: state.viewerId,
        screen: state.screen,
        lastSavedAt: state.lastSavedAt,
        online: {
          ...defaultOnline,
          code: state.online.code,
          secret: state.online.secret,
          playerId: state.online.playerId,
          isHost: state.online.isHost,
        },
      }),
    },
  ),
);

export function describeTrade(offer: TradeOffer, state: GameState): string {
  const from = state.players.find((player) => player.id === offer.fromId);
  const to = state.players.find((player) => player.id === offer.toId);
  return `${from?.name ?? "Player"} offered ${formatMoney(offer.giveCash)} to ${to?.name ?? "Player"}`;
}
