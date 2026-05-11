import { useState } from 'react';
import { ValidActions } from '../types';

interface Props {
  validActions: ValidActions;
  playerChips: number;
  onAction: (action: { type: 'fold' | 'check' | 'call' | 'raise' | 'allin'; amount: number }) => void;
}

export default function ActionPanel({ validActions, playerChips, onAction }: Props) {
  const [raiseAmount, setRaiseAmount] = useState(validActions.minRaise);

  const handleRaise = () => {
    const amount = Math.min(Math.max(raiseAmount, validActions.minRaise), playerChips);
    if (amount >= playerChips) {
      onAction({ type: 'allin', amount: playerChips });
    } else {
      onAction({ type: 'raise', amount });
    }
  };

  const handleCall = () => {
    if (validActions.callAmount >= playerChips) {
      onAction({ type: 'allin', amount: playerChips });
    } else {
      onAction({ type: 'call', amount: validActions.callAmount });
    }
  };

  return (
    <div className="bg-gray-800/95 backdrop-blur rounded-xl p-4 border border-gray-700 shadow-xl">
      <div className="flex flex-wrap gap-2 justify-center">
        {/* Fold */}
        <button
          onClick={() => onAction({ type: 'fold', amount: 0 })}
          className="px-5 py-2.5 rounded-lg bg-red-700 hover:bg-red-600 text-white font-bold text-sm transition disabled:opacity-30"
        >
          弃牌
        </button>

        {/* Check */}
        {validActions.canCheck && (
          <button
            onClick={() => onAction({ type: 'check', amount: 0 })}
            className="px-5 py-2.5 rounded-lg bg-gray-600 hover:bg-gray-500 text-white font-bold text-sm transition"
          >
          过牌
          </button>
        )}

        {/* Call */}
        {validActions.canCall && (
          <button
            onClick={handleCall}
            className="px-5 py-2.5 rounded-lg bg-blue-700 hover:bg-blue-600 text-white font-bold text-sm transition"
          >
            {validActions.callAmount >= playerChips
              ? `All-in $${playerChips}`
              : `跟注 $${validActions.callAmount}`}
          </button>
        )}

        {/* Raise */}
        {validActions.canRaise && (
          <div className="flex items-center gap-2">
            <div className="flex items-center bg-gray-700 rounded-lg">
              <button
                onClick={() => setRaiseAmount(Math.max(validActions.minRaise, raiseAmount - 20))}
                className="px-2 py-2.5 text-gray-400 hover:text-white text-lg"
              >
                -
              </button>
              <input
                type="number"
                value={raiseAmount}
                onChange={e => setRaiseAmount(Math.min(Math.max(Number(e.target.value) || 0, validActions.minRaise), playerChips))}
                className="w-20 text-center bg-transparent text-white font-bold py-2.5 focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                min={validActions.minRaise}
                max={playerChips}
              />
              <button
                onClick={() => setRaiseAmount(Math.min(playerChips, raiseAmount + 20))}
                className="px-2 py-2.5 text-gray-400 hover:text-white text-lg"
              >
                +
              </button>
            </div>
            <button
              onClick={handleRaise}
              className="px-5 py-2.5 rounded-lg bg-green-700 hover:bg-green-600 text-white font-bold text-sm transition"
            >
              {raiseAmount >= playerChips ? 'All-in' : `加注 $${raiseAmount}`}
            </button>
          </div>
        )}

        {/* All-in - shows when player can't call but has chips (short stack all-in) */}
        {validActions.canAllIn && !validActions.canCall && !validActions.canRaise && (
          <button
            onClick={() => onAction({ type: 'allin', amount: playerChips })}
            className="px-5 py-2.5 rounded-lg bg-orange-700 hover:bg-orange-600 text-white font-bold text-sm transition"
          >
            All-in ${playerChips}
          </button>
        )}

        {/* All-in raise shortcut */}
        {validActions.canAllIn && validActions.canRaise && (
          <button
            onClick={() => onAction({ type: 'allin', amount: playerChips })}
            className="px-4 py-2.5 rounded-lg bg-orange-700 hover:bg-orange-600 text-white font-bold text-xs transition"
          >
            All-in ${playerChips}
          </button>
        )}
      </div>
    </div>
  );
}
