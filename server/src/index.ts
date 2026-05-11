import express from 'express';
import http from 'http';
import path from 'path';
import cors from 'cors';
import { Server, Socket } from 'socket.io';
import {
  createRoom, joinRoom, removePlayer, startGame,
  handlePlayerAction, getRoom
} from './room-manager';
import { getValidActions } from './game/engine';
import { ClientToServerEvents, ServerToClientEvents, GameState, PlayerState } from './types';

const PORT = process.env.PORT || 3001;
const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5173';
const isProduction = process.env.NODE_ENV === 'production';

const app = express();
app.use(cors());
app.use(express.json());

// In production, serve the built client files
if (isProduction) {
  const clientPath = path.join(__dirname, '../../client/dist');
  app.use(express.static(clientPath));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(clientPath, 'index.html'));
  });
}

const server = http.createServer(app);

const io = new Server<ClientToServerEvents, ServerToClientEvents>(server, {
  cors: { origin: CLIENT_URL, methods: ['GET', 'POST'] },
});

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' });
});

io.on('connection', (socket) => {
  let currentRoomCode: string | null = null;
  let currentPlayerId: string | null = null;

  socket.on('create_room', ({ playerName }, callback) => {
    const room = createRoom(playerName);
    currentRoomCode = room.code;
    currentPlayerId = room.players[0].id;

    socket.join(room.code);
    socket.data.playerId = room.players[0].id;
    socket.data.playerName = playerName;

    callback(room);
  });

  socket.on('join_room', ({ roomCode, playerName }, callback) => {
    const result = joinRoom(roomCode, playerName);
    if (!result.success || !result.room) {
      callback(result);
      return;
    }

    const room = result.room;
    const player = room.players[room.players.length - 1];
    currentRoomCode = room.code;
    currentPlayerId = player.id;

    socket.join(room.code);
    socket.data.playerId = player.id;
    socket.data.playerName = playerName;

    callback({ success: true, room });
    socket.to(room.code).emit('player_joined', player);
    socket.to(room.code).emit('room_updated', room);
  });

  socket.on('start_game', () => {
    if (!currentRoomCode) return;
    const room = getRoom(currentRoomCode);
    if (!room) return;

    const player = room.players.find(p => p.id === currentPlayerId);
    if (!player?.isRoomOwner) {
      socket.emit('error', 'Only the room owner can start the game');
      return;
    }

    const state = startGame(room);
    if (!state) {
      socket.emit('error', 'Need at least 2 players to start');
      return;
    }

    broadcastGameState(room.code, state);

    const firstPlayer = state.players[state.currentPlayerIndex];
    const validActions = getValidActions(state, firstPlayer.id);
    io.to(room.code).emit('player_action_required', {
      playerId: firstPlayer.id,
      validActions,
    });
  });

  socket.on('player_action', ({ action }, callback) => {
    if (!currentRoomCode || !currentPlayerId) return;
    const room = getRoom(currentRoomCode);
    if (!room || !room.gameState) return;

    try {
      if (room.gameState.players[room.gameState.currentPlayerIndex]?.id !== currentPlayerId) {
        callback?.({ success: false, error: 'Not your turn' });
        return;
      }

      const result = handlePlayerAction(room, currentPlayerId, action);

      // Broadcast full game state including sanitized player info
      broadcastGameState(room.code, result.state);

      if (result.state.phase === 'finished') {
        io.to(room.code).emit('hand_ended', sanitizeForBroadcast(result.state));
      } else if (result.actionRequired) {
        io.to(room.code).emit('player_action_required', {
          playerId: result.actionRequired.playerId,
          validActions: result.actionRequired.validActions,
        });
      }

      callback?.({ success: true });
    } catch (err: any) {
      callback?.({ success: false, error: err.message });
    }
  });

  socket.on('leave_room', () => {
    handlePlayerLeave();
  });

  socket.on('rebuy_player', ({ playerId, amount }, callback) => {
    if (!currentRoomCode) return;
    const room = getRoom(currentRoomCode);
    if (!room) return;

    // Only room owner can rebuy
    const requester = room.players.find(p => p.id === currentPlayerId);
    if (!requester?.isRoomOwner) {
      callback?.({ success: false, error: 'Only the room owner can rebuy' });
      return;
    }

    const target = room.players.find(p => p.id === playerId);
    if (!target) {
      callback?.({ success: false, error: 'Player not found' });
      return;
    }

    target.chips += amount;
    target.isSittingOut = false;

    // If a game is in progress, also update the game state's player chips
    if (room.gameState) {
      const gp = room.gameState.players.find(p => p.id === playerId);
      if (gp) gp.chips = target.chips;
    }

    callback?.({ success: true });
    io.to(room.code).emit('room_updated', room);
    if (room.gameState) {
      broadcastGameState(room.code, room.gameState);
    }
  });

  socket.on('disconnect', () => {
    handlePlayerLeave();
  });

  function handlePlayerLeave() {
    if (!currentRoomCode || !currentPlayerId) return;
    const room = getRoom(currentRoomCode);
    if (!room) return;

    removePlayer(room, currentPlayerId);
    socket.leave(currentRoomCode);
    socket.to(currentRoomCode).emit('player_left', currentPlayerId);
    socket.to(currentRoomCode).emit('room_updated', room);

    currentRoomCode = null;
    currentPlayerId = null;
  }
});

/** Broadcast game state: public data to all, hole cards privately to each player */
function broadcastGameState(roomCode: string, state: GameState) {
  const room = io.sockets.adapter.rooms.get(roomCode);
  if (!room) return;

  const publicState = sanitizeForBroadcast(state);

  for (const socketId of room) {
    const sock = io.sockets.sockets.get(socketId);
    if (!sock) continue;

    const playerId = sock.data.playerId;
    const player = state.players.find(p => p.id === playerId);

    // Build state with this player's hole cards
    const personalState = {
      ...publicState,
      players: publicState.players.map((p: any) => {
        if (p.id === playerId && player) {
          return { ...p, holeCards: player.holeCards };
        }
        return p;
      }),
    };

    sock.emit('game_state', personalState);
  }
}

function sanitizeForBroadcast(state: GameState) {
  return {
    ...state,
    deck: [], // hide deck
    players: state.players.map(p => ({
      ...p,
      holeCards: [], // hide hole cards (sent privately)
    })),
  };
}

server.listen(PORT, () => {
  console.log(`Poker server running on port ${PORT}`);
  setInterval(() => {
    const { cleanupEmptyRooms } = require('./room-manager');
    cleanupEmptyRooms();
  }, 5 * 60 * 1000);
});
