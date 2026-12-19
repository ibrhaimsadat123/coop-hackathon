# Kill report for the 15 Dec decision

Draft, 14 Dec 2026 (kill item 3 added from Abdullah's result). Issue #16. The kill list is the one agreed on #3 on 13 Dec.

All simulation numbers come from `sim/src/simulate.ts`, rerun on the decoder with #68 (the lock window stops at the sentence end, PR #72) and #66 (`align` counts one place once) on top of the earlier decoder changes. Settings: two-page demo document, fair biased channel (word, content or comma pushed with equal chance), seed 10, naming line 1 in 100,000. The simulation marks the same slots the app stores: `findSlots` on the whole document (56 slots, all in usable families), with copies from the decoder's `codeword()` and scores from its `score()`. `align` can read all 56 on a clean copy, so a full leak carries the 56 marks the app's meter counts. Earlier drafts of this report, run at d375807 (PR #31), had 55 slots and 54 marks.

## Summary

| # | Kill item | Result |
|---|---|---|
| 1 | Naming: 19 or more of 20 full-document leaks named correctly | **PASS at the measured flip rate.** This rests on the 1.2% upper bound from the channel test. |
| 2 | Innocents: 0 named in 100,000 traces with the leaker among the candidates | **PASS.** 0 of 100,000. |
| 3 | Forge: the decoder runs on a real Confluence site | **PASS** (Abdullah, 14 Dec, development site). One viewer checked so far. See section 3. |

**Not covered:** a leaker who deliberately rewords the text. If rewording changes marks as often as 5% of the time, the chance of naming 19 of 20 falls to about 54%, which would fail.

## 1. Naming

Each run leaks the whole demo document through the biased channel and traces it against every issued copy. The chance of 19 or more of 20 is worked out from the rate per run.

| Share of marks changed in transit | Leaker named per run (100,000 runs) | Chance of 19 or more of 20 | Innocents named |
|---|---|---|---|
| 0% (what the channel test measured) | 100% | 100% | 0 |
| **1.2% (highest rate the channel test allows, 95%)** | **99.82% (99,820 of 100,000)** | **about 99.94%** | **0** |
| 5% (earlier guess; stands in for deliberate rewording) | 92.2% (92,201 of 100,000) | **about 54%** (10,000 runs, 92.4% per run); 53% from the 100,000-run rate | 0 |

**Why these rates are a little lower than the earlier draft.** #66 made one more mark readable ("Currently,"), which brings 56 marks. At 1.2% the change is noise: over 4 seeds (10–13) of 100,000 runs, the mean is 99.82% both before and after. At 5% the drop is small but real, about 0.5 points on every seed (92.7% → 92.2% on the same copies). The 5% channel sometimes flips the new mark itself, and that one extra mismatch pushes a run that was just inside the 1 in 100,000 naming line just outside it. Those runs become a shortlist, not a wrong name: innocents named stay at 0.

**The pass rests on the 1.2% bound, not on 0%.** The channel test saw no changes at all (see below). With only 248 sentence copies, though, a true rate up to about 1.2% can't be ruled out, so we test at 1.2%.

**Deliberate rewording is not covered.** The channel test measures copy-paste and phone photos only. A leaker who rewrites sentences on purpose changes more marks. At 5%, the leaker is named in about 92% of runs and 19 of 20 succeed only about 54% of the time, a FAIL. Even then, no innocent is named; the trace returns a shortlist or no answer instead.

Why 5% hurts: when a leak pushes the content family, both content halves are set aside, leaving the word and comma marks (32 slots, all 32 readable). At 5%, those are too few about 18% of the time (2,733 of 3,329 content pushes named in the 10,000-run check).

## 2. Innocents

| Run | Innocents named | Bound |
|---|---|---|
| Leaker among the candidates, 1.2%, 100,000 runs | **0** | Under 3 in 100,000 (rule of three, 95%) |
| Leaker among the candidates, 5%, 100,000 runs | 0 | Under 3 in 100,000 |

**Identical or nearly identical copies.** Two copies can come out identical or nearly identical. Trace then returns both as a shortlist, never one wrong name. The chance that any 2 of 10 viewers' copies are within 2 marks of each other: about 1 in 16 billion on the demo document (over the 56 marks trace can read, which are all 56 slots, so `nearCopies()` counts the same ones), and about 1 in 7,200 on the shortest text the meter accepts (exactly identical: about 1 in 580,000). When at least one family is usable, a copy is never identical to the original: codeword() draws again in that case (#37). When no family is usable, codeword() refuses to make a copy (#38), and the meter already refuses such a text.

Not a kill item, reported alongside as agreed. With the leaker left out of the candidates, no innocent was named in 100,000 traces at 1.2% or at 5% (earlier drafts saw 3 and 1). The naming line allows about 1 in 100,000 per trace, so a count of 0 to 3 is chance variation.

## 3. Forge

Abdullah checked this on 14 Dec on a development Confluence site. The decoder is copied unchanged from d375807 and built to JavaScript in `app/vendor/decoder/`. The block held the two-page demo document, which then gave 55 slots proposed and 54 usable marks. That was the same count `capacity()` gave and `sim/src/slot-count.ts` printed at the time. After #68 and #66 the same document gives 56 and 56; his site has not been re-checked with that decoder. Source: his comment on #16.

| Check | Result |
|---|---|
| Author protects a long text | Pass. The author sees the original and "You are the author. Others see their own copy." |
| Another account sees a different copy | Pass for one viewer. The copy differs in marks ("believe that" → "believe", "reviewed" → "examined", ", and" → " and", "Finally," → "Finally") and ends with "This copy is marked for you." A second viewer account is not checked yet. |
| Trace names the right account | Pass. The viewer's full copy pasted into Trace: "Named", 54 of 54 marks matched, odds of a wrong match less than 1 in 1,000,000,000. |
| Unrelated text names nobody | Pass. "Inconclusive: no marks could be read from the pasted text." |
| Too-short text is refused | Pass. One sentence is refused with the reason, and nothing is stored. |

Limit: with only one viewer logged, trace has no other candidate to compare with. A second viewer is to be added.

## Channel test (feeds item 1)

Ibrahim sent the pair sheet (`sim/out/pair-sheet.txt`, 62 sentences, every rule in both forms) through four channels on 13–14 Dec. The returned text is in `sim/fixtures/pairs/`.

| Channel | Sentences back word-for-word | Notes |
|---|---|---|
| Gmail | 62 of 62 | Exact. |
| Google Docs | 62 of 62 | Exact. |
| Slack | 62 of 62 | Every line ended in "..". No swapped word or comma was touched. |
| Phone photo with text recognition | 62 of 62 | Numbering scrambled (".37", "•44", numbers on their own lines) and extra line breaks. Every sentence was checked by hand. |

Total: 0 of 248 changed. `pair-compare` reports false fails for Slack and the phone because it reads the numbers. #34 tracks the fix. The hand check above does not depend on it.

**Swap list:** all 31 rules survived all four channels, so none were dropped. On the demo document, as the app's meter counts it: 67 sentences, 56 slots and 56 usable marks, which is 56/67 ≈ 0.84 marks per sentence (the bar is 0.7). Slots by family: word 14, content-a 12, content-b 12, comma 18. The meter reads "56 marks, tells apart 7,017,947 copies at 1 in 100,000, a leak needs about 40 sentences". Two changes moved the count from the 54 in earlier drafts. First, #68 stopped a fact from locking slots in the next sentence. The first "requests" was held only by the date line above its heading, so it is now a slot (55 slots and 54 marks became 56 slots and 55 marks). Second, #66 made "Currently," readable. It sits in "…supplier contracts, and shared systems. Currently, the target runs…", and its context starts at the ", and" slot next to it. `align` counted " and" inside ", and" as a second place, took the context for a repeat and refused the slot. It now counts one place once, so "Currently," gives a mark (56 of 56). A context that really repeats is still refused. An earlier draft also said 56 marks; that came from `slot-count.ts` counting the body without the three header lines, which unlocked "requests" by accident, and from its own readability check. It now uses the decoder's functions only, and the 56 here is the real one.

## Reported as information, not kill items

| Item | Status |
|---|---|
| Leak routes (#12) | 7 of 7 routes gave no leak. Routes 3 to 5 are to be re-run after #13. |
| Real copy tests (#14) | Pending: needs real copies and #13. |
| The rewrite | Pending. |

## How to check

```
cd sim
npx tsx src/simulate.ts --fulldoc-runs 100000 --seed 10 --flip 0.012
npx tsx src/simulate.ts --fulldoc-runs 100000 --seed 10 --flip 0.05
npx tsx src/simulate.ts --fulldoc-runs 10000 --seed 10 --flip 0.05
npx tsx src/simulate.ts --fulldoc-runs 100000 --seed 10 --flip 0.012 --leaker-absent
npx tsx src/simulate.ts --fulldoc-runs 100000 --seed 10 --flip 0.05 --leaker-absent
npx tsx src/slot-count.ts
```

Look at `leakerNamed` and `innocentsNamed` in each output. The 100,000-run commands take about 40 seconds to a minute each; the 10,000-run one a few seconds. Run these on the code with #68 and #66 in; the figures above do not hold on older decoders (d375807 gave 55 slots and 54 marks). `slot-count` prints 56 usable marks, the same as `capacity()`. The numbers in this report are from a rerun of these commands on the #66 branch (stacked on #68).
