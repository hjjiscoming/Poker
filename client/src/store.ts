import { create } from 'zustand';
import { Room, GameState, ValidActions, PlayerState } from './types';

interface GameStore {
  // Connection state
  connected: boolean;
  setConnected: (v: boolean) => void;

  // Player info
  playerId: string | null;
  playerName: string | null;
  setPlayerInfo: (id: string, name: string) => void;

  // Room state
  room: Room | null;
  setRoom: (room: Room | null) => void;

  // Game state
  gameState: GameState | null;
  setGameState: (state: GameState | null) => void;

  // Valid actions for current player
  validActions: ValidActions | null;
  setValidActions: (actions: ValidActions | null) => void;

  // Current turn player ID
  currentTurnPlayerId: string | null;
  setCurrentTurnPlayerId: (id: string | null) => void;

  // Reset
  reset: () => void;
}

export const useGameStore = create<GameStore>((set) => ({
  connected: false,
  setConnected: (v) => set({ connected: v }),

  playerId: null,
  playerName: null,
  setPlayerInfo: (id, name) => set({ playerId: id, playerName: name }),

  room: null,
  setRoom: (room) => set({ room }),

  gameState: null,
  setGameState: (state) => set({ gameState: state }),

  validActions: null,
  setValidActions: (actions) => set({ validActions: actions }),

  currentTurnPlayerId: null,
  setCurrentTurnPlayerId: (id) => set({ currentTurnPlayerId: id }),

  reset: () => set({
    room: null,
    gameState: null,
    validActions: null,
    currentTurnPlayerId: null,
  }),
}));
