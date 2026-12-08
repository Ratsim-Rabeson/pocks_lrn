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
