import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { pick } from '../../engine/cards';
import { DRILLS, DRILL_BY_ID } from '../../training/drills';
import { dueItems, recordOutcome } from '../../training/srs';
import { recordAttempt } from '../../training/stats';
import type { Question } from '../../training/types';
import { CardRow } from '../components/CardView';
import { RichText } from '../components/Calc';
import { LessonCard } from '../components/LessonCard';
import { RangeGrid } from '../components/RangeGrid';
import { useGlossary } from '../glossary';
import { href } from '../router';
import type { Settings } from '../settings';

interface Props {
  drillId?: string;
  review?: boolean;
  settings: Settings;
}

interface Answered {
  question: Question;
  chosen: string | null;
  correct: boolean;
  ms: number;
}

const rng = Math.random;

export function DrillSession({ drillId, review, settings }: Props) {
  const mix = drillId === 'mix';
  const drill = drillId && !mix ? DRILL_BY_ID[drillId] : undefined;
  const [started, setStarted] = useState(!drill); // la fiche s'affiche avant un exercice seul
  const reviewQueue = useMemo(() => (review ? dueItems().map((i) => i.question) : []), [review]);
  const total = review ? Math.min(reviewQueue.length, 30) : settings.sessionLength;

  // Une session d'exercice reprend d'abord les questions à revoir de cet exercice (max 1/3).
  const drillReviews = useMemo(
    () => (drill ? dueItems(drill.id).slice(0, Math.floor(total / 3)).map((i) => i.question) : []),
    [drill, total],
  );

  const nextQuestion = useCallback(
    (index: number): Question | null => {
      if (index >= total) return null;
      if (review) return reviewQueue[index] ?? null;
      if (drill) return index < drillReviews.length ? drillReviews[index] : drill.generate(settings.level, rng);
      return pick(rng, DRILLS).generate(settings.level, rng);
    },
    [total, review, reviewQueue, drill, drillReviews, settings.level],
  );

  const [index, setIndex] = useState(0);
  const [question, setQuestion] = useState<Question | null>(null);
  const [answered, setAnswered] = useState<Answered | null>(null);
  const [history, setHistory] = useState<Answered[]>([]);
  const [streak, setStreak] = useState(0);
  const [now, setNow] = useState(Date.now());
  const startRef = useRef(Date.now());
  const glossary = useGlossary();

  useEffect(() => {
    if (!started) return;
    setQuestion(nextQuestion(0));
    startRef.current = Date.now();
  }, [started, nextQuestion]);

  const limitFor = (q: Question) => DRILL_BY_ID[q.drillId]?.timeLimit(q.level) ?? 0;
  const limit = question ? limitFor(question) : 0;

  const submit = useCallback(
    (value: string | null) => {
      if (!question || answered) return;
      const ms = Date.now() - startRef.current;
      const correct = value === question.answer;
      const lim = limitFor(question);
      const slow = correct && lim > 0 && ms > lim * 1000 * 0.75;
      recordOutcome(question, !correct ? 'wrong' : slow ? 'slow' : 'correct');
      const newStreak = correct ? streak + 1 : 0;
      setStreak(newStreak);
      recordAttempt(question.drillId, question.level, correct, ms, newStreak);
      const a = { question, chosen: value, correct, ms };
      setAnswered(a);
      setHistory((h) => [...h, a]);
    },
    [question, answered, streak],
  );

  const next = useCallback(() => {
    const i = index + 1;
    setIndex(i);
    setAnswered(null);
    setQuestion(nextQuestion(i));
    startRef.current = Date.now();
  }, [index, nextQuestion]);

  // Chrono
  useEffect(() => {
    if (!question || answered || !limit) return;
    const t = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(t);
  }, [question, answered, limit]);
  const elapsed = (now - startRef.current) / 1000;
  useEffect(() => {
    if (question && !answered && limit && elapsed >= limit) submit(null);
  }, [elapsed, limit, question, answered, submit]);

  // Une range révélée après la réponse se lit : pas d'enchaînement automatique dans ce cas.
  const revealsRange = !!question?.visual?.ranges?.some((r) => r.reveal === 'after');

  // Bonne réponse : on enchaîne vite pour travailler le réflexe.
  useEffect(() => {
    if (answered?.correct && !revealsRange) {
      const t = setTimeout(next, 900);
      return () => clearTimeout(t);
    }
  }, [answered, next, revealsRange]);

  // Clavier (PC) : 1-5 pour répondre, Entrée pour continuer.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Le lexique ouvert en modale garde le clavier (recherche).
      if (!question || glossary.isOpen) return;
      if (answered && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        next();
        return;
      }
      const n = Number(e.key);
      if (!answered && n >= 1 && n <= question.options.length) submit(question.options[n - 1].value);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [question, answered, next, submit, glossary.isOpen]);

  if (review && reviewQueue.length === 0) {
    return (
      <div className="panel center">
        <h2>Rien à réviser</h2>
        <p>Les questions ratées ou trop lentes reviendront ici, aux bons intervalles.</p>
        <a className="btn btn-primary" href={href()}>
          Retour
        </a>
      </div>
    );
  }

  if (!started && drill) {
    return (
      <div className="panel">
        <LessonCard lessonId={drill.lessonId} />
        <div className="actions">
          <button className="btn btn-primary" onClick={() => setStarted(true)}>
            C’est parti ({total} questions{drill.timeLimit(settings.level) ? `, ${drill.timeLimit(settings.level)} s chacune` : ''})
          </button>
          <a className="btn btn-ghost" href={href()}>
            Retour
          </a>
        </div>
      </div>
    );
  }

  if (!question) {
    if (history.length === 0) return null;
    const good = history.filter((h) => h.correct).length;
    const avg = history.reduce((n, h) => n + h.ms, 0) / history.length / 1000;
    const misses = history.filter((h) => !h.correct);
    return (
      <div className="panel">
        <h2>Session terminée</h2>
        <div className="score-big">
          {good} / {history.length}
        </div>
        <p className="center">Temps moyen : {avg.toFixed(1)} s</p>
        {misses.length > 0 && (
          <>
            <h3>À retravailler (ajouté aux révisions)</h3>
            <ul className="miss-list">
              {misses.map((m, i) => (
                <li key={i}>
                  <strong>{DRILL_BY_ID[m.question.drillId]?.title}</strong> : <RichText text={m.question.explanation} />
                </li>
              ))}
            </ul>
          </>
        )}
        <div className="actions">
          <button className="btn btn-primary" onClick={() => window.location.reload()}>
            Recommencer
          </button>
          <a className="btn btn-ghost" href={href()}>
            Accueil
          </a>
        </div>
      </div>
    );
  }

  const v = question.visual;
  const remaining = limit ? Math.max(0, limit - elapsed) : 0;
  const d = DRILL_BY_ID[question.drillId];

  return (
    <div className="drill">
      <div className="drill-head">
        <span>
          {d?.title} · {index + 1}/{total}
        </span>
        <span>🔥 {streak}</span>
      </div>
      {limit > 0 && (
        <div className="timer">
          <div
            className={`timer-fill${remaining < limit * 0.25 ? ' urgent' : ''}`}
            style={{ width: `${answered ? 0 : (100 * remaining) / limit}%` }}
          />
        </div>
      )}

      <div className={`felt${v?.ranges?.some((r) => r.reveal === 'before') ? ' felt-with-range' : ''}`}>
        {v?.villain && (
          <div className="felt-row">
            <span className="felt-label">Adversaire</span>
            <CardRow cards={v.villain} fourColor={settings.fourColor} />
          </div>
        )}
        {v?.board && (
          <div className="felt-row">
            <span className="felt-label">Board</span>
            <CardRow cards={v.board} fourColor={settings.fourColor} size="md" />
          </div>
        )}
        {v?.hero && (
          <div className="felt-row">
            <span className="felt-label">Toi</span>
            <CardRow cards={v.hero} fourColor={settings.fourColor} size="lg" />
          </div>
        )}
        {v?.info && (
          <div className="chips">
            {v.info.map(([k, val]) => (
              <span key={k} className={val.length > 14 ? 'chip chip-long' : 'chip'}>
                <small>{k}</small>
                <b>{val}</b>
              </span>
            ))}
          </div>
        )}
        {v?.ranges
          ?.filter((r) => r.reveal === 'before')
          .map((r) => <RangeGrid key={r.label} range={r} />)}
      </div>

      <p className="prompt">{question.prompt}</p>
      <div className={`options options-${question.options.length}`}>
        {question.options.map((o, i) => {
          let cls = 'option';
          if (answered) {
            if (o.value === question.answer) cls += ' good';
            else if (o.value === answered.chosen) cls += ' bad';
          }
          return (
            <button key={o.value} className={cls} disabled={!!answered} onClick={() => submit(o.value)}>
              <kbd>{i + 1}</kbd> {o.label}
            </button>
          );
        })}
      </div>

      {answered && (
        <div className={`feedback ${answered.correct ? 'ok' : 'ko'}`}>
          <strong>
            {answered.correct ? 'Juste' : answered.chosen === null ? 'Temps écoulé' : 'Raté'} · {(answered.ms / 1000).toFixed(1)} s
          </strong>
          <p>
            <RichText text={question.explanation} />
          </p>
          {v?.ranges
            ?.filter((r) => r.reveal === 'after')
            .map((r) => <RangeGrid key={r.label} range={r} />)}
          {(!answered.correct || revealsRange) && (
            <button className="btn btn-primary" onClick={next}>
              Suivant (Entrée)
            </button>
          )}
        </div>
      )}
    </div>
  );
}
