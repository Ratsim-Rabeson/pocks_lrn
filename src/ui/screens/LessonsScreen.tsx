import { useState } from 'react';
import { LESSONS, REFERENCES } from '../../content/lessons';
import { POSITIONS_6MAX, POSITION_NAMES_FR, RFI_6MAX } from '../../content/ranges';
import { gridClass, rangePercent } from '../../engine/hands';
import { LessonCard } from '../components/LessonCard';

export function LessonsScreen() {
  const [pos, setPos] = useState<(typeof POSITIONS_6MAX)[number]>('BTN');
  const range = RFI_6MAX[pos];
  return (
    <div className="panel">
      <h2>Fiches</h2>
      {Object.keys(LESSONS).map((id) => (
        <LessonCard key={id} lessonId={id} compact />
      ))}

      <h2>Ranges d’ouverture (6-max, 100 bb)</h2>
      <div className="level-picker">
        {POSITIONS_6MAX.map((p) => (
          <button key={p} className={pos === p ? 'active' : ''} onClick={() => setPos(p)} title={POSITION_NAMES_FR[p]}>
            {p}
          </button>
        ))}
      </div>
      <p>
        {POSITION_NAMES_FR[pos]} : {Math.round(rangePercent(range) * 100)} % des mains.
      </p>
      <div className="grid13">
        {Array.from({ length: 13 }, (_, i) =>
          Array.from({ length: 13 }, (_, j) => {
            const hc = gridClass(i, j);
            return (
              <span key={hc} className={`cell${range.has(hc) ? ' in' : ''}${i === j ? ' pair' : ''}`}>
                {hc}
              </span>
            );
          }),
        )}
      </div>

      <h2>Joueurs et auteurs de référence</h2>
      <div className="table-wrap">
        <table className="stats-table">
          <thead>
            <tr>
              <th>Époque</th>
              <th>Joueur ou auteur</th>
              <th>Apport principal</th>
              <th>Modules</th>
            </tr>
          </thead>
          <tbody>
            {REFERENCES.map((r) => (
              <tr key={r.name}>
                <td>{r.era}</td>
                <td>{r.name}</td>
                <td>{r.contribution}</td>
                <td>{r.modules}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
