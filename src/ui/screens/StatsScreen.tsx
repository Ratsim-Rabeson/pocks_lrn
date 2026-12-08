import { useState } from 'react';
import { DRILLS } from '../../training/drills';
import { clearQueue, loadQueue } from '../../training/srs';
import { dailyTotals, loadStats, resetStats } from '../../training/stats';
import { LEVELS, LEVEL_NAMES } from '../../training/types';

export function StatsScreen() {
  const [, force] = useState(0);
  const stats = loadStats();
  const days = dailyTotals(stats, 14);
  const max = Math.max(1, ...days.map((d) => d.attempts));
  const queue = loadQueue();
  const boxes = [0, 1, 2, 3, 4, 5].map((b) => queue.filter((q) => q.box === b).length);

  return (
    <div className="panel">
      <h2>Progression</h2>
      <h3>14 derniers jours</h3>
      <div className="bars" aria-label="Questions par jour">
        {days.map((d) => (
          <div key={d.day} className="bar-col" title={`${d.day} : ${d.correct}/${d.attempts}`}>
            <div className="bar" style={{ height: `${(100 * d.attempts) / max}%` }}>
              <div className="bar-good" style={{ height: d.attempts ? `${(100 * d.correct) / d.attempts}%` : 0 }} />
            </div>
            <small>{d.day.slice(8)}</small>
          </div>
        ))}
      </div>

      <h3>Par exercice</h3>
      <div className="table-wrap">
        <table className="stats-table">
          <thead>
            <tr>
              <th>Exercice</th>
              <th>Questions</th>
              <th>Réussite</th>
              <th>Temps moyen</th>
              <th>Série max</th>
              {LEVELS.map((l) => (
                <th key={l}>{LEVEL_NAMES[l]}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {DRILLS.map((d) => {
              const s = stats[d.id];
              return (
                <tr key={d.id}>
                  <td>{d.title}</td>
                  <td>{s?.attempts ?? 0}</td>
                  <td>{s?.attempts ? `${Math.round((100 * s.correct) / s.attempts)} %` : '-'}</td>
                  <td>{s?.attempts ? `${(s.totalMs / s.attempts / 1000).toFixed(1)} s` : '-'}</td>
                  <td>{s?.bestStreak ?? 0}</td>
                  {LEVELS.map((l) => {
                    const x = s?.byLevel[l];
                    return <td key={l}>{x?.attempts ? `${Math.round((100 * x.correct) / x.attempts)} %` : '-'}</td>;
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <h3>Répétition espacée</h3>
      <p>
        {queue.length} question(s) en file. Par boîte (0 = à revoir aujourd’hui, 5 = presque acquise) :{' '}
        {boxes.map((n, i) => `B${i} : ${n}`).join(' · ')}
      </p>

      <div className="actions">
        <button
          className="btn btn-ghost"
          onClick={() => {
            if (confirm('Effacer toutes les statistiques et révisions ?')) {
              resetStats();
              clearQueue();
              force((n) => n + 1);
            }
          }}
        >
          Tout remettre à zéro
        </button>
      </div>
    </div>
  );
}
