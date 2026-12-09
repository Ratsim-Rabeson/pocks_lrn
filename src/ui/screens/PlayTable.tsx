import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { cardToString, parseCards } from '../../engine/cards';
import { STYLE_NAMES_FR, decide, type BotProfile, type BotStyle } from '../../game/bots';
import { adviseFor, basisText, mistakeQuestion } from '../../game/coach';
import { buildHandValues, type HandValues } from '../../game/handValues';
import { loadPlayConfig } from '../../game/playConfig';
import { Table, type Action } from '../../game/table';
import { addToReview } from '../../training/srs';
import { TERM_BY_ID } from '../../content/glossary';
import { stripCalcs } from '../../training/explain';
import { Calc } from '../components/Calc';
import { CardRow, CardView } from '../components/CardView';
import { HandValuesModal } from '../components/HandValuesModal';
import { useGlossary } from '../glossary';
import { href } from '../router';
import type { Settings } from '../settings';

const BOT_NAMES = ['Alex', 'Billie', 'Charlie', 'Dani', 'Eden', 'Fran', 'Gabi', 'Hugo'];
const STYLES: BotStyle[] = ['tag', 'lap', 'maniac', 'gto'];
const HERO = 0;

function buildTable() {
  const cfg = loadPlayConfig();
  const profiles: (BotProfile | null)[] = [null];
  const seats = [{ name: 'Toi', stack: cfg.stackBB * cfg.bigBlind, isHuman: true }];
  for (let i = 1; i < cfg.players; i++) {
    const style = cfg.botStyle === 'mix' ? STYLES[(i - 1) % STYLES.length] : cfg.botStyle;
    profiles.push({ style, level: cfg.botLevel });
    seats.push({ name: BOT_NAMES[i - 1], stack: cfg.stackBB * cfg.bigBlind, isHuman: false });
  }
  const table = new Table(seats, { smallBlind: cfg.smallBlind, bigBlind: cfg.bigBlind, ante: cfg.ante });
  return { cfg, table, profiles };
}

export function PlayTable({ settings }: { settings: Settings }) {
  const [{ cfg, table, profiles }] = useState(buildTable);
  const [version, setVersion] = useState(0);
  const refresh = () => setVersion((v) => v + 1);
  const [raiseTo, setRaiseTo] = useState(0);
  const [showHistory, setShowHistory] = useState(false);
  const [coachNotes, setCoachNotes] = useState<string[]>([]);
  const [session, setSession] = useState({ hands: 0, net: 0, mistakes: 0 });
  const startStack = cfg.stackBB * cfg.bigBlind;
  const glossary = useGlossary();
  const [showValues, setShowValues] = useState(false);
  const closeValues = useCallback(() => setShowValues(false), []);

  const startHand = useCallback(() => {
    if (cfg.botsRebuy) {
      for (const p of table.players) {
        if (!p.isHuman && p.stack === 0) {
          p.stack = startStack;
          p.out = false;
        }
      }
    }
    const forced = cfg.heroCards.trim() ? { holes: { [HERO]: parseCards(cfg.heroCards) } } : {};
    if (table.startHand(forced)) {
      setCoachNotes([]);
      refresh();
    } else refresh();
  }, [cfg, table, startStack]);

  useEffect(() => {
    if (table.handNumber === 0) startHand();
  }, [startHand, table]);

  // Les bots jouent chacun leur tour ; ils attendent tant qu'une fenêtre (lexique, chiffres) est ouverte.
  useEffect(() => {
    if (glossary.isOpen || showValues || table.handOver || table.toAct < 0 || table.toAct === HERO) return;
    const seat = table.toAct;
    const t = setTimeout(() => {
      table.act(decide(table, seat, profiles[seat]!));
      refresh();
    }, cfg.speed);
    return () => clearTimeout(t);
  }, [version, table, profiles, cfg.speed, glossary.isOpen, showValues]);

  // Fin de main : bilan de session
  const lastCounted = useRef(0);
  useEffect(() => {
    if (table.handOver && table.result && lastCounted.current !== table.handNumber) {
      lastCounted.current = table.handNumber;
      const net = table.result.net[HERO] ?? 0;
      setSession((s) => ({ ...s, hands: s.hands + 1, net: s.net + net }));
    }
  }, [version, table]);

  const heroTurn = !table.handOver && table.toAct === HERO;
  const advice = useMemo(() => (heroTurn ? adviseFor(table, HERO) : null), [heroTurn, version]); // eslint-disable-line react-hooks/exhaustive-deps
  const legal = heroTurn ? table.legalActions(HERO) : null;

  // Chiffres de la décision en cours ; après avoir joué, ceux de la dernière décision de la main.
  const values = useMemo(() => (advice ? buildHandValues(table, HERO, advice) : null), [advice, table]);
  const [lastValues, setLastValues] = useState<HandValues | null>(null);
  useEffect(() => {
    if (values) setLastValues(values);
  }, [values]);
  const shownValues = values ?? (lastValues?.handNumber === table.handNumber ? lastValues : null);

  useEffect(() => {
    if (legal) setRaiseTo(legal.minRaiseTo);
  }, [version]); // eslint-disable-line react-hooks/exhaustive-deps

  // Chrono de décision de hero : un call en moins de 1,5 s est un snap call, plus de 12 s un tank.
  const heroTurnStart = useRef(0);
  useEffect(() => {
    if (heroTurn) heroTurnStart.current = Date.now();
  }, [heroTurn, version]);
  const [selectedMove, setSelectedMove] = useState<number | null>(null);
  useEffect(() => setSelectedMove(null), [table.moves.length]);

  const heroAct = (action: Action) => {
    const ms = Date.now() - heroTurnStart.current;
    const facingRealBet = table.street !== 'preflop' || table.currentBet > table.config.bigBlind;
    if (action.type === 'call' && facingRealBet) action = { ...action, speed: ms < 1500 ? 'snap' : ms > 12000 ? 'tank' : undefined };
    if (advice) {
      const q = mistakeQuestion(table, HERO, advice, action.type);
      if (q) {
        addToReview(q);
        setCoachNotes((n) => [...n, `${stripCalcs(q.explanation)} (ajouté aux révisions)`]);
        setSession((s) => ({ ...s, mistakes: s.mistakes + 1 }));
      }
    }
    table.act(action);
    refresh();
  };

  const presets = (() => {
    if (!legal || !legal.canRaise) return [];
    const pot = table.pot;
    const base = table.currentBet;
    const mk = (label: string, frac: number) => ({
      label,
      amount: Math.min(legal.maxRaiseTo, Math.max(legal.minRaiseTo, Math.round(base + frac * (pot + legal.toCall)))),
    });
    return [mk('⅓', 1 / 3), mk('½', 1 / 2), mk('⅔', 2 / 3), mk('Pot', 1), { label: 'Tapis', amount: legal.maxRaiseTo }];
  })();

  const n = table.players.length;
  const hero = table.players[HERO];
  const heroBusted = hero.stack === 0 && table.handOver;
  const others = table.players.filter((p) => !p.out && p.seat !== HERO && p.stack > 0).length;

  return (
    <div className="play">
      <div className="play-head">
        <a href={href('play')} className="btn btn-ghost btn-sm">
          ← Réglages
        </a>
        <span>
          Main {table.handNumber} · {session.net >= 0 ? '+' : ''}
          {(session.net / cfg.bigBlind).toFixed(1)} bb · {session.mistakes} erreur(s) coach
        </span>
        <div className="play-head-actions">
          <button
            className="btn btn-ghost btn-sm"
            disabled={!shownValues}
            title={shownValues ? undefined : 'Disponible dès que c’est à toi de jouer'}
            onClick={() => setShowValues(true)}
          >
            Chiffres
          </button>
          <button className="btn btn-ghost btn-sm" onClick={() => setShowHistory((s) => !s)}>
            Historique
          </button>
        </div>
      </div>

      {showValues && shownValues && (
        <HandValuesModal values={shownValues} current={!!values} fourColor={settings.fourColor} onClose={closeValues} />
      )}

      <div className="poker-table">
        <div className="table-center">
          <div className="pot">Pot : {table.pot}</div>
          <CardRow cards={table.board.map(cardToString)} fourColor={settings.fourColor} placeholders={5} />
          <div className="street">{table.handOver ? 'Main terminée' : table.streetName()}</div>
        </div>
        {table.players.map((p) => {
          const rel = (p.seat - HERO + n) % n;
          const angle = Math.PI / 2 + (rel * 2 * Math.PI) / n;
          const x = 50 + 40 * Math.cos(angle);
          const y = 50 + 42 * Math.sin(angle);
          const showCards = p.seat === HERO || (table.handOver && table.result?.showdown.some((s) => s.seat === p.seat));
          const profile = profiles[p.seat];
          return (
            <div
              key={p.seat}
              className={`seat${p.folded ? ' folded' : ''}${table.toAct === p.seat && !table.handOver ? ' acting' : ''}${p.out ? ' out' : ''}${p.seat === HERO ? ' hero' : ''}`}
              style={{ left: `${x}%`, top: `${y}%` }}
            >
              <div className="seat-cards">
                {p.hole.length > 0 &&
                  !p.out &&
                  (showCards ? (
                    <CardRow cards={p.hole.map(cardToString)} fourColor={settings.fourColor} size={p.seat === HERO ? 'md' : 'sm'} />
                  ) : (
                    !p.folded && (
                      <>
                        <CardView size="sm" />
                        <CardView size="sm" />
                      </>
                    )
                  ))}
              </div>
              <div className="seat-info">
                <b>
                  {p.name}
                  {table.button === p.seat && <span className="dealer">D</span>}
                </b>
                <span>{p.out ? 'éliminé' : p.stack}</span>
                {profile && <small>{STYLE_NAMES_FR[profile.style]}</small>}
              </div>
              {p.lastAction && !p.out && <div className="seat-action">{p.lastAction}</div>}
              {p.bet > 0 && <div className="seat-bet">{p.bet}</div>}
            </div>
          );
        })}
      </div>

      {(() => {
        const named = table.moves.map((m, i) => ({ m, i })).filter(({ m }) => m.terms.length > 0);
        if (named.length === 0) return null;
        const shown = named.slice(-6);
        const sel = selectedMove ?? named[named.length - 1].i;
        const move = table.moves[sel];
        const term = move && TERM_BY_ID[move.terms[0]];
        return (
          <>
            <div className="move-feed" aria-label="Coups de la main">
              {shown.map(({ m, i }) => (
                <button key={i} className={`move-chip${i === sel ? ' active' : ''}`} onClick={() => setSelectedMove(i)}>
                  {table.players[m.seat].name} : <b>{m.label}</b>
                </button>
              ))}
            </div>
            {term && (
              <div className="move-explain">
                <b>
                  {table.players[move.seat].name} : {move.label}
                  {move.amount ? ` ${move.amount}` : ''}.
                </b>{' '}
                {term.term} : {term.definition}{' '}
                {move.terms.slice(1).map((id) => TERM_BY_ID[id] && <span key={id}>{TERM_BY_ID[id].term} : {TERM_BY_ID[id].definition} </span>)}
                <button type="button" className="link-btn" onClick={() => glossary.open(term.id)}>
                  Lexique →
                </button>
              </div>
            )}
          </>
        );
      })()}

      {table.handOver && table.result && (
        <div className="result">
          {table.result.showdown.length > 0 && (
            <p>{table.result.showdown.map((s) => `${table.players[s.seat].name} : ${s.hand}`).join(' · ')}</p>
          )}
          {table.result.summary.map((l, i) => (
            <p key={i}>
              <b>{l}</b>
            </p>
          ))}
          {coachNotes.map((c, i) => (
            <p key={`c${i}`} className="coach-note">
              Coach : {c}
            </p>
          ))}
          {heroBusted ? (
            <button
              className="btn btn-primary"
              onClick={() => {
                hero.stack = startStack;
                hero.out = false;
                startHand();
              }}
            >
              Recave ({startStack})
            </button>
          ) : others === 0 ? (
            <p>
              <b>Tu as gagné tous les jetons de la table !</b>
            </p>
          ) : (
            <button className="btn btn-primary" onClick={startHand} autoFocus>
              Main suivante
            </button>
          )}
        </div>
      )}

      {heroTurn && legal && (
        <div className="action-bar">
          {cfg.coach && advice && (
            <div className="coach">
              <span>
                Équité ≈{' '}
                <Calc how={advice.how.equity}>
                  <b>{Math.round(advice.equity * 100)} %</b>
                </Calc>{' '}
                {basisText(advice)} ({advice.opponents} adv.)
              </span>
              {advice.toCall > 0 && (
                <span>
                  Requis{' '}
                  <Calc how={advice.how.required}>
                    <b>{Math.round(advice.required * 100)} %</b>
                  </Calc>
                </span>
              )}
              {table.street === 'preflop' ? (
                <span>
                  {advice.handClass} ·{' '}
                  <Calc how={advice.how.top}>top {Math.max(1, Math.round(advice.topPercent * 100))} %</Calc> ·{' '}
                  <Calc how={advice.how.sklansky}>Sklansky {advice.sklansky <= 8 ? advice.sklansky : '-'}</Calc>
                </span>
              ) : (
                table.board.length < 5 && (
                  <span>
                    Outs d’amélioration{' '}
                    <Calc how={advice.how.outs}>
                      <b>{advice.outs}</b>
                    </Calc>
                  </span>
                )
              )}
              <em>{advice.verdict}</em>
            </div>
          )}
          <div className="buttons">
            {legal.canFold && (
              <button className="btn btn-fold" onClick={() => heroAct({ type: 'fold' })}>
                Fold
              </button>
            )}
            {legal.canCheck ? (
              <button className="btn btn-call" onClick={() => heroAct({ type: 'check' })}>
                Check
              </button>
            ) : (
              <button className="btn btn-call" onClick={() => heroAct({ type: 'call' })}>
                Call {legal.toCall}
              </button>
            )}
            {legal.canRaise && (
              <button className="btn btn-raise" onClick={() => heroAct({ type: table.currentBet === 0 ? 'bet' : 'raise', amount: raiseTo })}>
                {table.currentBet === 0 ? 'Miser' : 'Relancer à'} {raiseTo}
              </button>
            )}
          </div>
          {legal.canRaise && (
            <div className="sizing">
              {presets.map((p) => (
                <button key={p.label} className="btn btn-sm btn-ghost" onClick={() => setRaiseTo(p.amount)}>
                  {p.label}
                </button>
              ))}
              <input
                type="range"
                min={legal.minRaiseTo}
                max={legal.maxRaiseTo}
                step={Math.max(1, Math.round(cfg.bigBlind / 2))}
                value={raiseTo}
                onChange={(e) => setRaiseTo(Number(e.target.value))}
              />
            </div>
          )}
        </div>
      )}

      {showHistory && (
        <div className="history">
          {[...table.history].reverse().slice(0, 30).map((h) => (
            <details key={h.handNumber} open={h.handNumber === table.handNumber}>
              <summary>
                Main {h.handNumber}
                {h.result ? ` · ${h.result.net[HERO] >= 0 ? '+' : ''}${h.result.net[HERO]}` : ''}
              </summary>
              {h.lines.map((l, i) => (
                <div key={i}>{l}</div>
              ))}
            </details>
          ))}
        </div>
      )}
    </div>
  );
}
