# POCKs_LRN

Application personnelle d'entraînement au **No-Limit Hold'em** (tournoi et cash game), centrée sur les **réflexes et la mémoire** : calcul mental (outs, règle du 2 et du 4, pot odds, équité, EV, combinatoire), ranges de départ, lecture du board, ratio M, et parties contre des adversaires virtuels avec coach.

C'est une **PWA** : elle s'installe sur téléphone et PC depuis le navigateur et fonctionne hors ligne. Aucune donnée ne quitte l'appareil (stats et révisions dans le stockage local du navigateur).

## Ce qui est en place

| Partie | Contenu |
| --- | --- |
| Moteur (`src/engine`) | Cartes, évaluateur 5-7 cartes, équité exacte (postflop) et Monte Carlo (préflop), outs, cotes, ratio M, 169 classes de mains, lecteur de ranges, formule de Chen, lecture de range adverse (catégories de mains, rétrécissement selon l’action, équité contre une range) |
| Exercices (`src/training`) | 14 exercices chronométrés à 3 niveaux (dont 3 de lecture de range : range préflop, rétrécir la range, décider contre une range), session mixte, répétition espacée (Leitner), statistiques par jour, exercice et niveau |
| Contenu (`src/content`) | Fiches avec sources (Sklansky, Harrington, Negreanu, Galfond, Janda, solvers…), groupes de Sklansky, ranges d'ouverture 6-max, situations préflop pour la lecture de range (ouverture, défense de BB, 3-bet, flat), références par époque |
| Jeu (`src/game`) | Moteur de table complet (blindes, antes, relance minimale, tapis, pots annexes), bots en 4 styles (serré-agressif, large-passif, maniaque, équilibré) et 3 niveaux (dès le niveau 2, ils estiment la range de chaque adversaire d'après sa ligne), coach en direct (équité contre les ranges estimées après le flop), erreurs envoyées en révision |
| Vocabulaire (`src/content/glossary.ts`) | Lexique de ~95 termes (préflop, postflop, mains, maths, profils, tournoi) avec exemples, écran Lexique et exercice de vocabulaire ; en partie, chaque coup est nommé (open, steal, 3-bet, squeeze, c-bet, barrels, donk, check-raise, snap call, tank…) et expliqué |
| Interface (`src/ui`) | React, mobile d'abord, jeu à 4 couleurs, raccourcis clavier (1-5, Entrée) |

## Commandes

```bash
npm install
npm run dev       # serveur de développement
npm test          # tests (moteur, exercices, table de jeu)
npm run build     # build de production dans dist/
npm run icons     # régénère les icônes PWA (Playwright requis)
```

## Déploiement gratuit (GitHub Pages)

Le workflow `.github/workflows/deploy.yml` teste, construit et publie l'appli à chaque push sur `main`.
À faire une seule fois : **Settings → Pages → Source : GitHub Actions**. L'appli est ensuite à l'adresse `https://<utilisateur>.github.io/pocks_lrn/`.

## Ajouter un exercice

1. Créer un objet `Drill` (voir `src/training/types.ts`) dans `src/training/drills/`.
2. L'ajouter à la liste `DRILLS` de `src/training/drills/index.ts`.
3. Ajouter sa fiche dans `src/content/lessons.ts`.

Le test `drills.test.ts` vérifie automatiquement chaque exercice à chaque niveau.

## Prochaines étapes (programme)

- Module 4 : tableaux push/fold, ICM, mode tournoi façon WPT.
- Module 2 : grille de range interactive à remplir de mémoire, défense de blinde, 3-bet.
- Module 3 : mains simulées rue par rue avec corrigé GTO et exploitant.
- Module 5 et 6 : mode cash game (bb/100, VPIP, PFR), simulateur de variance, journal de session.
