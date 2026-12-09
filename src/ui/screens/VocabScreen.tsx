import { GLOSSARY } from '../../content/glossary';
import { GlossaryBrowser } from '../components/GlossaryBrowser';
import { href } from '../router';

export function VocabScreen({ focus }: { focus?: string }) {
  return (
    <div className="panel">
      <h2>Lexique du poker</h2>
      <p>
        {GLOSSARY.length} mots de la table, du plus simple au plus pointu. Pour les retenir :{' '}
        <a href={href('drill', 'vocab')}>exercice de vocabulaire</a>.
      </p>
      <GlossaryBrowser key={focus ?? ''} focus={focus} />
    </div>
  );
}
