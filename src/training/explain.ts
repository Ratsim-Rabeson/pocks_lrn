/**
 * Valeurs annotées dans les explications : `{{valeur|calcul}}`.
 * L'explication reste une chaîne (elle est stockée telle quelle pour la révision) ;
 * l'interface affiche chaque valeur annotée avec un tooltip qui détaille le calcul.
 */

export type CalcSegment = { text: string } | { value: string; how: string };

const FORBIDDEN = ['|', '{{', '}}'];
const PATTERN = /\{\{([^|{}]+)\|([^{}]+?)\}\}/g;

/** Annote `value` avec l'explication de son calcul. */
export function calc(value: string, how: string): string {
  for (const s of [value, how]) {
    if (FORBIDDEN.some((f) => s.includes(f))) {
      throw new Error(`calc : « ${s} » contient un caractère réservé`);
    }
  }
  return `{{${value}|${how}}}`;
}

/** Découpe une explication en texte simple et valeurs annotées. Un balisage incomplet reste du texte. */
export function parseCalcs(text: string): CalcSegment[] {
  const out: CalcSegment[] = [];
  let last = 0;
  for (const m of text.matchAll(PATTERN)) {
    if (m.index > last) out.push({ text: text.slice(last, m.index) });
    out.push({ value: m[1], how: m[2] });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out;
}

/** Version texte simple : chaque valeur annotée est remplacée par la valeur seule. */
export function stripCalcs(text: string): string {
  return text.replace(PATTERN, '$1');
}
