import { useState } from 'react';
import { parseCards } from '../../engine/cards';
import { STYLE_NAMES_FR, type BotStyle } from '../../game/bots';
import { PlayConfig, loadPlayConfig, savePlayConfig } from '../../game/playConfig';
import { go } from '../router';

export function PlaySetup() {
  const [c, setC] = useState<PlayConfig>(loadPlayConfig);
  const set = <K extends keyof PlayConfig>(k: K, v: PlayConfig[K]) => setC((x) => ({ ...x, [k]: v }));
  let cardsError = '';
  if (c.heroCards.trim()) {
    try {
      const cs = parseCards(c.heroCards);
      if (cs.length !== 2 || cs[0] === cs[1]) cardsError = 'Deux cartes différentes, ex. AsKs';
    } catch {
      cardsError = 'Format : AsKs, Td9d, 7c7h…';
    }
  }

  return (
    <div className="panel">
      <h2>Jeu libre</h2>
      <p>Une table entièrement paramétrable contre des adversaires virtuels. Le coach peut afficher outs, pot odds et équité au moment de décider ; après le flop, l’équité est calculée contre la range estimée de chaque adversaire.</p>
      <div className="form-grid">
        <label className="field">
          <span>Joueurs à la table</span>
          <select value={c.players} onChange={(e) => set('players', Number(e.target.value))}>
            {[2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Tapis de départ (en grosses blindes)</span>
          <select value={c.stackBB} onChange={(e) => set('stackBB', Number(e.target.value))}>
            {[10, 15, 20, 30, 40, 50, 75, 100, 150, 200].map((n) => (
              <option key={n} value={n}>
                {n} bb
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Blindes</span>
          <select
            value={`${c.smallBlind}/${c.bigBlind}`}
            onChange={(e) => {
              const [sb, bb] = e.target.value.split('/').map(Number);
              setC((x) => ({ ...x, smallBlind: sb, bigBlind: bb }));
            }}
          >
            {['1/2', '5/10', '25/50', '50/100', '100/200'].map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Ante par joueur</span>
          <select value={c.ante} onChange={(e) => set('ante', Number(e.target.value))}>
            {[0, 0.1, 0.125, 0.25].map((f) => {
              const v = Math.round(f * c.bigBlind);
              return (
                <option key={f} value={v}>
                  {v ? `${v} (${Math.round(f * 100)} % de la GB)` : 'aucune'}
                </option>
              );
            })}
          </select>
        </label>
        <label className="field">
          <span>Niveau des adversaires</span>
          <select value={c.botLevel} onChange={(e) => set('botLevel', Number(e.target.value) as 1 | 2 | 3)}>
            <option value={1}>1 : débutants (jouent leurs cartes)</option>
            <option value={2}>2 : réguliers (lisent ta range préflop)</option>
            <option value={3}>3 : solides (suivent ta range à chaque tour)</option>
          </select>
        </label>
        <label className="field">
          <span>Style des adversaires</span>
          <select value={c.botStyle} onChange={(e) => set('botStyle', e.target.value as BotStyle | 'mix')}>
            <option value="mix">Mélange de styles</option>
            {(Object.keys(STYLE_NAMES_FR) as BotStyle[]).map((s) => (
              <option key={s} value={s}>
                {STYLE_NAMES_FR[s]}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Tes cartes imposées (optionnel)</span>
          <input value={c.heroCards} placeholder="ex. AsKs" onChange={(e) => set('heroCards', e.target.value)} />
          {cardsError && <small className="error">{cardsError}</small>}
        </label>
        <label className="field">
          <span>Vitesse des adversaires</span>
          <select value={c.speed} onChange={(e) => set('speed', Number(e.target.value))}>
            <option value={250}>Rapide</option>
            <option value={600}>Normale</option>
            <option value={1100}>Lente</option>
          </select>
        </label>
        <label className="field checkbox">
          <input type="checkbox" checked={c.coach} onChange={(e) => set('coach', e.target.checked)} />
          <span>Coach en direct (outs, pot odds, équité)</span>
        </label>
        <label className="field checkbox">
          <input type="checkbox" checked={c.botsRebuy} onChange={(e) => set('botsRebuy', e.target.checked)} />
          <span>Les adversaires se recavent (table toujours pleine)</span>
        </label>
      </div>
      <div className="actions">
        <button
          className="btn btn-primary"
          disabled={!!cardsError}
          onClick={() => {
            savePlayConfig(c);
            go('play', 'table');
          }}
        >
          S’asseoir à la table
        </button>
      </div>
    </div>
  );
}
