import { Card, Rng, cardsToString, defaultRng, deckWithout, shuffle } from '../engine/cards';
import { describeHand, evaluate } from '../engine/evaluator';

/**
 * Moteur de table de No-Limit Hold'em : blindes, antes, tours d'enchères,
 * relances minimales, tapis, pots annexes et abattage.
 * Indépendant de l'interface : il est piloté par `act()` et testable seul.
 */

export type Street = 'preflop' | 'flop' | 'turn' | 'river' | 'showdown';
export type ActionType = 'fold' | 'check' | 'call' | 'bet' | 'raise' | 'allin';

export interface Action {
  type: ActionType;
  /** Pour bet/raise : montant total misé sur ce tour après l'action ("raise to"). */
  amount?: number;
  /** Vitesse de décision : sert à repérer un snap call ou un tank. */
  speed?: 'snap' | 'tank';
}

/** Un coup joué, nommé avec le vocabulaire du poker (les ids renvoient au lexique). */
export interface Move {
  seat: number;
  street: Street;
  /** Type normalisé (un tapis devient bet, raise ou call). */
  type: Exclude<ActionType, 'allin'>;
  label: string;
  terms: string[];
  amount?: number;
}

export interface SeatConfig {
  name: string;
  stack: number;
  isHuman: boolean;
  botId?: string;
}

export interface Player extends SeatConfig {
  seat: number;
  hole: Card[];
  folded: boolean;
  allIn: boolean;
  /** Mise engagée sur le tour d'enchères en cours. */
  bet: number;
  /** Total engagé dans la main (antes comprises). */
  contributed: number;
  hasActed: boolean;
  /** Peut encore relancer (faux après une relance incomplète à tapis). */
  canRaise: boolean;
  /** Joueur éliminé (tapis à zéro au début de la main). */
  out: boolean;
  lastAction?: string;
}

export interface Pot {
  amount: number;
  eligible: number[];
  winners: number[];
}

export interface HandResult {
  pots: Pot[];
  /** Gains nets de chaque siège sur la main. */
  net: Record<number, number>;
  showdown: { seat: number; hand: string; cards: Card[] }[];
  summary: string[];
}

export interface TableConfig {
  smallBlind: number;
  bigBlind: number;
  ante: number;
}

export interface LegalActions {
  canFold: boolean;
  canCheck: boolean;
  toCall: number;
  canRaise: boolean;
  minRaiseTo: number;
  maxRaiseTo: number;
}

export interface HandHistoryEntry {
  handNumber: number;
  lines: string[];
  board: Card[];
  result?: HandResult;
}

export interface ForcedCards {
  /** Cartes imposées par siège (ex. pour rejouer une situation). */
  holes?: Record<number, Card[]>;
  board?: Card[];
}

export class Table {
  players: Player[];
  config: TableConfig;
  button = -1;
  board: Card[] = [];
  deck: Card[] = [];
  street: Street = 'showdown';
  currentBet = 0;
  /** Taille de la dernière relance complète (sert au minimum de relance). */
  lastRaiseSize = 0;
  toAct = -1;
  handNumber = 0;
  handOver = true;
  result: HandResult | null = null;
  /** Coups de la main en cours, dans l'ordre. */
  moves: Move[] = [];
  /** Sièges des blindes de la main en cours. */
  sbSeat = -1;
  bbSeat = -1;
  /** Nombre de mises/relances sur le tour (préflop : la grosse blinde compte pour 1). */
  private streetRaises = 0;
  private callsSinceRaise = 0;
  private limpers = 0;
  private preflopAggressor = -1;
  private streetAggressor = -1;
  /** Dernier agresseur de la rue précédente (-1 si tout le monde a checké). */
  private prevAggressor = -1;
  private checkedThisStreet = new Set<number>();
  /** Nombre de rues consécutives où ce joueur a été l'agresseur. */
  private aggStreak: Record<number, number> = {};
  history: HandHistoryEntry[] = [];
  private rng: Rng;
  private pendingBoard: Card[] = [];

  constructor(seats: SeatConfig[], config: TableConfig, rng: Rng = defaultRng) {
    this.config = { ...config };
    this.rng = rng;
    this.players = seats.map((s, i) => ({
      ...s,
      seat: i,
      hole: [],
      folded: false,
      allIn: false,
      bet: 0,
      contributed: 0,
      hasActed: false,
      canRaise: true,
      out: s.stack <= 0,
    }));
  }

  get pot(): number {
    return this.players.reduce((n, p) => n + p.contributed, 0);
  }

  get current(): HandHistoryEntry | undefined {
    return this.history[this.history.length - 1];
  }

  activePlayers(): Player[] {
    return this.players.filter((p) => !p.out);
  }

  inHand(): Player[] {
    return this.players.filter((p) => !p.out && !p.folded);
  }

  private nextSeat(from: number, pred: (p: Player) => boolean): number {
    const n = this.players.length;
    for (let k = 1; k <= n; k++) {
      const i = (from + k) % n;
      if (pred(this.players[i])) return i;
    }
    return -1;
  }

  private log(line: string) {
    this.current?.lines.push(line);
  }

  /** Démarre une nouvelle main. Retourne false s'il reste moins de deux joueurs. */
  startHand(forced: ForcedCards = {}): boolean {
    for (const p of this.players) if (p.stack <= 0) p.out = true;
    const alive = this.activePlayers();
    if (alive.length < 2) return false;

    this.handNumber++;
    this.history.push({ handNumber: this.handNumber, lines: [], board: [] });
    if (this.history.length > 100) this.history.shift();
    this.result = null;
    this.handOver = false;
    this.board = [];
    this.street = 'preflop';
    for (const p of this.players) {
      p.hole = [];
      p.folded = p.out;
      p.allIn = false;
      p.bet = 0;
      p.contributed = 0;
      p.hasActed = false;
      p.canRaise = true;
      p.lastAction = undefined;
    }

    this.button = this.nextSeat(this.button < 0 ? -1 : this.button, (p) => !p.out);
    const headsUp = alive.length === 2;
    const sbSeat = headsUp ? this.button : this.nextSeat(this.button, (p) => !p.out);
    const bbSeat = this.nextSeat(sbSeat, (p) => !p.out);
    this.sbSeat = sbSeat;
    this.bbSeat = bbSeat;
    this.moves = [];
    this.streetRaises = 1;
    this.callsSinceRaise = 0;
    this.limpers = 0;
    this.preflopAggressor = -1;
    this.streetAggressor = -1;
    this.prevAggressor = -1;
    this.checkedThisStreet = new Set();
    this.aggStreak = {};

    // Cartes
    const forcedCards = [...Object.values(forced.holes ?? {}).flat(), ...(forced.board ?? [])];
    this.deck = shuffle(deckWithout(forcedCards), this.rng);
    for (const p of alive) {
      p.hole = forced.holes?.[p.seat] ? [...forced.holes[p.seat]] : [this.deck.pop()!, this.deck.pop()!];
    }
    this.pendingBoard = [...(forced.board ?? [])];

    this.log(`Main n°${this.handNumber}, bouton : ${this.players[this.button].name}`);
    const { ante, smallBlind, bigBlind } = this.config;
    if (ante > 0) for (const p of alive) this.postForced(p, ante, false);
    this.postForced(this.players[sbSeat], smallBlind, true);
    this.postForced(this.players[bbSeat], bigBlind, true);
    this.log(`Blindes ${smallBlind}/${bigBlind}${ante ? `, ante ${ante}` : ''}`);
    this.currentBet = bigBlind;
    this.lastRaiseSize = bigBlind;
    this.players[sbSeat].lastAction = `PB ${this.players[sbSeat].bet}`;
    this.players[bbSeat].lastAction = `GB ${this.players[bbSeat].bet}`;

    this.toAct = this.nextSeat(bbSeat, (p) => this.canAct(p));
    if (this.toAct < 0 || this.roundComplete()) this.endBettingRound();
    return true;
  }

  private postForced(p: Player, amount: number, isBlind: boolean) {
    const a = Math.min(amount, p.stack);
    p.stack -= a;
    p.contributed += a;
    if (isBlind) p.bet += a;
    if (p.stack === 0) p.allIn = true;
  }

  private canAct(p: Player): boolean {
    return !p.out && !p.folded && !p.allIn;
  }

  legalActions(seat = this.toAct): LegalActions {
    const p = this.players[seat];
    const toCall = Math.min(this.currentBet - p.bet, p.stack);
    const maxRaiseTo = p.bet + p.stack;
    const minRaiseTo = Math.min(this.currentBet + Math.max(this.lastRaiseSize, this.config.bigBlind), maxRaiseTo);
    const othersCanRespond = this.players.some((o) => o !== p && this.canAct(o));
    return {
      canFold: toCall > 0,
      canCheck: toCall === 0,
      toCall,
      canRaise: p.canRaise && maxRaiseTo > this.currentBet && othersCanRespond,
      minRaiseTo,
      maxRaiseTo,
    };
  }

  act(action: Action): void {
    if (this.handOver || this.toAct < 0) throw new Error('Aucune action attendue');
    const p = this.players[this.toAct];
    const legal = this.legalActions();
    let type = action.type;

    if (type === 'allin') {
      if (legal.canRaise && legal.maxRaiseTo > this.currentBet) {
        type = this.currentBet === 0 ? 'bet' : 'raise';
        action = { type, amount: legal.maxRaiseTo };
      } else type = 'call';
    }
    if (type === 'check' && !legal.canCheck) type = 'call';
    if (type === 'call' && legal.toCall === 0) type = 'check';
    if (type === 'fold' && legal.canCheck) type = 'check';

    const before = { currentBet: this.currentBet, pot: this.pot, toCall: legal.toCall, lastRaiseSize: this.lastRaiseSize };
    let amount: number | undefined;

    switch (type) {
      case 'fold':
        p.folded = true;
        break;
      case 'check':
        break;
      case 'call': {
        this.commit(p, legal.toCall);
        amount = p.bet;
        break;
      }
      case 'bet':
      case 'raise': {
        if (!legal.canRaise) {
          // Relance non autorisée : on la convertit en call
          this.act({ type: legal.toCall > 0 ? 'call' : 'check', speed: action.speed });
          return;
        }
        const target = Math.max(legal.minRaiseTo, Math.min(action.amount ?? legal.minRaiseTo, legal.maxRaiseTo));
        const raiseSize = target - this.currentBet;
        const full = raiseSize >= Math.max(this.lastRaiseSize, this.config.bigBlind);
        this.commit(p, target - p.bet);
        amount = target;
        type = before.currentBet === 0 ? 'bet' : 'raise';
        if (full) this.lastRaiseSize = raiseSize;
        this.currentBet = target;
        for (const o of this.players) {
          if (o === p || !this.canAct(o)) continue;
          if (full) o.canRaise = true;
          else if (o.hasActed) o.canRaise = false;
          o.hasActed = false;
        }
        break;
      }
    }

    const move = this.classify(p, type, amount, before, action.speed);
    this.moves.push(move);
    p.lastAction = move.label + (amount ? ` ${amount}` : '');
    this.log(`${p.name} : ${move.label}${amount ? ` ${amount}` : ''}${p.allIn && type !== 'fold' ? ' (tapis)' : ''}`);
    p.hasActed = true;
    this.advance();
  }

  private commit(p: Player, amount: number) {
    const a = Math.min(amount, p.stack);
    p.stack -= a;
    p.bet += a;
    p.contributed += a;
    if (p.stack === 0) p.allIn = true;
  }

  private roundComplete(): boolean {
    return this.players.every((p) => !this.canAct(p) || (p.hasActed && p.bet === this.currentBet));
  }

  private advance() {
    if (this.inHand().length === 1) {
      this.finishHand();
      return;
    }
    if (this.roundComplete()) {
      this.endBettingRound();
      return;
    }
    this.toAct = this.nextSeat(this.toAct, (p) => this.canAct(p) && (!p.hasActed || p.bet < this.currentBet));
  }

  private dealBoard(n: number) {
    for (let i = 0; i < n; i++) {
      const forced = this.pendingBoard.shift();
      this.board.push(forced ?? this.deck.pop()!);
    }
    if (this.current) this.current.board = [...this.board];
  }

  private endBettingRound() {
    for (const p of this.players) {
      p.bet = 0;
      p.hasActed = false;
      p.canRaise = true;
    }
    this.currentBet = 0;
    this.lastRaiseSize = this.config.bigBlind;
    if (this.street === 'preflop') this.preflopAggressor = this.streetAggressor;
    if (this.streetAggressor < 0) this.aggStreak = {};
    else for (const k of Object.keys(this.aggStreak)) if (Number(k) !== this.streetAggressor) delete this.aggStreak[Number(k)];
    this.prevAggressor = this.streetAggressor;
    this.streetAggressor = -1;
    this.streetRaises = 0;
    this.callsSinceRaise = 0;
    this.checkedThisStreet = new Set();

    const next: Record<Street, Street> = { preflop: 'flop', flop: 'turn', turn: 'river', river: 'showdown', showdown: 'showdown' };
    this.street = next[this.street];
    if (this.street === 'flop') this.dealBoard(3);
    else if (this.street === 'turn' || this.street === 'river') this.dealBoard(1);
    if (this.street !== 'showdown') this.log(`${this.streetName()} : ${cardsToString(this.board)}`);

    if (this.street === 'showdown') {
      this.finishHand();
      return;
    }
    const actors = this.players.filter((p) => this.canAct(p));
    if (actors.length <= 1) {
      // Plus personne ne peut miser : on déroule le board.
      this.endBettingRound();
      return;
    }
    for (const p of this.players) if (!p.folded) p.lastAction = undefined;
    this.toAct = this.nextSeat(this.button, (p) => this.canAct(p));
  }

  /** Distance au bouton dans l'ordre de parole postflop (0 = premier après le bouton). */
  private order(seat: number): number {
    const n = this.players.length;
    return (seat - this.button - 1 + 2 * n) % n;
  }

  /** Nomme le coup qui vient d'être joué (open, 3-bet, squeeze, c-bet, check-raise...). */
  private classify(
    p: Player,
    type: ActionType,
    amount: number | undefined,
    before: { currentBet: number; pot: number; toCall: number; lastRaiseSize: number },
    speed?: 'snap' | 'tank',
  ): Move {
    const seat = p.seat;
    const street = this.street;
    const terms: string[] = [];
    let label = '';
    const checkedBefore = this.checkedThisStreet.has(seat);

    if (type === 'fold') {
      label = checkedBefore ? 'Check-fold' : 'Fold';
      if (checkedBefore) terms.push('checkfold');
    } else if (type === 'check') {
      this.checkedThisStreet.add(seat);
      label = 'Check';
    } else if (type === 'call') {
      if (street === 'preflop') {
        if (this.streetRaises <= 1) {
          if (seat === this.sbSeat && this.limpers === 0) [label, terms[0]] = ['Complète', 'complete'];
          else if (this.limpers > 0) [label, terms[0]] = ['Over-limp', 'overlimp'];
          else [label, terms[0]] = ['Limp', 'limp'];
          this.limpers++;
        } else if (this.streetRaises === 2) {
          if (seat === this.sbSeat || seat === this.bbSeat) [label, terms[0]] = ['Défense (call)', 'blinddefense'];
          else if (before.toCall === before.currentBet) [label, terms[0]] = ['Cold call', 'coldcall'];
          else [label, terms[0]] = ['Call', 'callraise'];
        } else [label, terms[0]] = [`Call du ${this.streetRaises}-bet`, 'callraise'];
      } else if (checkedBefore) [label, terms[0]] = ['Check-call', 'checkcall'];
      else label = 'Call';
      if (speed === 'snap') {
        label = label === 'Call' ? 'Snap call' : `${label} (snap)`;
        terms.unshift('snapcall');
      } else if (speed === 'tank') {
        label = `${label} (après tank)`;
        terms.push('tank');
      }
      this.callsSinceRaise++;
    } else {
      // bet ou raise
      this.streetRaises++;
      const n = this.streetRaises;
      if (street === 'preflop') {
        const nPlayers = this.activePlayers().length;
        const late = seat === this.button || seat === this.sbSeat || (nPlayers >= 4 && this.order(seat) === this.order(this.button) - 1);
        if (n === 2) {
          if (this.limpers > 0) [label, terms[0]] = ['Iso-raise', 'isoraise'];
          else if (late) [label, terms[0]] = ['Open (steal)', 'steal'];
          else [label, terms[0]] = ['Open', 'open'];
        } else if (n === 3) {
          if (this.callsSinceRaise > 0) [label, terms[0]] = ['Squeeze', 'squeeze'];
          else [label, terms[0]] = ['3-bet', '3bet'];
        } else if (n === 4) [label, terms[0]] = ['4-bet', '4bet'];
        else [label, terms[0]] = [`${n}-bet`, '5bet'];
      } else if (type === 'bet') {
        const pfa = this.preflopAggressor;
        const streak = this.aggStreak[seat] ?? 0;
        if (street === 'flop' && seat === pfa) [label, terms[0]] = ['C-bet', 'cbet'];
        else if (seat === this.prevAggressor && streak >= 2 && street === 'river') [label, terms[0]] = ['Triple barrel', 'barrel3'];
        else if (seat === this.prevAggressor) [label, terms[0]] = ['Double barrel', 'barrel2'];
        else if (street !== 'flop' && seat === pfa && this.prevAggressor < 0) [label, terms[0]] = ['Delayed c-bet', 'delayedcbet'];
        else if (this.prevAggressor >= 0 && !this.players[this.prevAggressor].folded && this.order(this.prevAggressor) > this.order(seat))
          [label, terms[0]] = ['Donk bet', 'donk'];
        else if (street !== 'flop' && this.prevAggressor < 0) {
          const inPosition = !this.inHand().some((o) => o.seat !== seat && this.order(o.seat) > this.order(seat));
          [label, terms[0]] = inPosition ? ['Stab', 'stab'] : ['Probe bet', 'probe'];
        } else [label, terms[0]] = ['Mise', 'bet'];
        if (amount && amount > before.pot) {
          label += ' (overbet)';
          terms.push('overbet');
        }
      } else if (checkedBefore) [label, terms[0]] = ['Check-raise', 'checkraise'];
      else if (n === 2) [label, terms[0]] = ['Relance', 'raise'];
      else [label, terms[0]] = [`${n}-bet`, n === 3 ? '3bet' : '4bet'];
      if (type === 'raise' && amount && !p.allIn && amount - before.currentBet === Math.max(before.lastRaiseSize, this.config.bigBlind)) {
        label += ' (min-raise)';
        terms.push('minraise');
      }
      this.callsSinceRaise = 0;
      if (this.streetAggressor !== seat) this.aggStreak[seat] = (this.aggStreak[seat] ?? 0) + 1;
      this.streetAggressor = seat;
    }
    if (p.allIn && type !== 'fold' && type !== 'check') {
      label = type === 'call' ? `${label} (tapis)` : `Tapis : ${label}`;
      terms.push('shove');
    }
    return { seat, street, type: type as Move['type'], label, terms, amount };
  }

  streetName(): string {
    return { preflop: 'Préflop', flop: 'Flop', turn: 'Turn', river: 'River', showdown: 'Abattage' }[this.street];
  }

  /** Clôture la main : remboursement de la mise non payée, pots annexes, attribution. */
  private finishHand() {
    this.handOver = true;
    this.toAct = -1;
    const start: Record<number, number> = {};
    for (const p of this.players) start[p.seat] = p.stack + p.contributed;

    // Remboursement de la part non suivie de la plus grosse mise.
    const sorted = [...this.players].sort((a, b) => b.contributed - a.contributed);
    if (sorted.length >= 2 && sorted[0].contributed > sorted[1].contributed) {
      const refund = sorted[0].contributed - sorted[1].contributed;
      sorted[0].contributed -= refund;
      sorted[0].stack += refund;
    }

    const contenders = this.inHand();
    const summary: string[] = [];
    const showdown: HandResult['showdown'] = [];
    const scores: Record<number, number> = {};
    const needShowdown = contenders.length > 1;
    if (needShowdown) {
      if (this.board.length < 5) this.dealBoard(5 - this.board.length);
      for (const p of contenders) {
        scores[p.seat] = evaluate([...p.hole, ...this.board]);
        showdown.push({ seat: p.seat, hand: describeHand(scores[p.seat]), cards: p.hole });
      }
    }

    const levels = [...new Set(this.players.map((p) => p.contributed).filter((c) => c > 0))].sort((a, b) => a - b);
    const pots: Pot[] = [];
    let prev = 0;
    for (const level of levels) {
      let amount = 0;
      for (const p of this.players) amount += Math.max(0, Math.min(p.contributed, level) - prev);
      const eligible = contenders.filter((p) => p.contributed >= level).map((p) => p.seat);
      prev = level;
      if (amount === 0) continue;
      const last = pots[pots.length - 1];
      if (last && sameSet(last.eligible, eligible)) last.amount += amount;
      else pots.push({ amount, eligible: eligible.length ? eligible : contenders.map((p) => p.seat), winners: [] });
    }

    for (const pot of pots) {
      let winners: number[];
      if (!needShowdown) winners = [contenders[0].seat];
      else {
        const best = Math.max(...pot.eligible.map((s) => scores[s]));
        winners = pot.eligible.filter((s) => scores[s] === best);
      }
      pot.winners = winners;
      const share = Math.floor(pot.amount / winners.length);
      let rest = pot.amount - share * winners.length;
      // Jetons impairs : au premier gagnant après le bouton.
      const n = this.players.length;
      const dist = (s: number) => (s - this.button - 1 + 2 * n) % n;
      const order = [...winners].sort((a, b) => dist(a) - dist(b));
      for (const s of order) {
        this.players[s].stack += share + (rest > 0 ? 1 : 0);
        if (rest > 0) rest--;
      }
      const names = winners.map((s) => this.players[s].name).join(' et ');
      summary.push(
        `${names} ${winners.length > 1 ? 'partagent' : 'remporte'} ${pot.amount}` +
          (needShowdown ? ` avec ${describeHand(scores[winners[0]])}` : ''),
      );
    }

    for (const p of this.players) {
      p.contributed = 0;
      p.bet = 0;
    }
    const net: Record<number, number> = {};
    for (const p of this.players) net[p.seat] = p.stack - start[p.seat];
    this.result = { pots, net, showdown, summary };
    if (needShowdown) for (const s of showdown) this.log(`${this.players[s.seat].name} montre ${cardsToString(s.cards)} : ${s.hand}`);
    for (const line of summary) this.log(line);
    if (this.current) this.current.result = this.result;
    this.street = 'showdown';
  }
}

function sameSet(a: number[], b: number[]) {
  return a.length === b.length && a.every((x) => b.includes(x));
}
