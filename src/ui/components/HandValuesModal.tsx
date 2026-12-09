import { TERM_BY_ID } from '../../content/glossary';
import type { HandValues } from '../../game/handValues';
import { useGlossary } from '../glossary';
import { CardRow } from './CardView';
import { Modal } from './Modal';

const STREET_NAMES: Record<string, string> = { preflop: 'Préflop', flop: 'Flop', turn: 'Turn', river: 'River' };

/** Fenêtre « Chiffres de la main » : chaque valeur de la décision de hero, avec son calcul. */
export function HandValuesModal({
  values,
  current,
  fourColor,
  onClose,
}: {
  values: HandValues;
  /** true : c'est à hero de jouer ; false : dernière décision de la main. */
  current: boolean;
  fourColor: boolean;
  onClose: () => void;
}) {
  const glossary = useGlossary();
  return (
    <Modal title={current ? 'Chiffres de ta décision' : 'Ta dernière décision de la main'} onClose={onClose}>
      <div className="values-situation">
        <div className="values-cards">
          <span>
            <small>Toi</small>
            <CardRow cards={values.hole} fourColor={fourColor} size="sm" />
          </span>
          {values.board.length > 0 && (
            <span>
              <small>Board</small>
              <CardRow cards={values.board} fourColor={fourColor} size="sm" />
            </span>
          )}
        </div>
        <p>
          {STREET_NAMES[values.street] ?? values.street} · Pot <b>{values.pot}</b> ·{' '}
          {values.toCall > 0 ? (
            <>
              À payer <b>{values.toCall}</b>
            </>
          ) : (
            'Rien à payer'
          )}
        </p>
      </div>
      {values.sections.map((s) => (
        <section key={s.id} className={`value-card value-${s.id}`}>
          <div className="value-card-head">
            <h3>{s.title}</h3>
            <b>{s.value}</b>
          </div>
          {s.lines.map((l, i) => (
            <p key={i}>{l}</p>
          ))}
          {s.termId && TERM_BY_ID[s.termId] && (
            <button type="button" className="link-btn" onClick={() => glossary.open(s.termId)}>
              Lexique : {TERM_BY_ID[s.termId].term} →
            </button>
          )}
        </section>
      ))}
    </Modal>
  );
}
