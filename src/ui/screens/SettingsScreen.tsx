import { LEVELS, LEVEL_NAMES } from '../../training/types';
import { CardRow } from '../components/CardView';
import type { Settings } from '../settings';

export function SettingsScreen({ settings, update }: { settings: Settings; update: (p: Partial<Settings>) => void }) {
  return (
    <div className="panel">
      <h2>Réglages</h2>
      <label className="field">
        <span>Niveau</span>
        <select value={settings.level} onChange={(e) => update({ level: e.target.value as Settings['level'] })}>
          {LEVELS.map((l) => (
            <option key={l} value={l}>
              {LEVEL_NAMES[l]}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        <span>Questions par session</span>
        <select value={settings.sessionLength} onChange={(e) => update({ sessionLength: Number(e.target.value) })}>
          {[10, 15, 20, 30, 50].map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      </label>
      <label className="field checkbox">
        <input type="checkbox" checked={settings.fourColor} onChange={(e) => update({ fourColor: e.target.checked })} />
        <span>Jeu à 4 couleurs (plus rapide à lire)</span>
      </label>
      <CardRow cards={['As', 'Kh', 'Qd', 'Jc']} fourColor={settings.fourColor} />
      <p className="source">
        Toutes les données (stats, révisions, réglages) restent sur cet appareil, dans le navigateur. Installe l’appli depuis le menu du
        navigateur (« Ajouter à l’écran d’accueil » / « Installer ») pour l’utiliser hors ligne.
      </p>
    </div>
  );
}
