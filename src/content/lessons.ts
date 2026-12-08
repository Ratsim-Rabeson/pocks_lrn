/**
 * Fiches courtes affichées avant un exercice ("réflexe avant théorie").
 * Chaque fiche nomme le joueur ou l'auteur dont vient le concept.
 */
export interface Lesson {
  id: string;
  title: string;
  points: string[];
  source: string;
  /** Lecture « GTO » et lecture « exploitante » quand c'est pertinent. */
  styles?: { gto: string; exploit: string };
}

export const LESSONS: Record<string, Lesson> = {
  vocab: {
    id: 'vocab',
    title: 'Parler poker',
    points: [
      'Préflop, la grosse blinde compte comme la 1re mise : l’ouverture est la 2e, la sur-relance le 3-bet, puis 4-bet, 5-bet.',
      'Squeeze : 3-bet après une ouverture ET au moins un call. C-bet : le relanceur préflop mise au flop.',
      'Check-raise : checker puis relancer. Donk bet : miser dans le dernier relanceur, hors de position.',
      'Le lexique complet (onglet Lexique) donne chaque mot avec un exemple. En partie, chaque coup est nommé et expliqué.',
    ],
    source: 'Vocabulaire courant des tables live et en ligne, des années Brunson aux vidéos GTO actuelles.',
  },
  outs: {
    id: 'outs',
    title: 'Compter ses outs',
    points: [
      'Un out est une carte encore cachée qui te fait passer devant.',
      'Tirage couleur : 9 outs. Tirage quinte bilatéral : 8. Ventral : 4. Deux overcards : 6 (souvent « sales »).',
      'Retire les outs qui donnent aussi une meilleure main à l’adversaire (couleur plus haute, board qui paire contre un brelan).',
      'Couleur + quinte bilatérale : 15 outs, tu es souvent favori à deux cartes.',
    ],
    source: 'David Sklansky, The Theory of Poker ; méthode reprise par tous les manuels depuis.',
  },
  rule24: {
    id: 'rule24',
    title: 'La règle du 2 et du 4',
    points: [
      'Du flop à la river (deux cartes) : outs × 4. Du turn à la river (une carte) : outs × 2.',
      'Au-delà de 8 outs, la règle du 4 surestime : retire (outs − 8). Ex. 15 outs → 60 − 7 = 53 % (exact : 54 %).',
      'La règle du 4 ne vaut que si tu vois les deux cartes : face à une mise au flop qui sera suivie d’une autre au turn, raisonne avec × 2.',
    ],
    source: 'Phil Gordon, Little Green Book (règle popularisée) ; correction d’Ed Miller.',
  },
  potodds: {
    id: 'potodds',
    title: 'Pot odds : le prix du call',
    points: [
      'Équité requise = mise à payer ÷ pot final (pot + mise adverse + ton call).',
      'Repères : mise 1/3 pot → 20 %, 1/2 pot → 25 %, 2/3 pot → 28,6 %, pot → 33 %, 2× pot → 40 %.',
      'Plus la mise est grosse, plus il te faut d’équité.',
    ],
    source: 'David Sklansky, The Theory of Poker (chapitre sur les cotes).',
  },
  callfold: {
    id: 'callfold',
    title: 'Call ou fold : équité contre prix',
    points: [
      'Compte tes outs, convertis en % (règle du 2 et du 4), compare au % requis par les pot odds.',
      'Équité > requis : le call est rentable à long terme (EV positive), même si tu perds souvent.',
      'Cotes implicites : si tu peux gagner plus aux rues suivantes, tu peux payer un peu plus cher ; cotes inverses dans le cas contraire.',
    ],
    source: 'Théorème fondamental du poker de David Sklansky.',
    styles: {
      gto: 'Défendre assez souvent pour que les bluffs adverses ne soient pas automatiquement rentables (fréquence minimale de défense).',
      exploit: 'Contre un joueur qui ne bluffe jamais à la river, jette plus ; contre un maniaque, paie plus léger.',
    },
  },
  pfequity: {
    id: 'pfequity',
    title: 'Équités préflop à connaître',
    points: [
      'Paire contre deux cartes plus hautes : ~55/45 (le « coinflip »).',
      'Paire contre paire plus basse : ~80/20. Paire contre deux cartes plus basses : ~80-85 %.',
      'Main dominée (AK contre AQ) : ~70-75 % pour la meilleure.',
      'Deux cartes hautes contre deux basses (AK contre 76) : ~60-65 %. Les mains assorties gagnent ~2-3 %.',
    ],
    source: 'Repères classiques du jeu de tournoi (Harrington on Hold’em).',
  },
  combos: {
    id: 'combos',
    title: 'Combinatoire',
    points: [
      'Une paire : 6 combinaisons. Une main assortie : 4. Dépareillée : 12. Total d’une main non paire : 16.',
      'Chaque carte visible d’un rang retire des combinaisons : avec un roi au board, KK passe de 6 à 3.',
      'Sert à compter value contre bluffs dans la range adverse et à choisir des bluffs avec bloqueurs.',
    ],
    source: 'Ed Miller, Poker’s 1% ; Matthew Janda, Applications of No-Limit Hold’em.',
  },
  ev: {
    id: 'ev',
    title: 'Espérance (EV)',
    points: [
      'EV d’un call = équité × pot final − mise payée.',
      'Une décision à EV positive gagne de l’argent à long terme, quel que soit le résultat d’une main.',
      'Juger ses décisions, pas ses résultats : c’est la base du mental des pros.',
    ],
    source: 'David Sklansky, The Theory of Poker ; Annie Duke, Thinking in Bets.',
  },
  sklansky: {
    id: 'sklansky',
    title: 'Les groupes de Sklansky',
    points: [
      'Groupe 1 : AA, KK, QQ, JJ, AKs. Groupe 2 : TT, AQs, AJs, KQs, AK.',
      'Groupes 3-4 : mains fortes (99, 88, AQ, AJ, KJs, connecteurs assortis hauts).',
      'Groupes 5-8 : de plus en plus dépendants de la position. Le reste se jette.',
      'Classement ancien (années 1970-90) : bon point de départ, à affiner avec les ranges par position.',
    ],
    source: 'David Sklansky et Mason Malmuth, Hold’em Poker for Advanced Players.',
  },
  openrange: {
    id: 'openrange',
    title: 'Ranges d’ouverture par position (6-max)',
    points: [
      'Plus tu parles tard, plus tu ouvres de mains : UTG ~15 %, Hijack ~20 %, Cutoff ~27 %, Bouton ~45 %.',
      'Petite blinde : range large mais hors de position après le flop.',
      'Ranges simplifiées, inspirées des solvers (100 blindes, cash game). Les mains limites sont en fréquence mixte chez les solvers.',
    ],
    source: 'Solvers modernes (PioSOLVER, GTO Wizard) ; jeu de position de Doyle Brunson (Super/System).',
    styles: {
      gto: 'Ouvrir la range du tableau, toujours avec la même taille (2,5 blindes).',
      exploit: 'Blindes passives : ouvre plus large. Blindes qui 3-bettent beaucoup : resserre et garde les mains qui jouent bien contre un 3-bet.',
    },
  },
  showdown: {
    id: 'showdown',
    title: 'Lire le board vite',
    points: [
      'Ordre des mains : hauteur < paire < double paire < brelan < quinte < couleur < full < carré < quinte flush.',
      'Regarde d’abord le board : trois cartes d’une couleur ? une paire au board (full possible) ? quatre cartes qui se suivent ?',
      'Avec une paire au board, les doubles paires se jouent au kicker ; le board peut « jouer » pour les deux.',
    ],
    source: 'Daniel Negreanu : la lecture du board est la première étape de la lecture de mains.',
  },
  mratio: {
    id: 'mratio',
    title: 'Le ratio M de Harrington',
    points: [
      'M = tapis ÷ (petite blinde + grosse blinde + total des antes) : le nombre de tours que tu peux tenir sans jouer.',
      'Zone verte (M ≥ 20) : jeu complet. Jaune (10-20) : moins de mains spéculatives.',
      'Orange (6-10) : relance ou tapis. Rouge (< 6) : tapis ou fold.',
      'Le jeu moderne compte plutôt en grosses blindes, mais M rappelle l’effet des antes.',
    ],
    source: 'Dan Harrington, Harrington on Hold’em, tome 2.',
  },
};

export interface Reference {
  era: string;
  name: string;
  contribution: string;
  modules: string;
}

export const REFERENCES: Reference[] = [
  { era: 'Classiques (1970-2000)', name: 'Doyle Brunson, Super/System', contribution: 'Jeu agressif, pression sur l’adversaire', modules: '3, 5' },
  { era: 'Classiques', name: 'David Sklansky, The Theory of Poker', contribution: 'Théorème fondamental, espérance, cotes implicites', modules: '1, 3' },
  { era: 'Classiques', name: 'Sklansky et Malmuth, Hold’em for Advanced Players', contribution: 'Classement des mains de départ', modules: '2' },
  { era: 'Boom (2003-2012)', name: 'Dan Harrington, Harrington on Hold’em', contribution: 'Ratio M, zones de tapis, jeu de tournoi', modules: '4' },
  { era: 'Boom', name: 'Daniel Negreanu', contribution: 'Small ball, lecture des mains, jeu postflop', modules: '3, 6' },
  { era: 'Boom', name: 'Phil Ivey', contribution: 'Agressivité, lecture des adversaires', modules: '3, 5' },
  { era: 'Boom', name: 'Phil Hellmuth', contribution: 'Patience et survie en tournoi', modules: '4, 6' },
  { era: 'Boom', name: 'Chris Moneymaker', contribution: 'Joueur amateur devenu champion en 2003', modules: '6' },
  { era: 'Moderne (2013 à aujourd’hui)', name: 'Fedor Holz, Justin Bonomo', contribution: 'Tournois high roller, ranges équilibrées', modules: '4' },
  { era: 'Moderne', name: 'Linus Loeliger, Phil Galfond', contribution: 'Cash game GTO, fréquences et tailles de mise', modules: '3, 5' },
  { era: 'Moderne', name: 'Jared Tendler, The Mental Game of Poker', contribution: 'Tilt, gestion des émotions', modules: '6' },
  { era: 'Moderne', name: 'Solvers (PioSOLVER, GTO Wizard)', contribution: 'Stratégies d’équilibre préflop et postflop', modules: '2, 3, 5' },
];
