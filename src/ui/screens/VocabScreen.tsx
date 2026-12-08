import { useEffect, useMemo, useState } from 'react';
import { CATEGORY_NAMES, GLOSSARY, type GlossaryCategory } from '../../content/glossary';
import { href } from '../router';

const LEVEL_LABEL = { 1: 'Essentiel', 2: 'Régulier', 3: 'Avancé' } as const;

export function VocabScreen({ focus }: { focus?: string }) {
  const [query, setQuery] = useState('');
  const [cat, setCat] = useState<GlossaryCategory | 'all'>('all');

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return GLOSSARY.filter(
      (t) =>
        (cat === 'all' || t.category === cat) &&
        (!q || `${t.term} ${t.aka ?? ''} ${t.definition}`.toLowerCase().includes(q)),
    ).sort((a, b) => a.term.localeCompare(b.term, 'fr'));
  }, [query, cat]);

  useEffect(() => {
    if (focus) document.getElementById(`term-${focus}`)?.scrollIntoView({ block: 'center' });
  }, [focus]);

  return (
    <div className="panel">
      <h2>Lexique du poker</h2>
      <p>
        {GLOSSARY.length} mots de la table, du plus simple au plus pointu. Pour les retenir :{' '}
        <a href={href('drill', 'vocab')}>exercice de vocabulaire</a>.
      </p>
      <input className="search" type="search" placeholder="Chercher un mot (squeeze, ICM…)" value={query} onChange={(e) => setQuery(e.target.value)} />
      <div className="cat-filter">
        <button className={cat === 'all' ? 'active' : ''} onClick={() => setCat('all')}>
          Tout
        </button>
        {(Object.keys(CATEGORY_NAMES) as GlossaryCategory[]).map((c) => (
          <button key={c} className={cat === c ? 'active' : ''} onClick={() => setCat(c)}>
            {CATEGORY_NAMES[c]}
          </button>
        ))}
      </div>
      <div className="terms">
        {list.map((t) => (
          <div key={t.id} id={`term-${t.id}`} className={`term${focus === t.id ? ' focus' : ''}`}>
            <div className="term-head">
              <strong>{t.term}</strong>
              <span className={`lvl lvl-${t.level}`}>{LEVEL_LABEL[t.level]}</span>
            </div>
            {t.aka && <small className="aka">Aussi : {t.aka}</small>}
            <p>{t.definition}</p>
            {t.example && <p className="example">Exemple : {t.example}</p>}
            <small className="aka">{CATEGORY_NAMES[t.category]}</small>
          </div>
        ))}
        {list.length === 0 && <p>Aucun mot trouvé.</p>}
      </div>
    </div>
  );
}
