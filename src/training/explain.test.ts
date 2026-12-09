import { describe, expect, it } from 'vitest';
import { calc, parseCalcs, stripCalcs } from './explain';

describe('valeurs annotées des explications', () => {
  it('aller-retour : calc puis parseCalcs', () => {
    const text = `Il faut ${calc('22,2 %', '40 / 180 = 22,2 %')} pour payer.`;
    expect(parseCalcs(text)).toEqual([
      { text: 'Il faut ' },
      { value: '22,2 %', how: '40 / 180 = 22,2 %' },
      { text: ' pour payer.' },
    ]);
  });

  it('plusieurs valeurs, collées ou en fin de texte', () => {
    const text = `${calc('A', 'a')}${calc('B', 'b')} et ${calc('C', 'c')}`;
    expect(parseCalcs(text)).toEqual([
      { value: 'A', how: 'a' },
      { value: 'B', how: 'b' },
      { text: ' et ' },
      { value: 'C', how: 'c' },
    ]);
  });

  it('un texte sans balise reste un seul segment', () => {
    expect(parseCalcs('9 outs : 36 %.')).toEqual([{ text: '9 outs : 36 %.' }]);
    expect(parseCalcs('')).toEqual([]);
  });

  it('une balise incomplète reste du texte', () => {
    expect(parseCalcs('a {{b|c d')).toEqual([{ text: 'a {{b|c d' }]);
    expect(parseCalcs('a {{b}} c')).toEqual([{ text: 'a {{b}} c' }]);
  });

  it('stripCalcs garde la valeur seule', () => {
    expect(stripCalcs(`EV ${calc('+12', '0,4 × 300 − 108')}.`)).toBe('EV +12.');
    expect(stripCalcs('rien à retirer')).toBe('rien à retirer');
  });

  it('refuse un contenu qui casserait le balisage', () => {
    expect(() => calc('a|b', 'x')).toThrow();
    expect(() => calc('a', 'x }} y')).toThrow();
    expect(() => calc('a', 'x {{ y')).toThrow();
  });
});
