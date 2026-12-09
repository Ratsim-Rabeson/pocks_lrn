import { useEffect, useMemo, useRef, useState } from 'react';
import { CATEGORY_NAMES, GLOSSARY, type GlossaryCategory } from '../../content/glossary';

const LEVEL_LABEL = { 1: 'Essentiel', 2: 'Régulier', 3: 'Avancé' } as const;

/**
 * Recherche, filtre par catégorie et liste des mots du lexique.
 * `focus` : identifiant du mot à mettre en avant (il est centré à l'affichage).
 * Utilisé par la page Lexique et par la modale ; pour changer de mot mis en avant, remonter le composant (`key`).
 */
export function GlossaryBrowser({ focus, autoFocusSearch }: { focus?: string; autoFocusSearch?: boolean }) {
  const [query, setQuery] = useState('');
  const [cat, setCat] = useState<GlossaryCategory | 'all'>('all');
  const [calcOnly, setCalcOnly] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return GLOSSARY.filter(
      (t) =>
        (cat === 'all' || t.category === cat) &&
        (!calcOnly || !!t.calc) &&
        (!q || `${t.term} ${t.aka ?? ''} ${t.definition} ${t.calc?.formula ?? ''}`.toLowerCase().includes(q)),
    ).sort((a, b) => a.term.localeCompare(b.term, 'fr'));
  }, [query, cat, calcOnly]);

  useEffect(() => {
    if (focus) root.current?.querySelector(`[data-term="${focus}"]`)?.scrollIntoView({ block: 'center' });
  }, [focus]);

  return (
    <div ref={root}>
      <input
        className="search"
        type="search"
        placeholder="Chercher un mot (squeeze, ICM…)"
        value={query}
        autoFocus={autoFocusSearch}
        onChange={(e) => setQuery(e.target.value)}
      />
      <div className="cat-filter">
        <button className={cat === 'all' ? 'active' : ''} onClick={() => setCat('all')}>
          Tout
        </button>
        {(Object.keys(CATEGORY_NAMES) as GlossaryCategory[]).map((c) => (
          <button key={c} className={cat === c ? 'active' : ''} onClick={() => setCat(c)}>
            {CATEGORY_NAMES[c]}
          </button>
        ))}
        <button className={`calc-filter${calcOnly ? ' active' : ''}`} aria-pressed={calcOnly} onClick={() => setCalcOnly((v) => !v)}>
          Avec calcul
        </button>
      </div>
      <div className="terms">
        {list.map((t) => (
          <div key={t.id} data-term={t.id} className={`term${focus === t.id ? ' focus' : ''}`}>
            <div className="term-head">
              <strong>{t.term}</strong>
              <span className={`lvl lvl-${t.level}`}>{LEVEL_LABEL[t.level]}</span>
            </div>
            {t.aka && <small className="aka">Aussi : {t.aka}</small>}
            <p>{t.definition}</p>
            {t.calc && (
              <div className="term-calc">
                <small>Calcul</small>
                <p className="formula">{t.calc.formula}</p>
                <p>
                  <b>Exemple :</b> {t.calc.example}
                </p>
              </div>
            )}
            {t.example && <p className="example">Exemple : {t.example}</p>}
            <small className="aka">{CATEGORY_NAMES[t.category]}</small>
          </div>
        ))}
        {list.length === 0 && <p>Aucun mot trouvé.</p>}
      </div>
    </div>
  );
}
