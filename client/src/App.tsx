import { useEffect, useState } from 'react';
import { socket, connect } from './socket';
import { useGameStore } from './store';
import Lobby from './pages/Lobby';
import GameTable from './pages/GameTable';

type View = 'lobby' | 'table';

export default function App() {
  const [view, setView] = useState<View>('lobby');
  const { setConnected, setRoom, setGameState, setValidActions, setCurrentTurnPlayerId, setPlayerInfo, reset } = useGameStore();

  useEffect(() => {
    connect();

    socket.on('connect', () => setConnected(true));
    socket.on('disconnect', () => setConnected(false));

    socket.on('room_joined', (room) => {
      setRoom(room);
      setView('table');
    });

    socket.on('room_updated', (room) => {
      setRoom(room);
    });

    socket.on('game_started', (state) => {
      setGameState(state);
    });

    socket.on('game_state', (state) => {
      setGameState(state);
    });

    socket.on('player_action_required', ({ playerId, validActions }) => {
      setCurrentTurnPlayerId(playerId);
      setValidActions(validActions);
    });

    socket.on('hand_ended', (state) => {
      setGameState(state);
      setCurrentTurnPlayerId(null);
      setValidActions(null);
    });

    socket.on('error', (message) => {
      alert(message);
    });

    socket.on('player_joined', () => {});
    socket.on('player_left', () => {});

    return () => {
      socket.off('connect');
      socket.off('disconnect');
      socket.off('room_joined');
      socket.off('room_updated');
      socket.off('game_started');
      socket.off('game_state');
      socket.off('player_action_required');
      socket.off('hand_ended');
      socket.off('error');
      socket.off('player_joined');
      socket.off('player_left');
    };
  }, []);

  const handleLeave = () => {
    socket.emit('leave_room');
    reset();
    setView('lobby');
  };

  return (
    <div className="min-h-screen bg-gray-900 text-white">
      {view === 'lobby' ? (
        <Lobby onEnterTable={() => setView('table')} />
      ) : (
        <GameTable onLeave={handleLeave} />
      )}
    </div>
  );
}
