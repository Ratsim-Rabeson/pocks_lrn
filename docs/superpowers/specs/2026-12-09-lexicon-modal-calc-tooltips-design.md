# Lexique en modale et tooltips de calcul : design

Deux besoins :

1. Lire le lexique sans quitter l'écran en cours. Aujourd'hui, le lien « Lexique → » sous un coup change de route (`#/vocab/<id>`), ce qui démonte la table de jeu et fait perdre la partie.
2. Comprendre d'où sortent les chiffres des explications : au survol (ordinateur) ou au toucher (mobile) d'une valeur (équité, pourcentage, cote, EV…), un tooltip montre le calcul.

## 1. Lexique en modale

### Composants

- `src/ui/components/GlossaryBrowser.tsx` : recherche, filtre par catégorie, liste des mots, mot mis en avant (`focus`). Extrait de `VocabScreen`, sans changement de comportement. Prop `autoFocusSearch` pour la modale.
- `VocabScreen` garde son titre et son intro, et affiche `GlossaryBrowser`.
- `src/ui/glossary.tsx` :
  - `GlossaryProvider` (dans `App`, autour de tout l'écran) : état `{ open: boolean; focus?: string }`, rend la modale quand elle est ouverte.
  - `useGlossary()` : `{ isOpen, open(termId?), close() }`.
  - `GlossaryModal` : `role="dialog"`, `aria-modal`, titre « Lexique du poker », bouton ✕. Se ferme avec ✕, Échap ou un clic sur le fond. Le défilement de la page derrière est bloqué. Plein écran sur mobile, environ 720 px de large au centre sur ordinateur ; la liste défile à l'intérieur.
  - `open(id)` sur une modale déjà ouverte change le mot mis en avant. Avec un mot à mettre en avant, la recherche et le filtre repartent de zéro pour qu'il soit visible.

### Points d'entrée

- Le lien « Lexique » du menu devient un bouton qui ouvre la modale, sur tous les écrans.
- La page `#/vocab` reste accessible depuis la tuile de l'accueil et par `#/vocab/<id>`.
- En partie, « Lexique → » sous un coup appelle `open(term.id)`.
- En partie, les bots n'agissent pas tant que la modale est ouverte (l'effet qui les fait jouer dépend de `isOpen`) ; ils reprennent à la fermeture.
- En exercice, le chrono continue : ouvrir le lexique coûte du temps.

## 2. Tooltips de calcul

### Balisage

Les explications restent des chaînes (`Question.explanation`), pour que les questions gardées en révision restent sérialisables et que les anciennes s'affichent toujours (sans tooltip).

`src/training/explain.ts` :

- `calc(value, how)` renvoie `{{value|how}}`. `value` et `how` ne doivent contenir ni `|`, ni `{{`, ni `}}`.
- `parseCalcs(text)` renvoie des segments `{ text } | { value, how }`. Un balisage incomplet est laissé en texte.
- `stripCalcs(text)` remplace chaque balise par sa valeur (texte simple).

`src/training/calcTexts.ts` regroupe les textes de calcul partagés par les exercices et le coach : règle du 2/4, probabilité exacte de toucher, équité requise, cote, EV, équités (exacte, simulée, contre une range, du coach), % de range, part de range devant hero.

### Affichage

- `src/ui/components/Calc.tsx` : la valeur, soulignée en pointillés, focusable (`tabIndex=0`, `aria-describedby`). Le tooltip (`role="tooltip"`) s'ouvre au survol, au focus clavier ou au toucher ; il se ferme à la sortie du survol, à la perte du focus, avec Échap, ou au toucher suivant (sur la valeur ou ailleurs). Position `fixed` calculée depuis la valeur : au-dessus, ou en dessous si la place manque, et décalé pour rester dans l'écran. Un seul tooltip ouvert à la fois.
- `src/ui/components/RichText.tsx` : `parseCalcs` puis `Calc` pour chaque valeur.
- `DrillSession` affiche avec `RichText` l'explication après une réponse et la liste « À retravailler » du bilan.
- Les notes du coach en fin de main reprennent le texte de la question de révision ; elles sont affichées avec `stripCalcs` (texte simple, hors périmètre).

### Contenu

Chaque tooltip donne la formule avec les vrais chiffres, puis une phrase de sens quand elle aide.

| Exercice | Valeurs annotées |
| --- | --- |
| Outs | % de la règle du 2/4 (`9 × 4 = 36 %`), % exact (`1 − 38/47 × 37/46`) |
| Règle du 2 et du 4 | % exact (même formule) |
| Pot odds | % requis (`mise / pot final`), cote (`(pot final − mise) / mise`) |
| Call ou fold | équité (calcul exact sur tous les tirages restants), % requis, EV (`équité × pot final − mise`) |
| Équité préflop | équité (simulation de 20 000 boards) |
| Combinatoire | combos restants de chaque main (cartes restantes du rang, assorties ou non) |
| EV | EV (sens d'une EV positive ou négative) |
| Range d'ouverture | % de la range (`combos / 1326`) |
| Range préflop adverse | % des mains (`combos / 1326`), combos restants après bloqueurs |
| Rétrécir la range | combos restants (règle de tri par action), part qui te bat (`devant / restants`) |
| Décider contre une range | équité (exacte, chaque combo × chaque river), % requis |
| Ratio M | M (`tapis / coût d'un tour`) |
| Question créée par le coach | équité, % requis, % de la règle du 2/4 |

Coach en partie (JSX, composant `Calc` direct) :

- Équité : nombre de donnes simulées ; préflop contre N mains aléatoires ; postflop contre la range estimée de chaque adversaire, avec sa largeur (« Alex ≈ 18 % des mains », poids des combos encore possibles / nombre de ces combos).
- Requis : `à payer / (pot + à payer)`.
- Outs : liste des outs et règle du 2/4 pour la prochaine carte.
- Top X % : classement des 169 mains de départ (score de Chen, puis rareté).
- Sklansky : rappel des groupes.

`CoachAdvice` gagne `iterations`, `rangeWidths: { name: string; percent: number }[]` (vide préflop) et `how` (le texte du tooltip de chaque valeur affichée : `equity`, `required`, `outs`, `top`, `sklansky`).

## 3. Tests

- `explain.test.ts` : `calc` / `parseCalcs` / `stripCalcs` (aller-retour, texte sans balise, balise incomplète).
- `calcTexts.test.ts` : chiffres des formules sur des cas connus (9 outs au flop : 38/47 × 37/46, etc.).
- `rangePlay.test.ts` : le coach donne la largeur de la range adverse, ses textes de calcul, et la question de révision qu'il crée contient des valeurs annotées.
- `drills.test.ts` : pour chaque exercice et chaque niveau, l'explication ne garde aucun `{{`, `}}` ou `|` après `stripCalcs`, et les exercices chiffrés produisent au moins une valeur annotée.
- Vérification dans le navigateur : modale depuis le menu en partie et en exercice, bots en pause, « Lexique → » sur le bon mot, tooltips au survol et au toucher (viewport mobile).
