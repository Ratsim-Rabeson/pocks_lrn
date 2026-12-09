import { describe, expect, it } from 'vitest';
import { parseCards, seededRng } from '../engine/cards';
import { Table } from './table';
import { decide } from './bots';

const cfg = { smallBlind: 5, bigBlind: 10, ante: 0 };
const seats = (stacks: number[]) => stacks.map((s, i) => ({ name: `J${i}`, stack: s, isHuman: i === 0 }));
const total = (t: Table) => t.players.reduce((n, p) => n + p.stack, 0) + t.pot;

describe('table', () => {
  it('poste les blindes et donne la parole après la grosse blinde', () => {
    const t = new Table(seats([1000, 1000, 1000, 1000]), cfg, seededRng(1));
    t.startHand();
    expect(t.button).toBe(0);
    expect(t.players[1].bet).toBe(5);
    expect(t.players[2].bet).toBe(10);
    expect(t.toAct).toBe(3);
    expect(t.pot).toBe(15);
  });

  it('en tête-à-tête, le bouton est petite blinde et parle en premier préflop', () => {
    const t = new Table(seats([1000, 1000]), cfg, seededRng(1));
    t.startHand();
    expect(t.button).toBe(0);
    expect(t.players[0].bet).toBe(5);
    expect(t.toAct).toBe(0);
    t.act({ type: 'call' });
    expect(t.toAct).toBe(1); // option de la grosse blinde
    t.act({ type: 'check' });
    expect(t.street).toBe('flop');
    expect(t.toAct).toBe(1); // après le flop, la grosse blinde parle en premier
  });

  it('donne le pot au dernier joueur restant et rembourse la mise non payée', () => {
    const t = new Table(seats([1000, 1000, 1000]), cfg, seededRng(1));
    t.startHand();
    t.act({ type: 'raise', amount: 30 }); // bouton
    t.act({ type: 'fold' }); // PB
    t.act({ type: 'fold' }); // GB
    expect(t.handOver).toBe(true);
    expect(t.players[0].stack).toBe(1015);
    expect(total(t)).toBe(3000);
  });

  it('impose une relance minimale', () => {
    const t = new Table(seats([1000, 1000, 1000]), cfg, seededRng(1));
    t.startHand();
    const l = t.legalActions();
    expect(l.minRaiseTo).toBe(20);
    t.act({ type: 'raise', amount: 50 });
    expect(t.legalActions().minRaiseTo).toBe(90);
  });

  it('crée des pots annexes et les attribue', () => {
    // J0 (100) a la meilleure main, J1 (300) la deuxième, J2 (1000) la pire
    const t = new Table(seats([100, 300, 1000]), cfg, seededRng(5));
    t.startHand({
      holes: { 0: parseCards('AsAh'), 1: parseCards('KsKh'), 2: parseCards('7c2d') },
      board: parseCards('AdKd9c4h3s'),
    });
    // bouton = J0, PB = J1, GB = J2
    t.act({ type: 'allin' }); // J0 100
    t.act({ type: 'allin' }); // J1 300
    t.act({ type: 'call' }); // J2 paie 300
    expect(t.handOver).toBe(true);
    const r = t.result!;
    expect(r.pots.length).toBe(2);
    expect(r.pots[0].amount).toBe(300);
    expect(r.pots[0].winners).toEqual([0]);
    expect(r.pots[1].amount).toBe(400);
    expect(r.pots[1].winners).toEqual([1]);
    expect(t.players[0].stack).toBe(300);
    expect(t.players[1].stack).toBe(400);
    expect(t.players[2].stack).toBe(700);
  });

  it('partage le pot en cas d\'égalité', () => {
    const t = new Table(seats([500, 500]), cfg, seededRng(2));
    t.startHand({ holes: { 0: parseCards('2c3d'), 1: parseCards('2h3s') }, board: parseCards('AsKsQsJsTs') });
    t.act({ type: 'allin' });
    t.act({ type: 'call' });
    expect(t.players[0].stack).toBe(500);
    expect(t.players[1].stack).toBe(500);
  });

  it('conserve les jetons sur des centaines de mains entre bots', () => {
    const rng = seededRng(9);
    const t = new Table(seats([1000, 1000, 1000, 1000, 1000, 1000]), { smallBlind: 5, bigBlind: 10, ante: 1 }, rng);
    const styles = ['tag', 'lap', 'maniac', 'gto', 'tag', 'lap'] as const;
    let hands = 0;
    while (hands < 300 && t.startHand()) {
      let guard = 0;
      while (!t.handOver) {
        const seat = t.toAct;
        t.act(decide(t, seat, { style: styles[seat], level: ((seat % 3) + 1) as 1 | 2 | 3 }, rng));
        expect(total(t)).toBe(6000);
        if (++guard > 200) throw new Error('boucle infinie');
      }
      expect(t.players.reduce((n, p) => n + p.stack, 0)).toBe(6000);
      hands++;
    }
    expect(hands).toBeGreaterThan(20);
  });
});

describe('nom des coups', () => {
  const labels = (t: Table) => t.moves.map((m) => m.label);

  it('reconnaît open, cold call, squeeze, 4-bet et c-bet', () => {
    const t = new Table(seats([1000, 1000, 1000, 1000, 1000, 1000]), cfg, seededRng(3));
    t.startHand(); // bouton 0, PB 1, GB 2, UTG 3
    t.act({ type: 'raise', amount: 25 }); // UTG
    t.act({ type: 'call' }); // HJ
    t.act({ type: 'raise', amount: 100 }); // CO
    t.act({ type: 'fold' }); // BTN
    t.act({ type: 'fold' }); // PB
    t.act({ type: 'raise', amount: 300 }); // GB
    t.act({ type: 'fold' }); // UTG
    t.act({ type: 'fold' }); // HJ
    t.act({ type: 'call', speed: 'snap' }); // CO
    expect(labels(t)).toEqual(['Open', 'Cold call', 'Squeeze', 'Fold', 'Fold', '4-bet', 'Fold', 'Fold', 'Call du 4-bet (snap)']);
    expect(t.street).toBe('flop');
    t.act({ type: 'bet', amount: 200 }); // GB, relanceur préflop
    t.act({ type: 'call' }); // CO
    expect(labels(t).slice(-2)).toEqual(['C-bet', 'Call']);
    t.act({ type: 'bet', amount: 300 }); // turn
    expect(labels(t).at(-1)).toBe('Double barrel');
  });

  it('reconnaît limp, iso-raise, défense, donk bet et check-raise', () => {
    const t = new Table(seats([1000, 1000, 1000, 1000]), cfg, seededRng(4));
    t.startHand(); // bouton 0, PB 1, GB 2, UTG 3
    t.act({ type: 'call' }); // UTG limp
    t.act({ type: 'raise', amount: 40 }); // bouton iso
    t.act({ type: 'fold' }); // PB
    t.act({ type: 'call' }); // GB défend
    t.act({ type: 'call' }); // UTG
    expect(labels(t)).toEqual(['Limp', 'Iso-raise', 'Fold', 'Défense (call)', 'Call']);
    t.act({ type: 'bet', amount: 50 }); // GB mise dans le relanceur
    expect(labels(t).at(-1)).toBe('Donk bet');
    t.act({ type: 'fold' }); // UTG
    t.act({ type: 'call' }); // bouton
    // turn : GB checke, le bouton mise, GB relance
    t.act({ type: 'check' });
    t.act({ type: 'bet', amount: 100 });
    t.act({ type: 'raise', amount: 300 });
    expect(labels(t).slice(-3)).toEqual(['Check', 'Mise', 'Check-raise']);
  });
});

describe('type des coups', () => {
  it('enregistre le type normalisé de chaque coup et expose les blindes', () => {
    const t = new Table(seats([1000, 1000, 1000, 1000]), cfg, seededRng(5));
    t.startHand(); // bouton 0, PB 1, GB 2, UTG 3
    expect([t.sbSeat, t.bbSeat]).toEqual([1, 2]);
    t.act({ type: 'raise', amount: 30 }); // UTG
    t.act({ type: 'allin' }); // bouton : tapis = relance
    t.act({ type: 'fold' }); // PB
    t.act({ type: 'check' }); // GB : check impossible, converti en call
    expect(t.moves.map((m) => m.type)).toEqual(['raise', 'raise', 'fold', 'call']);
  });
});
