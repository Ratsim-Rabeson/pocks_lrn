/**
 * Lexique du poker : les mots que l'on entend à la table et dans les vidéos.
 * `level` : 1 = indispensable, 2 = joueur régulier, 3 = jeu avancé / moderne.
 * Les identifiants sont utilisés par la table de jeu pour expliquer chaque coup.
 */
export type GlossaryCategory = 'preflop' | 'postflop' | 'mains' | 'maths' | 'profils' | 'tournoi' | 'table';

export const CATEGORY_NAMES: Record<GlossaryCategory, string> = {
  preflop: 'Actions préflop',
  postflop: 'Actions postflop',
  mains: 'Mains et board',
  maths: 'Maths et théorie',
  profils: 'Profils et statistiques',
  tournoi: 'Tournoi',
  table: 'Table et vie de joueur',
};

export interface Term {
  id: string;
  term: string;
  aka?: string;
  category: GlossaryCategory;
  level: 1 | 2 | 3;
  definition: string;
  example?: string;
  /** Pour les mots qui désignent une valeur : comment la calculer, avec un exemple chiffré. */
  calc?: TermCalc;
}

export interface TermCalc {
  formula: string;
  example: string;
}

const TERMS: Term[] = [
  // ---------------- Préflop ----------------
  { id: 'limp', term: 'Limp', category: 'preflop', level: 1, definition: 'Entrer dans le coup préflop en payant seulement la grosse blinde, sans relancer.', example: 'UTG paie 2 € à 1/2 € : il limpe. Le jeu moderne le déconseille, sauf depuis la petite blinde.' },
  { id: 'overlimp', term: 'Over-limp', category: 'preflop', level: 2, definition: 'Limper derrière un ou plusieurs joueurs qui ont déjà limpé.', example: 'Deux joueurs limpent, tu paies aussi la grosse blinde avec 6♠5♠ au bouton.' },
  { id: 'complete', term: 'Compléter', category: 'preflop', level: 1, definition: 'Depuis la petite blinde, ajouter la demi-blinde manquante pour voir le flop sans relancer.' },
  { id: 'open', term: 'Open (ouverture)', aka: 'Raise first in', category: 'preflop', level: 1, definition: 'Être le premier à relancer préflop, alors que personne n’est encore entré dans le coup.', example: 'Tout le monde passe, tu relances à 2,5 blindes au cutoff : c’est ton open.' },
  { id: 'steal', term: 'Steal (vol de blindes)', category: 'preflop', level: 1, definition: 'Ouvrir depuis le cutoff, le bouton ou la petite blinde avec une range large, surtout pour gagner les blindes sans combat.' },
  { id: 'isoraise', term: 'Iso-raise', aka: 'Isolation', category: 'preflop', level: 2, definition: 'Relancer après un ou plusieurs limpers pour les isoler et jouer le coup en position contre un joueur faible.' },
  { id: '3bet', term: '3-bet', category: 'preflop', level: 1, definition: 'La relance d’une relance. Préflop, la grosse blinde compte comme la 1re mise, l’open comme la 2e, la sur-relance est donc le 3-bet.', example: 'CO ouvre à 2,5 bb, tu relances à 8 bb au bouton : tu 3-bets.' },
  { id: '4bet', term: '4-bet', category: 'preflop', level: 2, definition: 'La relance d’un 3-bet. Souvent value (AA, KK, AK) ou bluff avec bloqueur (A5s).' },
  { id: '5bet', term: '5-bet', category: 'preflop', level: 2, definition: 'La relance d’un 4-bet ; à 100 blindes, c’est presque toujours tapis.' },
  { id: 'squeeze', term: 'Squeeze', category: 'preflop', level: 2, definition: '3-bet fait après un open ET au moins un call. L’ouvreur est « coincé » entre toi et le joueur qui a payé, d’où une forte fold equity.', example: 'HJ ouvre, CO paie, tu relances gros au bouton : squeeze.' },
  { id: 'coldcall', term: 'Cold call', category: 'preflop', level: 2, definition: 'Payer une relance alors que tu n’avais encore rien mis dans le pot sur ce tour.' },
  { id: 'blinddefense', term: 'Défense de blinde', category: 'preflop', level: 1, definition: 'Payer (ou relancer) depuis une blinde face à une ouverture. La grosse blinde a déjà une blinde investie : elle défend large.' },
  { id: 'callraise', term: 'Payer une relance (call du 3-bet, du 4-bet)', category: 'preflop', level: 2, definition: 'Suivre une sur-relance plutôt que de la relancer ou de jeter. Hors de position, il faut une main qui joue bien postflop.' },
  { id: 'shove', term: 'Tapis (shove, all-in, jam)', category: 'preflop', level: 1, definition: 'Miser tous ses jetons. En tournoi, avec moins de 10-15 blindes, on joue souvent « tapis ou fold » (push/fold).' },
  { id: 'straddle', term: 'Straddle', category: 'table', level: 3, definition: 'Mise à l’aveugle volontaire (souvent 2 grosses blindes) avant de voir ses cartes, en cash game live. Elle double les enjeux du coup.' },

  // ---------------- Postflop ----------------
  { id: 'cbet', term: 'C-bet (mise de continuation)', category: 'postflop', level: 1, definition: 'Le relanceur préflop mise au flop, qu’il ait touché ou non : il « continue » l’histoire racontée préflop.' },
  { id: 'barrel2', term: 'Double barrel', aka: '2e barrel', category: 'postflop', level: 2, definition: 'Miser au turn après avoir déjà misé au flop. Le 3e barrel est la mise suivante à la river.' },
  { id: 'barrel3', term: 'Triple barrel', aka: '3e barrel', category: 'postflop', level: 2, definition: 'Miser sur les trois rues (flop, turn, river). Très polarisé : grosse main ou bluff.' },
  { id: 'delayedcbet', term: 'Delayed c-bet', category: 'postflop', level: 3, definition: 'Le relanceur préflop checke le flop puis mise le turn.' },
  { id: 'donk', term: 'Donk bet', category: 'postflop', level: 2, definition: 'Miser « dans » le dernier relanceur, hors de position, au lieu de checker vers lui. Longtemps vu comme une erreur de débutant, utilisé aujourd’hui par les solvers sur certains boards.' },
  { id: 'probe', term: 'Probe bet', category: 'postflop', level: 3, definition: 'Miser hors de position au turn (ou à la river) après que le relanceur a checké la rue précédente.' },
  { id: 'stab', term: 'Stab', category: 'postflop', level: 3, definition: 'Petite mise opportuniste pour prendre un pot que personne ne semble vouloir (tout le monde a checké).' },
  { id: 'bet', term: 'Mise (bet)', category: 'postflop', level: 1, definition: 'Être le premier à mettre des jetons sur un tour d’enchères.' },
  { id: 'raise', term: 'Relance (raise)', category: 'postflop', level: 1, definition: 'Augmenter une mise existante. La relance minimale est égale à la dernière mise ou relance.' },
  { id: 'minraise', term: 'Min-raise', category: 'postflop', level: 2, definition: 'Relancer du minimum permis (doubler la mise). Bon marché pour toi, mais donne de bonnes cotes à l’adversaire.' },
  { id: 'checkraise', term: 'Check-raise', category: 'postflop', level: 1, definition: 'Checker, puis relancer quand un adversaire mise derrière. Arme majeure du joueur hors de position (value ou semi-bluff).' },
  { id: 'checkcall', term: 'Check-call', category: 'postflop', level: 1, definition: 'Checker, puis payer la mise adverse.' },
  { id: 'checkfold', term: 'Check-fold', category: 'postflop', level: 1, definition: 'Checker, puis jeter face à une mise.' },
  { id: 'overbet', term: 'Overbet', category: 'postflop', level: 2, definition: 'Mise plus grosse que le pot. Popularisée par les joueurs modernes (Galfond, Loeliger) sur les boards où ta range a les nuts.' },
  { id: 'float', term: 'Float', category: 'postflop', level: 3, definition: 'Payer une mise en position avec une main faible, dans l’idée de prendre le pot plus tard quand l’adversaire montrera de la faiblesse.' },
  { id: 'snapcall', term: 'Snap call', category: 'postflop', level: 1, definition: 'Payer instantanément, sans réfléchir. Signe d’une main forte… ou d’un joueur qui veut le faire croire.' },
  { id: 'tank', term: 'Tank (tanker)', category: 'table', level: 2, definition: 'Réfléchir longtemps avant d’agir. Un « tank call » est un call après une longue réflexion.' },
  { id: 'herocall', term: 'Hero call', category: 'postflop', level: 2, definition: 'Payer à la river avec une main faible en pensant que l’adversaire bluffe.' },
  { id: 'slowplay', term: 'Slowplay', category: 'postflop', level: 2, definition: 'Jouer passivement (check, call) une très grosse main pour piéger l’adversaire.' },
  { id: 'valuebet', term: 'Value bet', category: 'postflop', level: 1, definition: 'Mise faite pour être payée par des mains moins bonnes.' },
  { id: 'thinvalue', term: 'Thin value', category: 'postflop', level: 3, definition: 'Value bet avec une main juste un peu meilleure que les mains qui paient (ex. deuxième paire à la river contre un joueur qui paie trop).' },
  { id: 'bluff', term: 'Bluff', category: 'postflop', level: 1, definition: 'Mise avec une main qui ne peut presque pas gagner à l’abattage, pour faire jeter une meilleure main.' },
  { id: 'semibluff', term: 'Semi-bluff', category: 'postflop', level: 1, definition: 'Bluff avec un tirage : tu gagnes si l’adversaire jette, et tu peux encore gagner en touchant ton tirage.' },
  { id: 'bluffcatcher', term: 'Bluff catcher', category: 'postflop', level: 3, definition: 'Main qui ne bat que des bluffs. On décide de la payer avec la fréquence minimale de défense et le profil adverse.' },

  // ---------------- Mains et board ----------------
  { id: 'nuts', term: 'Nuts', category: 'mains', level: 1, definition: 'La meilleure main possible sur un board donné.' },
  { id: 'kicker', term: 'Kicker', category: 'mains', level: 1, definition: 'La carte d’accompagnement qui départage deux mains de même valeur (AK bat AQ sur un board A-7-2).' },
  { id: 'toppair', term: 'Top pair', category: 'mains', level: 1, definition: 'Paire formée avec la plus haute carte du board.' },
  { id: 'overpair', term: 'Overpair', category: 'mains', level: 1, definition: 'Paire en main plus haute que toutes les cartes du board (QQ sur J-7-3).' },
  { id: 'set', term: 'Set', category: 'mains', level: 1, definition: 'Brelan formé avec une paire en main et une carte du board. Très bien caché.' },
  { id: 'trips', term: 'Trips', category: 'mains', level: 2, definition: 'Brelan formé avec une carte en main et une paire au board. Moins caché qu’un set, et le kicker compte.' },
  { id: 'draw', term: 'Tirage (draw)', category: 'mains', level: 1, definition: 'Main incomplète qui a besoin d’une carte pour devenir forte (couleur ou quinte).' },
  { id: 'oesd', term: 'Tirage bilatéral (OESD)', category: 'mains', level: 1, definition: 'Quatre cartes qui se suivent, complétables par les deux bouts : 8 outs.' },
  { id: 'gutshot', term: 'Gutshot (ventrale)', category: 'mains', level: 1, definition: 'Tirage quinte à une seule carte manquante au milieu : 4 outs.' },
  { id: 'combodraw', term: 'Combo draw', category: 'mains', level: 2, definition: 'Tirage couleur + tirage quinte en même temps, jusqu’à 15 outs : souvent favori à deux cartes.' },
  { id: 'backdoor', term: 'Backdoor', category: 'mains', level: 2, definition: 'Tirage qui a besoin du turn ET de la river (ex. deux cartes de la couleur au flop pour une couleur).' },
  { id: 'boardtexture', term: 'Board sec / connecté', category: 'mains', level: 2, definition: 'Sec : peu de tirages possibles (K-7-2 de couleurs différentes). Connecté (wet) : beaucoup de tirages (J-T-9 avec deux cœurs).' },
  { id: 'rainbow', term: 'Rainbow / monotone', category: 'mains', level: 2, definition: 'Rainbow : trois couleurs différentes au flop. Monotone : trois cartes de la même couleur.' },
  { id: 'cooler', term: 'Cooler', category: 'mains', level: 2, definition: 'Situation où deux très grosses mains s’affrontent et où la perte est inévitable (set contre set supérieur).' },
  { id: 'badbeat', term: 'Bad beat', category: 'mains', level: 1, definition: 'Perdre un coup en étant très largement favori quand l’argent est rentré.' },

  // ---------------- Maths ----------------
  { id: 'outs', term: 'Outs', category: 'maths', level: 1, definition: 'Les cartes encore cachées qui améliorent ta main pour la faire gagner.' },
  { id: 'rule24', term: 'Règle du 2 et du 4', category: 'maths', level: 1, definition: 'Raccourci de calcul mental pour passer des outs à un pourcentage : × 2 pour une carte à venir, × 4 pour deux cartes.' },
  { id: 'potodds', term: 'Pot odds (cote du pot)', category: 'maths', level: 1, definition: 'Rapport entre ce que tu dois payer et ce que tu peux gagner. Donne l’équité minimale pour payer.' },
  { id: 'impliedodds', term: 'Cotes implicites', category: 'maths', level: 2, definition: 'Ce que tu espères gagner en plus aux rues suivantes si tu touches. Elles justifient de payer un tirage un peu trop cher.' },
  { id: 'reverseimplied', term: 'Cotes implicites inverses', category: 'maths', level: 3, definition: 'Ce que tu risques de perdre en plus quand tu touches une main qui reste battue (petite couleur contre couleur supérieure).' },
  { id: 'equity', term: 'Équité', category: 'maths', level: 1, definition: 'Ta part du pot si toutes les cartes étaient distribuées maintenant, en moyenne.' },
  { id: 'foldequity', term: 'Fold equity', category: 'maths', level: 2, definition: 'Ce que ta mise rapporte grâce aux fois où l’adversaire jette.' },
  { id: 'ev', term: 'EV (espérance)', category: 'maths', level: 1, definition: 'Le gain moyen d’une décision si on la répétait des milliers de fois.' },
  { id: 'range', term: 'Range', category: 'maths', level: 1, definition: 'L’ensemble des mains qu’un joueur peut avoir dans une situation donnée. On joue contre une range, pas contre une main.' },
  { id: 'polarized', term: 'Range polarisée / linéaire', category: 'maths', level: 3, definition: 'Polarisée : très fortes mains + bluffs, sans mains moyennes. Linéaire (merged) : les meilleures mains dans l’ordre, sans trou.' },
  { id: 'blocker', term: 'Bloqueur', category: 'maths', level: 2, definition: 'Carte que tu tiens et qui réduit les combinaisons possibles de l’adversaire (l’as de pique bloque la couleur max à pique).' },
  { id: 'mdf', term: 'MDF (fréquence minimale de défense)', category: 'maths', level: 3, definition: 'Part de ta range à continuer face à une mise pour que les bluffs adverses ne soient pas automatiquement rentables : pot ÷ (pot + mise).' },
  { id: 'spr', term: 'SPR', category: 'maths', level: 3, definition: 'Stack-to-pot ratio : tapis effectif ÷ pot au flop. Un SPR faible pousse à s’engager avec top pair.' },
  { id: 'gto', term: 'GTO', category: 'maths', level: 2, definition: 'Game Theory Optimal : stratégie d’équilibre, inexploitable, calculée par les solvers.' },
  { id: 'exploit', term: 'Jeu exploitant', category: 'maths', level: 2, definition: 'S’écarter de l’équilibre pour profiter des erreurs d’un adversaire précis (bluffer plus un joueur qui jette trop).' },
  { id: 'position', term: 'Position (IP / OOP)', category: 'table', level: 1, definition: 'En position (IP) : tu parles après l’adversaire, donc avec plus d’informations. Hors de position (OOP) : tu parles avant.' },

  // ---------------- Profils ----------------
  { id: 'tag', term: 'TAG', category: 'profils', level: 1, definition: 'Tight-aggressive (serré-agressif) : peu de mains, mais jouées en relançant. Le style de base des gagnants.' },
  { id: 'lag', term: 'LAG', category: 'profils', level: 2, definition: 'Loose-aggressive (large-agressif) : beaucoup de mains jouées agressivement. Puissant mais difficile à maîtriser (style Ivey, Dwan).' },
  { id: 'nit', term: 'Nit (roc)', category: 'profils', level: 1, definition: 'Joueur ultra-serré qui ne joue que des mains premium. On lui vole les blindes, on le respecte quand il relance.' },
  { id: 'station', term: 'Calling station', category: 'profils', level: 1, definition: 'Joueur qui paie trop souvent. On ne le bluffe pas, on le value bet en grand.' },
  { id: 'maniac', term: 'Maniaque', category: 'profils', level: 1, definition: 'Joueur qui mise et relance presque tout. On le laisse bluffer et on paie plus large.' },
  { id: 'fish', term: 'Fish', category: 'profils', level: 1, definition: 'Joueur faible et perdant, source principale de gains à une table.' },
  { id: 'reg', term: 'Reg', category: 'profils', level: 2, definition: 'Joueur régulier et compétent, souvent professionnel ou semi-pro.' },
  { id: 'vpip', term: 'VPIP', category: 'profils', level: 2, definition: 'Voluntarily Put money In Pot : % de mains où le joueur met de l’argent volontairement préflop. ~20-25 % pour un bon joueur en 6-max.' },
  { id: 'pfr', term: 'PFR', category: 'profils', level: 2, definition: 'Preflop Raise : % de mains relancées préflop. Un écart VPIP − PFR important révèle un joueur passif.' },
  { id: 'tilt', term: 'Tilt', category: 'profils', level: 1, definition: 'État émotionnel qui dégrade les décisions (après un bad beat, une série de pertes…). Voir Jared Tendler.' },

  // ---------------- Tournoi ----------------
  { id: 'ante', term: 'Ante', category: 'tournoi', level: 1, definition: 'Petite mise forcée de chaque joueur (ou payée par la grosse blinde : « big blind ante ») qui grossit le pot et pousse à jouer plus de mains.' },
  { id: 'bubble', term: 'Bulle', category: 'tournoi', level: 1, definition: 'Moment juste avant les places payées : sortir à ce moment ne rapporte rien, ce qui crée beaucoup de pression.' },
  { id: 'icm', term: 'ICM', category: 'tournoi', level: 2, definition: 'Independent Chip Model : convertit les tapis en valeur monétaire. Les jetons perdus valent plus que les jetons gagnés : on joue plus serré près des paliers.' },
  { id: 'mratio', term: 'Ratio M', category: 'tournoi', level: 2, definition: 'Tapis divisé par le coût d’un tour (blindes + antes), selon Dan Harrington : vert, jaune, orange, rouge.' },
  { id: 'effectivestack', term: 'Tapis effectif', category: 'tournoi', level: 1, definition: 'Le plus petit des tapis en jeu : c’est le maximum qui peut réellement être gagné ou perdu dans le coup.' },
  { id: 'shortstack', term: 'Short stack / deep stack', category: 'tournoi', level: 1, definition: 'Short : peu de blindes (moins de 20). Deep : beaucoup (plus de 100), le jeu postflop compte davantage.' },
  { id: 'pushfold', term: 'Push/fold', category: 'tournoi', level: 2, definition: 'Avec un tapis court, ne jouer que tapis ou fold, selon des tableaux calculés (Nash).' },
  { id: 'finaltable', term: 'Table finale', category: 'tournoi', level: 1, definition: 'La dernière table d’un tournoi, où les écarts de gains entre places sont les plus grands.' },
  { id: 'chop', term: 'Chop / deal', category: 'tournoi', level: 2, definition: 'Partage du pot (égalité) ou accord entre finalistes pour se répartir les gains restants.' },

  // ---------------- Table ----------------
  { id: 'button', term: 'Bouton (BTN)', category: 'table', level: 1, definition: 'Le donneur théorique : il parle en dernier après le flop, c’est la meilleure position.' },
  { id: 'positions', term: 'UTG, HJ, CO, SB, BB', category: 'table', level: 1, definition: 'Positions en 6-max : Under the gun (premier de parole), Hijack, Cutoff, petite blinde, grosse blinde.' },
  { id: 'heads', term: 'Heads-up', category: 'table', level: 1, definition: 'Coup ou partie à deux joueurs.' },
  { id: 'muck', term: 'Muck', category: 'table', level: 1, definition: 'Jeter ses cartes face cachée, notamment à l’abattage sans les montrer.' },
  { id: 'showdown', term: 'Abattage (showdown)', category: 'table', level: 1, definition: 'Moment où les joueurs restants montrent leurs cartes après la dernière mise.' },
  { id: 'street', term: 'Street (rue)', category: 'table', level: 1, definition: 'Chaque tour d’enchères : préflop, flop, turn, river.' },
  { id: 'bankroll', term: 'Bankroll', category: 'table', level: 1, definition: 'L’argent réservé au poker. Règle courante : 30 à 50 caves en cash game, 100 buy-ins ou plus en tournoi.' },
  { id: 'runittwice', term: 'Run it twice', category: 'table', level: 3, definition: 'Après un tapis, distribuer le reste du board deux fois et partager le pot selon les résultats, pour réduire la variance.' },
];

/**
 * Calculs des mots chiffrés. Les nombres des exemples sont recalculés par glossary.test.ts.
 */
const CALCS: Record<string, TermCalc> = {
  outs: {
    formula: 'Compte les cartes inconnues qui te font passer devant. Repères : tirage couleur 13 − 4 = 9, tirage bilatéral 2 × 4 = 8, gutshot 4, deux overcards 2 × 3 = 6.',
    example: '5♥4♥ sur K♥9♥2♣ contre K♣Q♦ : 13 cœurs − 4 déjà visibles (5♥, 4♥, K♥, 9♥) = 9 outs. Avec A♥5♥, les 3 as restants comptent aussi (paire d’as > paire de rois) : 12 outs.',
  },
  rule24: {
    formula: '% de toucher ≈ outs × 2 avec une carte à venir, outs × 4 avec deux cartes (flop → river). Au-delà de 8 outs sur deux cartes : outs × 4 − (outs − 8).',
    example: '9 outs au flop : 9 × 4 = 36 % (exact : 35.0 %). Au turn : 9 × 2 = 18 % (exact : 9 / 46 = 19.6 %).',
  },
  oesd: {
    formula: '2 rangs complètent la quinte × 4 cartes chacun = 8 outs.',
    example: '9♠8♦ sur 7♣6♥2♠ : un 10 ou un 5 donne la quinte, 4 + 4 = 8 outs. Règle du 4 : 32 % d’ici la river (exact : 31.5 %).',
  },
  gutshot: {
    formula: '1 seul rang complète la quinte × 4 cartes = 4 outs.',
    example: '9♠8♦ sur J♣7♥2♠ : seul un 10 complète, 4 outs. Règle du 4 : 16 % d’ici la river (exact : 16.5 %).',
  },
  combodraw: {
    formula: 'Outs de couleur + outs de quinte − les cartes comptées deux fois (celles de la couleur qui complètent aussi la quinte).',
    example: 'J♥T♥ sur 9♥8♥2♣ : 9 cœurs + 8 dames ou 7 − Q♥ et 7♥ déjà comptés = 15 outs. Règle du 4 corrigée : 15 × 4 − 7 = 53 % (exact : 54.1 %) : favori contre une paire.',
  },
  backdoor: {
    formula: 'Il faut deux cartes précises de suite : (outs au turn / 47) × (outs à la river / 46).',
    example: 'Trois cœurs après le flop (deux en main, un au board) : 10/47 × 9/46 = 4.2 % de finir couleur, soit environ 1 out.',
  },
  potodds: {
    formula: 'Équité requise = ce que tu paies / pot final (pot + mise adverse + ton call). Cote = (pot final − ce que tu paies) / ce que tu paies, « contre 1 ».',
    example: 'Pot de 100, il mise 50 : tu paies 50 pour un pot final de 200 → 50 / 200 = 25 %. Cote : 150 / 50 = 3 contre 1, il faut gagner au moins 1 fois sur 4.',
  },
  impliedodds: {
    formula: 'Gain futur nécessaire = ce que tu paies / ton équité − pot final.',
    example: 'Pot 100, mise 50 au turn, tirage couleur : 9 / 46 = 19.6 % < 25 % requis. Il faudrait gagner en plus 50 / 0.196 − 200 ≈ 56 à la river quand tu touches.',
  },
  equity: {
    formula: 'Équité = (donnes gagnées + égalités partagées) / donnes possibles. On la compte exactement quand il reste peu de cartes, sinon on la simule.',
    example:
      'Au turn, 5♥4♥ sur K♥9♥2♣7♠ contre K♣Q♦. On voit 8 cartes (tes 2, ses 2, les 4 du board) : il en reste 52 − 8 = 44, ce sont les 44 rivers possibles. ' +
      'Il mène avec sa paire de rois ; seule une couleur te fait passer devant : 13 cœurs − 4 déjà visibles (5♥, 4♥, K♥, 9♥) = 9 rivers gagnantes. ' +
      'Les 35 autres le laissent devant (un 5 ou un 4 ne te donne qu’une petite paire). Équité : 9 / 44 = 20.5 %. ' +
      'Préflop, AK contre QQ : environ 43 %, obtenu par simulation car il reste cinq cartes à venir.',
  },
  foldequity: {
    formula: 'EV d’une mise = % de fold × pot + % de call × (EV quand il paie). Un bluff pur est rentable s’il jette plus de mise / (pot + mise).',
    example: 'Bluff de 50 dans un pot de 100 : il faut qu’il jette plus de 50 / 150 = 33 % du temps. S’il jette 40 % : 0.4 × 100 − 0.6 × 50 = +10.',
  },
  ev: {
    formula: 'EV du call = ton équité × pot final − ce que tu paies.',
    example: 'Pot 100, il mise 50, tu as 30 % d’équité : 0.30 × 200 − 50 = +10. En moyenne, ce call rapporte 10.',
  },
  range: {
    formula: 'Part des mains = combinaisons de la range / 1326. Une paire = 6 combos, une main assortie = 4, dépareillée = 12.',
    example: 'Range « 22+, AKs, AKo » : 13 paires × 6 + 4 + 12 = 94 combos → 94 / 1326 = 7.1 % des mains.',
  },
  blocker: {
    formula: 'Combos d’une paire = k × (k − 1) / 2, avec k cartes du rang encore inconnues. Main non paire : cartes restantes du 1er rang × celles du 2e.',
    example: 'Sans as visible, AA = 4 × 3 / 2 = 6 combos. Si tu tiens un as : 3 × 2 / 2 = 3. AK passe de 16 à 3 × 4 = 12 combos.',
  },
  mdf: {
    formula: 'MDF = pot / (pot + mise).',
    example: 'Mise de 50 dans un pot de 100 : 100 / 150 = 67 %. Il faut continuer avec au moins deux tiers de ta range, sinon ses bluffs gagnent à coup sûr.',
  },
  spr: {
    formula: 'SPR = tapis effectif / pot au flop.',
    example: 'Tapis de 950 et 1200, pot de 100 au flop : 950 / 100 = 9.5. Sous 3, une top paire suffit souvent pour aller à tapis ; au-delà de 10, il faut une main bien plus forte.',
  },
  vpip: {
    formula: 'VPIP = mains où il a payé ou relancé préflop / mains distribuées × 100. Les blindes forcées et un check en grosse blinde ne comptent pas.',
    example: 'Sur 200 mains, il a payé ou relancé 46 fois : 46 / 200 = 23 %.',
  },
  pfr: {
    formula: 'PFR = mains relancées préflop / mains distribuées × 100. Toujours inférieur ou égal au VPIP.',
    example: 'Sur ces 200 mains, il a relancé 38 fois : 38 / 200 = 19 %. Écart VPIP − PFR de 4 points : joueur agressif. Un écart de 20 points (35 / 15) signe un joueur passif.',
  },
  mratio: {
    formula: 'M = tapis / (petite blinde + grosse blinde + total des antes).',
    example: 'Tapis 6000, blindes 100/200, ante 25 à 9 joueurs : 6000 / (100 + 200 + 225) = 11.4 → zone jaune.',
  },
  effectivestack: {
    formula: 'Tapis effectif = le plus petit des deux tapis.',
    example: 'Tu as 1500, il a 800 : le tapis effectif est 800. Contre lui, tu ne peux ni gagner ni perdre plus de 800.',
  },
  icm: {
    formula: 'Valeur ICM = Σ (probabilité de finir à chaque place × prix de cette place). Probabilité de finir 1er = part des jetons (modèle de Malmuth-Harville).',
    example: 'Deux joueurs, prix 70 € et 30 €, tapis 6000 et 4000 : le gros finit 1er 60 % du temps → 0.6 × 70 + 0.4 × 30 = 54 €. Avec 60 % des jetons, il n’a que 54 % des prix.',
  },
  bankroll: {
    formula: 'Bankroll conseillée = nombre de caves × cave maximale de la limite.',
    example: 'En NL10 (cave de 10 €), avec 40 caves : 40 × 10 = 400 €.',
  },
};

export const GLOSSARY: Term[] = TERMS.map((t) => (CALCS[t.id] ? { ...t, calc: CALCS[t.id] } : t));

export const TERM_BY_ID: Record<string, Term> = Object.fromEntries(GLOSSARY.map((t) => [t.id, t]));
