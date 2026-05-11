import { PlayerState } from '../types';
import CardView from './CardView';

interface Props {
  player: PlayerState;
  isCurrentPlayer: boolean;
  isDealer: boolean;
  isSmallBlind: boolean;
  isBigBlind: boolean;
  isMe: boolean;
  position: { x: number; y: number };
}

export default function PlayerSeat({ player, isCurrentPlayer, isDealer, isSmallBlind, isBigBlind, isMe, position }: Props) {
  const showCards = isMe || player.folded;

  return (
    <div
      className="absolute transform -translate-x-1/2 -translate-y-1/2"
      style={{ left: `${position.x}%`, top: `${position.y}%` }}
    >
      {/* Highlight ring for current player */}
      <div className={`p-1 rounded-xl transition-all ${isCurrentPlayer ? 'bg-gold shadow-lg shadow-gold/50 scale-110' : 'bg-transparent'}`}>
        <div className={`rounded-lg p-2 min-w-[100px] text-center ${player.folded ? 'bg-gray-800/60 opacity-60' : 'bg-gray-800/90'}`}>
          {/* Name & position badges */}
          <div className="flex items-center justify-center gap-1 mb-1">
            {isDealer && <span className="text-[10px] bg-yellow-600 px-1.5 rounded font-bold">D</span>}
            {isSmallBlind && <span className="text-[10px] bg-blue-600 px-1.5 rounded font-bold">SB</span>}
            {isBigBlind && <span className="text-[10px] bg-red-600 px-1.5 rounded font-bold">BB</span>}
            <span className="text-sm font-bold truncate max-w-[70px]">
              {player.name}{isMe ? ' (你)' : ''}
            </span>
          </div>

          {/* Hole cards */}
          <div className="flex justify-center gap-1 mb-1">
            {player.holeCards.length > 0 ? (
              <>
                <CardView card={isMe ? player.holeCards[0] : undefined} hidden={!isMe} small />
                <CardView card={isMe ? player.holeCards[1] : undefined} hidden={!isMe} small />
              </>
            ) : (
              <div className="h-8" />
            )}
          </div>

          {/* Chips */}
          <div className="text-xs text-gold">
            ${player.chips.toLocaleString()}
          </div>

          {/* Current bet */}
          {player.currentBet > 0 && (
            <div className="absolute -bottom-5 left-1/2 -translate-x-1/2 bg-gold/80 text-gray-900 text-xs font-bold px-2 rounded-full whitespace-nowrap">
              ${player.currentBet}
            </div>
          )}

          {/* Folded indicator */}
          {player.folded && (
            <div className="text-[10px] text-red-400 font-bold mt-1">盖牌</div>
          )}

          {/* All-in indicator */}
          {player.isAllIn && !player.folded && (
            <div className="text-[10px] text-orange-400 font-bold mt-1">ALL IN</div>
          )}
        </div>
      </div>
    </div>
  );
}
