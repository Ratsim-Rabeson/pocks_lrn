import { DRILLS, MODULE_NAMES } from '../../training/drills';
import { dueItems } from '../../training/srs';
import { loadStats } from '../../training/stats';
import { LEVELS, LEVEL_NAMES } from '../../training/types';
import { href } from '../router';
import type { Settings } from '../settings';

export function Home({ settings, update }: { settings: Settings; update: (p: Partial<Settings>) => void }) {
  const due = dueItems().length;
  const stats = loadStats();
  const modules = [...new Set(DRILLS.map((d) => d.module))].sort((a, b) => (a || 99) - (b || 99));

  return (
    <div className="home">
      <section className="hero-block">
        <h1>Le poker par les chiffres</h1>
        <p>Calcul mental, mémoire et réflexes pour le No-Limit Hold’em, en tournoi comme en cash game.</p>
        <div className="level-picker" role="radiogroup" aria-label="Niveau">
          {LEVELS.map((l) => (
            <button key={l} className={settings.level === l ? 'active' : ''} onClick={() => update({ level: l })}>
              {LEVEL_NAMES[l]}
            </button>
          ))}
        </div>
        <div className="quick-actions">
          <a className="btn btn-primary" href={href('drill', 'mix')}>
            Session mixte
          </a>
          <a className={`btn ${due ? 'btn-accent' : 'btn-ghost'}`} href={href('review')}>
            Révisions {due ? `(${due})` : ''}
          </a>
          <a className="btn btn-ghost" href={href('play')}>
            Jouer une partie
          </a>
        </div>
      </section>

      {modules.map((m) => (
        <section key={m} className="module">
          <h2>{MODULE_NAMES[m]}</h2>
          <div className="drill-grid">
            {DRILLS.filter((d) => d.module === m).map((d) => {
              const s = stats[d.id];
              const acc = s && s.attempts ? Math.round((100 * s.correct) / s.attempts) : null;
              const limit = d.timeLimit(settings.level);
              return (
                <a key={d.id} className="drill-tile" href={href('drill', d.id)}>
                  <strong>{d.title}</strong>
                  <span className="drill-short">{d.short}</span>
                  <span className="drill-meta">
                    {limit ? `⏱ ${limit} s` : 'sans chrono'}
                    {acc !== null && ` · ${acc} % sur ${s!.attempts}`}
                  </span>
                </a>
              );
            })}
            {m === 0 && (
              <a className="drill-tile" href={href('vocab')}>
                <strong>Lexique</strong>
                <span className="drill-short">Tous les mots de la table expliqués, avec exemples : limp, squeeze, float, ICM…</span>
                <span className="drill-meta">à lire</span>
              </a>
            )}
          </div>
        </section>
      ))}

      <section className="module">
        <h2>{MODULE_NAMES[7]}</h2>
        <div className="drill-grid">
          <a className="drill-tile" href={href('play')}>
            <strong>Jeu libre</strong>
            <span className="drill-short">Table paramétrable contre des adversaires virtuels, coach activable.</span>
            <span className="drill-meta">2 à 9 joueurs</span>
          </a>
          <div className="drill-tile disabled">
            <strong>Tournoi façon WPT</strong>
            <span className="drill-short">Blindes qui montent, bulle, table finale.</span>
            <span className="drill-meta">bientôt</span>
          </div>
          <div className="drill-tile disabled">
            <strong>Cash game</strong>
            <span className="drill-short">Blindes fixes, recave, suivi bb/100.</span>
            <span className="drill-meta">bientôt</span>
          </div>
        </div>
      </section>
    </div>
  );
}
