import { Card, SUIT_SYMBOLS, SUIT_COLORS, RANK_NAMES } from '../types';

interface Props {
  card?: Card;
  hidden?: boolean;
  small?: boolean;
}

export default function CardView({ card, hidden, small }: Props) {
  if (hidden || !card) {
    const size = small ? 'w-8 h-12' : 'w-12 h-16 md:w-14 md:h-20';
    return (
      <div className={`${size} rounded-md card-back border border-blue-800 shadow-md flex items-center justify-center`}>
        <span className="text-blue-300 text-xs opacity-50">♠</span>
      </div>
    );
  }

  const suitSym = SUIT_SYMBOLS[card.suit];
  const color = SUIT_COLORS[card.suit];
  const rankName = RANK_NAMES[card.rank];

  if (small) {
    return (
      <div className="w-8 h-12 rounded-md bg-white border border-gray-300 shadow-sm flex flex-col items-center justify-center">
        <span className={`text-xs font-bold leading-none ${color}`}>{rankName}</span>
        <span className={`text-xs leading-none ${color}`}>{suitSym}</span>
      </div>
    );
  }

  return (
    <div className="w-12 h-16 md:w-14 md:h-20 rounded-lg bg-white border border-gray-300 shadow-md flex flex-col items-center justify-center hover:shadow-lg transition-shadow">
      <span className={`text-sm md:text-base font-bold leading-none ${color}`}>{rankName}</span>
      <span className={`text-sm md:text-base leading-none ${color}`}>{suitSym}</span>
    </div>
  );
}
