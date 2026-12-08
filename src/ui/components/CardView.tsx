import { RANK_CHARS, SUIT_CHARS, SUIT_SYMBOLS } from '../../engine/cards';

interface Props {
  card?: string; // "As" ; absent = dos de carte
  fourColor?: boolean;
  size?: 'sm' | 'md' | 'lg';
  dim?: boolean;
}

export function CardView({ card, fourColor = true, size = 'md', dim }: Props) {
  if (!card) return <span className={`card card-${size} card-back`} aria-label="carte cachée" />;
  const rank = card[0].toUpperCase();
  const suitIdx = SUIT_CHARS.indexOf(card[1]);
  const suitClass = fourColor ? `suit4-${SUIT_CHARS[suitIdx]}` : suitIdx === 1 || suitIdx === 2 ? 'suit-red' : 'suit-black';
  const rankLabel = rank === 'T' ? '10' : rank;
  return (
    <span className={`card card-${size} ${suitClass}${dim ? ' card-dim' : ''}`} aria-label={card} data-rank={RANK_CHARS.indexOf(rank)}>
      <span className="card-rank">{rankLabel}</span>
      <span className="card-suit">{SUIT_SYMBOLS[suitIdx]}</span>
    </span>
  );
}

export function CardRow({ cards, fourColor, size, placeholders = 0 }: { cards: string[]; fourColor?: boolean; size?: 'sm' | 'md' | 'lg'; placeholders?: number }) {
  return (
    <span className="card-row">
      {cards.map((c, i) => (
        <CardView key={i} card={c} fourColor={fourColor} size={size} />
      ))}
      {Array.from({ length: Math.max(0, placeholders - cards.length) }, (_, i) => (
        <span key={`p${i}`} className={`card card-${size ?? 'md'} card-slot`} />
      ))}
    </span>
  );
}
