# Range-aware bots and coach: design

Goal: in free play, bots (and the live coach) estimate each opponent's **range** from the line they played, instead of assuming random hands. Same reasoning as the range-reading drills, applied to real hands.

## 1. Structured actions: `Table.moves`

`Table.moves` already logs every move of the current hand (seat, street, label, terms, amount). Add the normalized `type` (`fold`, `check`, `call`, `bet`, `raise`) to `Move`, and make `sbSeat` / `bbSeat` public, so the range model never parses labels.

## 2. Equity against weighted ranges: `src/engine/equity.ts`

- `WeightedRange = { combos: Card[][]; weights: number[] }`.
- `equityVsRanges(hero, board, ranges, iterations, rng)`: Monte Carlo. Each iteration draws one combo per opponent in proportion to its weight, rejects card conflicts, deals the rest of the board, and scores hero's share of the pot. Works preflop, on the flop and multiway.

## 3. Range model: `src/game/rangeModel.ts`

Soft weights (0..1) per combo, never a hard filter, so a range can't become empty and odd boards (paired, monotone) are handled.

**Preflop** (from the seat's preflop moves, weights multiply):

| Line | Range |
| --- | --- |
| Open (first raise) | `RFI_6MAX` for the seat's position (BTN, SB, then CO, HJ, UTG counting back from the button; earlier seats use UTG) |
| Iso-raise over limpers | top 20 % |
| 3-bet / squeeze | top 7 % |
| 4-bet or more | top 3 % |
| Limp | top 50 % (SB complete: top 60 %) |
| Call of an open | top 30 % (BB defense: top 45 %), premiums (top 3 %) at 0.3 |
| Call of a 3-bet | top 12 %, premiums at 0.5 |
| Call of a 4-bet+ | top 4 % |
| BB checks its option | every hand |

**Postflop**: each bet, raise, call or check multiplies a combo's weight by a likelihood that depends on the combo's category on the board of that street:

- Hand strength = share of all possible two-card hands it beats on that board (cached per board).
- Categories: `strong` (≥ 0.85), `medium` (≥ 0.6), `draw` (flush draw or two-way straight draw with a hole card, below strong), `weak`.

| Action | strong | medium | draw | weak |
| --- | --- | --- | --- | --- |
| bet | 1 | 0.4 | 0.65 | 0.15 |
| raise | 1 | 0.15 | 0.35 | 0.08 |
| call | 0.5 | 1 | 0.9 | 0.12 |
| check | 0.35 | 1 | 0.8 | 1 |

So a bet keeps mostly strong hands and draws plus some bluffs, a check-call is capped, and a river bet keeps value plus missed draws.

- `estimateRange(table, seat, { postflop })` builds the range over all 1326 combos; combos that touch the board get weight 0. The observer's own cards are removed by `equityVsRanges`.

## 4. Bots: `src/game/bots.ts`

- Level 1 (débutants): unchanged, equity against random hands.
- Level 2 (réguliers): equity against preflop ranges only.
- Level 3 (solides): preflop ranges plus postflop narrowing.
- Preflop decisions are unchanged. Postflop value thresholds for range equity: 0.6 heads-up, 0.45 multiway (random-hand thresholds stay 0.68 / 0.55).
- The setup screen labels levels 2 and 3 with what they read.

## 5. Coach: `src/game/coach.ts`

From the flop on, the displayed equity is against the estimated ranges (full model). `CoachAdvice` gets `basis: 'random' | 'ranges'`; the panel says which one, and the review question explanation says "contre sa range estimée".

## 6. Tests

- Preflop ranges per line: an UTG open excludes 72o and keeps AA; a 3-bet range is tighter than a call range; BB check keeps every hand.
- Postflop: after a flop bet, the weighted share of strong hands rises; after a check it falls.
- `equityVsRanges` with uniform weights matches `equityVsRange` (exact) on the turn within 3 points; zero weights, card removal and multiway are covered too.
- Spot test: a level-3 bot in the BB folds a middle pair to an UTG opener's triple barrel; a level-1 bot still calls most of the time.
- Coach: postflop advice uses ranges and says so; preflop stays on random hands.
- One-off seeded simulation (not in the suite, too slow), 6 bots, two levels alternating seats, bb/100 per bot of the first level:

| Matchup | Before (main) | After, seed 42, 20k hands | After, seed 7, 10k hands |
| --- | --- | --- | --- |
| 3 vs 1 | +37.8 | +55.4 | +65.0 |
| 2 vs 1 | −11.3 | +34.1 | +42.6 |
| 3 vs 2 | −60.5 | +39.9 | +45.0 |

A level-3 postflop decision takes about 1.3 ms.
