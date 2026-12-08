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

    switch (type) {
      case 'fold':
        p.folded = true;
        p.lastAction = 'Fold';
        this.log(`${p.name} se couche`);
        break;
      case 'check':
        p.lastAction = 'Check';
        this.log(`${p.name} checke`);
        break;
      case 'call': {
        const a = legal.toCall;
        this.commit(p, a);
        p.lastAction = `Call ${p.bet}`;
        this.log(`${p.name} paie ${a}${p.allIn ? ' (tapis)' : ''}`);
        break;
      }
      case 'bet':
      case 'raise': {
        if (!legal.canRaise) {
          // Relance non autorisée : on la convertit en call
          this.act({ type: legal.toCall > 0 ? 'call' : 'check' });
          return;
        }
        const target = Math.max(legal.minRaiseTo, Math.min(action.amount ?? legal.minRaiseTo, legal.maxRaiseTo));
        const raiseSize = target - this.currentBet;
        const full = raiseSize >= Math.max(this.lastRaiseSize, this.config.bigBlind);
        this.commit(p, target - p.bet);
        const verb = this.currentBet === 0 ? 'mise' : 'relance à';
        this.log(`${p.name} ${verb} ${target}${p.allIn ? ' (tapis)' : ''}`);
        p.lastAction = `${this.currentBet === 0 ? 'Mise' : 'Relance'} ${target}`;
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
