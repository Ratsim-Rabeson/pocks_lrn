# Calculs dans le lexique et chiffres de la main : design

Suite du lexique en modale et des tooltips de calcul.

## 1. Lexique : calcul et exemple chiffré

- `Term` gagne `calc?: { formula: string; example: string }` : la formule, puis un exemple avec de vrais chiffres.
- Mots concernés : outs, tirage bilatéral, gutshot, combo draw, backdoor, pot odds, cotes implicites, équité, fold equity, EV, range, bloqueur, MDF, SPR, VPIP, PFR, ratio M, tapis effectif, ICM, bankroll, et un nouveau mot « Règle du 2 et du 4 ».
- `GlossaryBrowser` affiche un encadré « Calcul » sous la définition, cherche aussi dans la formule, et propose un filtre « Avec calcul ».
- `glossary.test.ts` recalcule les chiffres des exemples avec le moteur (outs, probabilités, pot odds, équités, combos, M…) et vérifie que l'exemple les contient.

## 2. Modale commune

`src/ui/components/Modal.tsx` : fond, boîte de dialogue, titre, ✕, corps qui défile. Les modales s'empilent : Échap ne ferme que celle du dessus. Le défilement de la page est bloqué, le focus revient à l'élément qui a ouvert la modale. La modale du lexique l'utilise.

## 3. En partie : « Chiffres de la main »

- `src/game/handValues.ts` : `buildHandValues(table, seat, advice)` renvoie une photo de la décision (rue, cartes, board, pot, à payer) et des sections `{ id, title, value, lines, termId }` :
  - Ta main : rang préflop (top %, Sklansky) ou combinaison faite après le flop.
  - Équité : base du calcul ; après le flop, la ligne de chaque adversaire et la largeur de sa range estimée ; simulation et marge d'erreur.
  - Prix pour payer (si une mise est à payer) : équité requise, cote, « gagner 1 fois sur N ».
  - Outs (flop et turn) : liste, prochaine carte et jusqu'à la river, règle du 2/4 et valeur exacte.
  - EV du call (si une mise est à payer).
  - Tapis effectif et SPR.
  - Verdict : équité comparée au prix, ou repères quand personne n'a misé.
- `PlayTable` : bouton « Chiffres » à côté de « Historique ». Il montre la décision en cours ; après avoir joué, la dernière décision de la main, jusqu'à la main suivante. Grisé tant que hero n'a pas eu de décision dans la main. Disponible même sans coach.
- Chaque section a « Lexique → », qui ouvre le lexique par-dessus.
- Les bots attendent tant que la fenêtre est ouverte.
- `handValues.test.ts` : sections présentes selon la situation (mise à payer ou non, préflop ou flop), chiffres du prix, de l'EV et du SPR.
