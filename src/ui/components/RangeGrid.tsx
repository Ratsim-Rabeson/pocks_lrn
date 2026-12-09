import { gridClass } from '../../engine/hands';
import type { RangeVisual } from '../../training/types';

/**
 * Grille 13x13 d'une range : assorties au-dessus de la diagonale, dépareillées en dessous.
 * L'intensité d'une case = part des combos de cette classe encore dans la range.
 */
export function RangeGrid({ range }: { range: RangeVisual }) {
  const cells = [];
  for (let row = 0; row < 13; row++) {
    for (let col = 0; col < 13; col++) {
      const hc = gridClass(row, col);
      const w = range.weights[hc] ?? 0;
      const cls = w <= 0 ? 'range-cell' : w >= 0.5 ? 'range-cell on strong' : 'range-cell on';
      cells.push(
        <span
          key={hc}
          className={cls}
          style={w > 0 ? { opacity: 0.45 + 0.55 * w } : undefined}
          title={w > 0 && w < 1 ? `${hc} : ${Math.round(w * 100)} % des combos` : hc}
        >
          {hc}
        </span>,
      );
    }
  }
  return (
    <figure className="range">
      <figcaption>{range.label}</figcaption>
      <div className="range-grid">{cells}</div>
    </figure>
  );
}
