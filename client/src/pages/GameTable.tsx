import { useState, useEffect } from 'react';
import { socket } from '../socket';
import { useGameStore } from '../store';
import { Round, GameState, PlayerState } from '../types';
import CardView from '../components/CardView';
import PlayerSeat from '../components/PlayerSeat';
import ActionPanel from '../components/ActionPanel';

interface Props {
  onLeave: () => void;
}

const SEAT_POSITIONS = [
  { x: 50, y: 88 },  // 0 - bottom
  { x: 18, y: 72 },  // 1 - bottom left
  { x: 5, y: 45 },   // 2 - left
  { x: 18, y: 18 },  // 3 - top left
  { x: 50, y: 5 },   // 4 - top
  { x: 82, y: 18 },  // 5 - top right
  { x: 95, y: 45 },  // 6 - right
  { x: 82, y: 72 },  // 7 - bottom right
];

const ROUND_NAMES: Record<Round, string> = {
  [Round.Preflop]: '翻牌前',
  [Round.Flop]: '翻牌',
  [Round.Turn]: '转牌',
  [Round.River]: '河牌',
  [Round.Showdown]: '摊牌',
};

export default function GameTable({ onLeave }: Props) {
  const { room, gameState, playerId, validActions, currentTurnPlayerId } = useGameStore();
  const [showRoomCode, setShowRoomCode] = useState(true);
  const [message, setMessage] = useState('');

  const me = room?.players.find(p => p.id === playerId);
  const isMyTurn = currentTurnPlayerId === playerId;
  const canAct = isMyTurn && validActions !== null && gameState?.phase === 'playing';

  // Show room code briefly
  useEffect(() => {
    const timer = setTimeout(() => setShowRoomCode(false), 15000);
    return () => clearTimeout(timer);
  }, []);

  // Show last action message
  useEffect(() => {
    if (gameState?.lastAction) {
      setMessage(gameState.lastAction);
      const timer = setTimeout(() => setMessage(''), 3000);
      return () => clearTimeout(timer);
    }
  }, [gameState?.lastAction]);

  const handleStartGame = () => {
    socket.emit('start_game');
  };

  const handleAction = (action: { type: 'fold' | 'check' | 'call' | 'raise' | 'allin'; amount: number }) => {
    if (!canAct) return;
    socket.emit('player_action', { action });
  };

  const handleNextHand = () => {
    socket.emit('start_game');
  };

  // Player seat mapping
  const players = gameState?.players || room?.players || [];
  const activePlayers = players.filter(p => !p.isSittingOut);

  // Find dealer/SB/BB indices from gameState players
  const dealerIndex = gameState?.dealerIndex ?? -1;
  const sbIndex = gameState?.smallBlindIndex ?? -1;
  const bbIndex = gameState?.bigBlindIndex ?? -1;

  return (
    <div className="h-screen flex flex-col bg-gradient-to-b from-gray-900 via-green-950 to-gray-900">
      {/* Top bar */}
      <div className="flex items-center justify-between px-4 py-2 bg-gray-900/80 backdrop-blur">
        <div className="flex items-center gap-3">
          <button
            onClick={onLeave}
            className="text-sm text-gray-400 hover:text-white transition px-3 py-1 rounded bg-gray-800"
          >
            ← 离开
          </button>
          {showRoomCode && room && (
            <span className="text-gold font-bold text-sm animate-pulse">
              房间码: {room.code}
            </span>
          )}
        </div>
        <div className="flex items-center gap-3 text-sm">
          {!gameState?.phase || gameState.phase === 'waiting' ? (
            <span className="text-gray-400">等待玩家加入...</span>
          ) : (
            <span className="text-gray-400">
              {ROUND_NAMES[gameState.round] || gameState.round}
              {gameState.phase === 'finished' && ' · 结算'}
            </span>
          )}
          <span className="text-gray-600">|</span>
          <span className="text-gray-400">
            {activePlayers.length}/{room?.settings.maxPlayers || 8} 人
          </span>
        </div>
      </div>

      {/* Message toast */}
      {message && (
        <div className="absolute top-12 left-1/2 -translate-x-1/2 z-50 bg-gray-800/90 text-white px-4 py-2 rounded-lg text-sm animate-fade-in">
          {message}
        </div>
      )}

      {/* Game table area */}
      <div className="flex-1 relative flex items-center justify-center p-4">
        <div className="relative w-full max-w-4xl aspect-[16/10] bg-gradient-to-b from-felt-dark via-felt to-felt-dark rounded-[40%] border-4 border-amber-900/50 shadow-2xl shadow-black/50">
          {/* Table inner glow */}
          <div className="absolute inset-2 rounded-[38%] border border-amber-800/20" />

          {/* Player seats */}
          {players.map((player) => {
            const pos = SEAT_POSITIONS[player.seatIndex] || SEAT_POSITIONS[0];
            const isDealer = player.seatIndex === dealerIndex; // use seat index for position mapping
            // Actually check by player id
            const dealerPlayerId = gameState?.players[dealerIndex]?.id;
            const sbPlayerId = gameState?.players[sbIndex]?.id;
            const bbPlayerId = gameState?.players[bbIndex]?.id;

            return (
              <PlayerSeat
                key={player.id}
                player={player}
                isCurrentPlayer={currentTurnPlayerId === player.id}
                isDealer={player.id === dealerPlayerId}
                isSmallBlind={player.id === sbPlayerId}
                isBigBlind={player.id === bbPlayerId}
                isMe={player.id === playerId}
                position={pos}
              />
            );
          })}

          {/* Community cards - center */}
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-2">
            {/* Pot display */}
            <div className="text-gold font-bold text-sm mb-1">
              {(gameState?.pot ?? 0) > 0 && `底池: $${gameState!.pot}`}
            </div>

            {/* Community cards */}
            <div className="flex gap-1.5">
              {gameState?.communityCards && gameState.communityCards.length > 0 ? (
                gameState.communityCards.map((card, i) => (
                  <CardView key={i} card={card} />
                ))
              ) : (
                gameState?.phase && gameState.phase !== 'waiting' && (
                  <div className="text-gray-500 text-xs">等待发牌</div>
                )
              )}
            </div>

            {/* Winner display */}
            {gameState?.winner && (
              <div className="mt-2 bg-gold/20 text-gold px-4 py-1 rounded-full text-sm font-bold animate-bounce">
                🏆 {gameState.winningHand?.name}
              </div>
            )}
            {gameState?.phase === 'finished' && (
              <button
                onClick={handleNextHand}
                className="mt-2 px-6 py-2 bg-gold text-gray-900 rounded-lg font-bold text-sm hover:bg-gold-dark transition"
              >
                下一局
              </button>
            )}
          </div>

          {/* Deck in dealer position (visual indicator) */}
          {gameState?.phase === 'playing' && (
            <div className="absolute top-[30%] right-[15%]">
              <div className="w-8 h-12 rounded-md card-back border border-blue-800 shadow-md transform -rotate-12" />
            </div>
          )}
        </div>
      </div>

      {/* Action panel */}
      <div className="px-4 py-3 bg-gray-900/80 backdrop-blur">
        {(gameState?.phase === 'waiting' || !gameState?.phase) ? (
          <div className="flex items-center justify-center gap-4">
            {me?.isRoomOwner && (
              <button
                onClick={handleStartGame}
                disabled={(players.length < (room?.settings.minPlayers || 2))}
                className="px-8 py-3 bg-gold text-gray-900 rounded-lg font-bold text-lg hover:bg-gold-dark transition disabled:opacity-50 disabled:cursor-not-allowed"
              >
                开始游戏
              </button>
            )}
            {!me?.isRoomOwner && (
              <p className="text-gray-400">等待房主开始游戏...</p>
            )}
          </div>
        ) : canAct && validActions ? (
          <ActionPanel
            validActions={validActions}
            playerChips={me?.chips ?? 0}
            onAction={handleAction}
          />
        ) : gameState?.phase === 'playing' && currentTurnPlayerId ? (
          <div className="text-center text-gray-400">
            等待 {players.find(p => p.id === currentTurnPlayerId)?.name} 行动...
          </div>
        ) : null}

        {/* Rebuy panel - room owner can add chips to busted players */}
        {me?.isRoomOwner && (
          <div className="flex flex-wrap items-center justify-center gap-2 mt-2">
            <span className="text-xs text-gray-500 mr-1">补码:</span>
            {players.filter(p => p.chips === 0).map(p => (
              <button
                key={p.id}
                onClick={() => {
                  const amount = room?.settings.startingChips || 1000;
                  socket.emit('rebuy_player', { playerId: p.id, amount });
                }}
                className="px-3 py-1 rounded bg-green-800 hover:bg-green-700 text-white text-xs transition"
              >
                {p.name} +${room?.settings.startingChips || 1000}
              </button>
            ))}
            {players.filter(p => p.chips === 0).length === 0 && (
              <span className="text-xs text-gray-600">所有玩家都有筹码</span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
