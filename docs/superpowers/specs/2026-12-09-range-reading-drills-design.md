# Range-reading drills: design

Goal: train the reflex of putting the opponent on a **range** (not one hand), narrowing it with each action, and choosing the next move against that range.

Format: three new timed drills in **Module 3 (décisions et lecture)**, built on the existing `Drill` system, so they inherit the levels, the spaced-repetition queue, the stats and the lesson cards with no extra work. UI text stays in French, like the rest of the app.

## 1. Range engine: `src/engine/rangeRead.ts`

A simplified, teachable model, not a solver.

- **Hand tiers** on a board: `fort` (two pair or better), `toppaire` (top pair or overpair), `paire` (any weaker pair), `tirage` (flush draw or open-ended/double-gutshot straight draw that uses a hole card, no pair), `air`.
  - Boards in these drills are generated **unpaired**, with no 4-flush and no straight on the board alone, so each tier is unambiguous.
- **Villain actions** and what each one keeps:
  - `bet` (bet of 2/3 pot or more): flop/turn keeps `fort`, `toppaire`, `tirage`. On the river it keeps `fort`, `toppaire` and **missed draws** (hands that were `tirage` on the turn and are `air` on the river): those are the natural bluffs.
  - `checkcall`: `toppaire`, `paire`, `tirage` (river: `toppaire`, `paire`). The range is capped, so strong hands are rare.
  - `check`: `paire`, `tirage`, `air`. Capped.
- Functions:
  - `rangeCombos(classes, dead)`: concrete combos with card removal.
  - `tierOf(combo, board)`.
  - `narrow(combos, board, action)`. On a 5-card board it reads the turn as `board.slice(0, 4)` to find missed draws.
  - `tierBreakdown(combos, board)`.
  - `classWeights(combos)`: the share of each class that's still in the range, for the grid.
  - `shareAhead(hero, board, combos)`: the share of villain's combos that beat hero right now.
  - `equityVsRange(hero, board, combos)`: exact, turn or river only, so it stays fast.

## 2. Preflop scenarios: `src/content/rangeScenarios.ts`

6-max, 100 bb, simplified solver-style ranges, each with a one-line takeaway:

| id | Spot | Takeaway |
| --- | --- | --- |
| `rfi-UTG` / `rfi-CO` / `rfi-BTN` | Villain opens (reuses `RFI_6MAX`) | The later the position, the wider the range |
| `bbdefend-BTN` | Villain calls your BTN open from the BB | Very wide and capped: no TT+ or AQ+, which would 3-bet |
| `3bet-BTN-vs-CO` | Villain 3-bets your CO open from the BTN | Polar: premiums plus a few suited bluffs (A5s, A4s, 76s, 65s) |
| `flat-BTN-vs-UTG` | Villain flats your UTG open on the BTN | Capped: pairs and suited Broadways, almost no AA/KK/AK |

## 3. Drills

Each drill lives in `src/training/drills/ranges.ts` and is registered in `DRILLS`.

### `rangepreflop`: "Range préflop adverse"
- **Débutant**: "Laquelle de ces mains est dans sa range ?" Four hand classes, exactly one in the range. The distractors sit just outside the range.
- **Intermédiaire**: "Quelle part des mains joue-t-il ainsi ?" A percentage, with 4 numeric options.
- **Avancé** (card removal): "Tu tiens A♠K♦. Combien de combos de QQ+/AK lui reste-t-il ?" The explanation shows the count before and after your blockers.
- The range grid is **revealed after** you answer.

### `rangenarrow`: "Rétrécir la range"
- Setup: preflop scenario, then an unpaired flop, then villain's action.
- **Débutant**: "Après sa mise, quelle catégorie domine sa range ?" Answer with one of the 5 tiers. Only spots with a clear leader are used.
- **Intermédiaire**: your hand is shown. "Quelle part de sa range te bat ?" Answered in steps of 10 %.
- **Avancé**: a flop action and then a turn action, answered in steps of 5 %.
- The preflop grid is shown before you answer. The **narrowed grid is revealed after**, with the tier breakdown in the explanation.

### `rangedecision`: "Décider contre une range"
- Setup: scenario, villain's betting line (flop bet, turn bet, plus a river bet on the river), pot and bet size, and your hand.
- Answer: **Jeter** if equity is below what the pot odds require, **Payer** if equity is between that and 65 %, **Relancer** if equity is at least 65 % (a value raise). That rule is simplified and the lesson card says so.
- **Débutant**: river only, Jeter/Payer, with the narrowed range shown and a margin of 10 points or more from the threshold.
- **Intermédiaire**: river, all three options, only the preflop range shown (you narrow it yourself), margin of 5 points or more.
- **Avancé**: turn or river, margin of 3 points or more.
- Explanation example: "Sa range de mise : 84 combos (fort 30, top paire 36, tirages ratés 18). Ton équité 41 %, il te faut 33 % → Payer."

## 4. UI

- `QuestionVisual.ranges?: RangeVisual[]`, where `RangeVisual` is `{ label: string; weights: Record<string, number>; reveal: 'before' | 'after' }`. A question can carry several grids (e.g. the preflop range before answering and the narrowed range after). It stays JSON-serializable, so spaced repetition keeps working.
- New `src/ui/components/RangeGrid.tsx`: a compact 13×13 grid. A cell's opacity is the share of that class still in the range. It's drawn inside the felt in `DrillSession`.
- The Home screen already lists drills by module, so nothing to change there.

## 5. Content and tests

- Three lesson cards in `lessons.ts`: thinking in ranges, strong action = polarized range vs call = capped range, and missed draws = bluffs. Each card has GTO and exploit notes. Sources: Phil Galfond (thinking in ranges) and Matthew Janda, *Applications of No-Limit Hold'em*.
- `drills.test.ts` already checks every drill at every level.
- New `src/engine/rangeRead.test.ts` covers tiers on known hands, that a `bet` never keeps a `paire`, that a capped `checkcall` has no `fort`, that `equityVsRange` against a single combo matches `equityExact`, and blocker counts.
- Update the README table (11 → 14 exercises).

## Out of scope
Weighted or mixed frequencies, paired boards, multiway pots, a street-by-street hand walkthrough (possible later).
