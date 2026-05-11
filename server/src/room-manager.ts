import { v4 as uuid } from 'uuid';
import { Room, RoomSettings, PlayerState, GameState } from './types';
import { createInitialState, startNewHand, processAction, getValidActions } from './game/engine';

const ROOM_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no I,O,0,1 to avoid confusion
const ROOM_CODE_LENGTH = 4;

const rooms = new Map<string, Room>();

export function generateRoomCode(): string {
  let code: string;
  do {
    code = '';
    for (let i = 0; i < ROOM_CODE_LENGTH; i++) {
      code += ROOM_CODE_CHARS[Math.floor(Math.random() * ROOM_CODE_CHARS.length)];
    }
  } while (getRoomByCode(code) !== undefined);
  return code;
}

export function getRoomByCode(code: string): Room | undefined {
  return rooms.get(code.toUpperCase());
}

export function getRoom(id: string): Room | undefined {
  return rooms.get(id);
}

const defaultSettings: RoomSettings = {
  maxPlayers: 8,
  smallBlind: 10,
  bigBlind: 20,
  startingChips: 1000,
  minPlayers: 2,
};

export function createRoom(playerName: string): Room {
  const code = generateRoomCode();
  const roomId = uuid();

  const owner: PlayerState = {
    id: uuid(),
    name: playerName,
    chips: defaultSettings.startingChips,
    holeCards: [],
    currentBet: 0,
    totalBet: 0,
    folded: false,
    isAllIn: false,
    isSittingOut: false,
    hasActedThisRound: false,
    seatIndex: 0,
    isRoomOwner: true,
  };

  const room: Room = {
    id: roomId,
    code,
    players: [owner],
    gameState: null,
    settings: { ...defaultSettings },
    lastDealerIndex: -1,
  };

  rooms.set(code, room);
  return room;
}

export function joinRoom(roomCode: string, playerName: string): { success: boolean; room?: Room; error?: string } {
  const room = getRoomByCode(roomCode);
  if (!room) return { success: false, error: 'Room not found' };
  if (room.players.length >= room.settings.maxPlayers)
    return { success: false, error: 'Room is full' };
  if (room.gameState?.phase === 'playing')
    return { success: false, error: 'Game already in progress' };

  const takenSeats = new Set(room.players.map(p => p.seatIndex));
  let seatIndex = 0;
  while (takenSeats.has(seatIndex) && seatIndex < room.settings.maxPlayers) seatIndex++;

  const player: PlayerState = {
    id: uuid(),
    name: playerName,
    chips: room.settings.startingChips,
    holeCards: [],
    currentBet: 0,
    totalBet: 0,
    folded: false,
    isAllIn: false,
    isSittingOut: false,
    hasActedThisRound: false,
    seatIndex,
    isRoomOwner: false,
  };

  room.players.push(player);
  return { success: true, room };
}

export function removePlayer(room: Room, playerId: string): void {
  room.players = room.players.filter(p => p.id !== playerId);

  // If room owner left, assign new owner
  if (room.players.length > 0 && !room.players.some(p => p.isRoomOwner)) {
    room.players[0].isRoomOwner = true;
  }

  // Cancel game if not enough players
  if (room.gameState && room.players.length < room.settings.minPlayers) {
    room.gameState.phase = 'waiting';
  }
}

export function startGame(room: Room): GameState | null {
  const activePlayers = room.players.filter(p => !p.isSittingOut && p.chips > 0);
  if (activePlayers.length < room.settings.minPlayers) return null;

  // Sync chips from previous game state (if any) back to room.players
  if (room.gameState && room.gameState.phase === 'finished') {
    for (const gp of room.gameState.players) {
      const rp = room.players.find(p => p.id === gp.id);
      if (rp) rp.chips = gp.chips;
    }
  }

  let state = createInitialState(room.settings);
  state.players = room.players.map(p => ({ ...p }));
  state.dealerIndex = room.lastDealerIndex; // carry over dealer position
  state = startNewHand(state, room.settings);
  room.lastDealerIndex = state.dealerIndex; // persist for next hand
  room.gameState = state;
  return state;
}

export function handlePlayerAction(
  room: Room,
  playerId: string,
  action: { type: 'fold' | 'check' | 'call' | 'raise' | 'allin'; amount: number }
): { state: GameState; actionRequired?: { playerId: string; validActions: any } } {
  if (!room.gameState) throw new Error('No game in progress');

  const validActions = getValidActions(room.gameState, playerId);
  // Validate action
  if (action.type === 'check' && !validActions.canCheck) throw new Error('Cannot check');
  if (action.type === 'call' && !validActions.canCall) throw new Error('Cannot call');
  if (action.type === 'raise' && !validActions.canRaise) throw new Error('Cannot raise');

  let newState = processAction(room.gameState, playerId, action, room.settings);
  room.gameState = newState;

  const result: { state: GameState; actionRequired?: { playerId: string; validActions: any } } = { state: newState };

  // If hand is finished, start a new one
  if (newState.phase === 'finished') {
    room.gameState = newState;
    return result;
  }

  // Check if next player needs to act
  if (newState.phase === 'playing') {
    const currentPlayer = newState.players[newState.currentPlayerIndex];
    if (currentPlayer && !currentPlayer.folded && !currentPlayer.isAllIn) {
      result.actionRequired = {
        playerId: currentPlayer.id,
        validActions: getValidActions(newState, currentPlayer.id),
      };
    }
  }

  return result;
}

export function cleanupEmptyRooms(): void {
  for (const [code, room] of rooms) {
    if (room.players.length === 0) {
      rooms.delete(code);
    }
  }
}
