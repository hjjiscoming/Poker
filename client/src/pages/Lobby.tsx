import { useState } from 'react';
import { socket } from '../socket';
import { useGameStore } from '../store';
import { Room } from '../types';

interface Props {
  onEnterTable: () => void;
}

export default function Lobby({ onEnterTable }: Props) {
  const [name, setName] = useState('');
  const [roomCode, setRoomCode] = useState('');
  const [mode, setMode] = useState<'create' | 'join'>('create');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const { connected, setRoom, setPlayerInfo } = useGameStore();

  const handleCreate = () => {
    if (!name.trim()) return;
    setLoading(true);
    setError('');
    socket.emit('create_room', { playerName: name.trim() }, (room: Room) => {
      setPlayerInfo(room.players[0].id, name.trim());
      setRoom(room);
      setLoading(false);
      onEnterTable();
    });
  };

  const handleJoin = () => {
    if (!name.trim() || !roomCode.trim()) return;
    setLoading(true);
    setError('');
    socket.emit('join_room', { roomCode: roomCode.trim().toUpperCase(), playerName: name.trim() }, (result: { success: boolean; room?: Room; error?: string }) => {
      setLoading(false);
      if (result.success && result.room) {
        const player = result.room.players[result.room.players.length - 1];
        setPlayerInfo(player.id, name.trim());
        setRoom(result.room);
        onEnterTable();
      } else {
        setError(result.error || 'Failed to join room');
      }
    });
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-gray-900 via-green-950 to-gray-900">
      <div className="bg-gray-800/80 backdrop-blur rounded-2xl p-8 w-full max-w-md border border-gray-700 shadow-2xl">
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-gold mb-2">♠ 德州扑克 ♥</h1>
          <p className="text-gray-400">好友局 · 私人房间</p>
        </div>

        {/* Connection indicator */}
        <div className="flex items-center justify-center gap-2 mb-6 text-sm">
          <span className={`w-2 h-2 rounded-full ${connected ? 'bg-green-500' : 'bg-red-500'}`} />
          <span className="text-gray-400">{connected ? '已连接' : '连接中...'}</span>
        </div>

        {/* Nickname input */}
        <input
          type="text"
          placeholder="输入你的昵称"
          value={name}
          onChange={e => { setName(e.target.value); setError(''); }}
          maxLength={12}
          className="w-full px-4 py-3 rounded-lg bg-gray-700 border border-gray-600 text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-gold mb-4"
        />

        {/* Mode tabs */}
        <div className="flex mb-4 bg-gray-700 rounded-lg p-1">
          <button
            onClick={() => setMode('create')}
            className={`flex-1 py-2 rounded-md text-sm font-medium transition ${mode === 'create' ? 'bg-gold text-gray-900' : 'text-gray-400 hover:text-white'}`}
          >
            创建房间
          </button>
          <button
            onClick={() => setMode('join')}
            className={`flex-1 py-2 rounded-md text-sm font-medium transition ${mode === 'join' ? 'bg-gold text-gray-900' : 'text-gray-400 hover:text-white'}`}
          >
            加入房间
          </button>
        </div>

        {/* Room code input (join mode) */}
        {mode === 'join' && (
          <input
            type="text"
            placeholder="输入房间码 (如: A3KQ)"
            value={roomCode}
            onChange={e => { setRoomCode(e.target.value.toUpperCase()); setError(''); }}
            maxLength={4}
            className="w-full px-4 py-3 rounded-lg bg-gray-700 border border-gray-600 text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-gold mb-4 uppercase tracking-widest text-center text-lg font-bold"
          />
        )}

        {error && (
          <p className="text-red-400 text-sm mb-4 text-center">{error}</p>
        )}

        <button
          onClick={mode === 'create' ? handleCreate : handleJoin}
          disabled={loading || !name.trim() || (mode === 'join' && !roomCode.trim())}
          className="w-full py-3 rounded-lg font-bold text-lg bg-gold text-gray-900 hover:bg-gold-dark transition disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {loading ? '处理中...' : mode === 'create' ? '创建房间' : '加入房间'}
        </button>

        <p className="text-gray-500 text-xs text-center mt-4">
          {mode === 'create' ? '创建房间后分享房间码给好友' : '向房主索要4位房间码'}
        </p>
      </div>
    </div>
  );
}
