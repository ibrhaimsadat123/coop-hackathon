# Decoder and Simulations Implementation Plan (issue #3)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the Leak Tracer decoder (the four-function shared contract) and the simulations that decide the 15 Dec kill, ending in a one-page kill report.

**Architecture:** `decoder/` is a pure TypeScript package with no Forge imports. Abdullah's `app/` calls it only from server code. A trace runs in three stages: `align` reads each slot's state from the paste, `score` computes the exact odds and the verdict, and `format` produces the ready-made strings. `sim/` runs the simulations at the bit level for speed (it skips the text and works on the slot states directly), plus a smaller end-to-end run through real text, and feeds in the flip rates measured from real copy tests.

**Tech Stack:** TypeScript 5, Node 22 (ESM), vitest, tsx for scripts, `node:crypto` (HMAC-SHA256). No other runtime dependencies.

**Spec:** `PLAN.md` (sections "READ FIRST", "Swaps", "Rules", "Shared contracts"), `docs/adr/0001-scoring-rule.md`, `GLOSSARY.md`. Read all three before starting.

## Global Constraints

- `decoder/` imports nothing from `@forge/*`, and nothing that needs a browser. It runs in Node server code only.
- Name a candidate only if Bonferroni odds (innocent tail × number of candidates) are `< 0.001` **and** the runner-up's odds are `>= 100 ×` the best's.
- Codewords are balanced within each family. Families with fewer than 4 slots are ignored: every copy renders the original form for them, and they are never scored.
- Collapse rule: a family whose found slots are 90% or more in one state is treated as missing.
- Locked, never inside a swap form: digits, money, dates, month and day names, capitalised words that are not at the start of a sentence (names), and the words `shall, will, may, must, not, only`.
- English only. `capacity` refuses other text and says why.
- Candidate ids: `acct:<accountId>` | `label:<normalised label>`. A label is normalised by trimming it, collapsing whitespace and lowercasing.
- One key per block version: 32 random bytes (`Uint8Array`), which the app keeps in the Forge secret store.
- All numbers shown to people come from `TraceResult.text` / `CapacityReport.text`. The constant disclaimer is `"Evidence, not proof."`
- Simulations: 100,000 trials each. Any innocent named = kill.
- Branch `ibrahim/3-decoder`. Commit messages start with `#3`. Touch only `decoder/`, `sim/`, `docs/`, and the contract section of `PLAN.md`.

## Review Focus

1. **Paste reformatted by Gmail or Google Docs** (curly quotes, non-breaking spaces, line breaks in the middle of a sentence, doubled spaces). Every slot state must still be read correctly. This is pinned in Task 5.
2. **Paste that starts or ends mid-sentence.** Slots at the cut edges must count as *missing*, never as a mismatch. This is pinned in Task 5.
3. **A rewrite, or text from a different document.** The verdict must be `inconclusive`, and nobody is ever named. This is pinned in Task 8.
4. **A swap at the start of a sentence** ("In order to" becoming "To"). The render keeps the capital letter, and align reads it back correctly. This is pinned in Task 4 and Task 5.
5. **The same phrase twice in the memo**, so the context around a slot is ambiguous. The slot must count as missing, not be guessed. Empty paste and zero candidates must give `inconclusive` without crashing. This is pinned in Task 5 and Task 8.

---

## File Structure

```
decoder/
  package.json, tsconfig.json, vitest.config.ts
  src/types.ts        Slot, SwapRule, Codeword, CandidateId, TraceResult, CapacityReport
  src/locked.ts       isLocked(text): locked-word detection
  src/rules.ts        RULES: candidate swap rules (pruned after the channel test)
  src/slots.ts        findSlots(text, rules) -> Slot[]
  src/codeword.ts     codeword(), candidateIdForLabel()
  src/render.ts       render()
  src/normalize.ts    normalize(): text clean-up shared by align
  src/align.ts        align(): reads slot states from a paste
  src/odds.ts         exact per-family match distribution, combining families, tail
  src/score.ts        collapse rule, ranking, verdict
  src/format.ts       formatOdds(), ready-made strings
  src/capacity.ts     capacity()
  src/trace.ts        trace()
  src/index.ts        public exports (the contract)
  test/*.test.ts      one test file per src module
sim/
  package.json, tsconfig.json
  fixtures/demo-memo.txt
  fixtures/real/<channel>/<copy>.txt        filled by hand on 13 to 14 Dec
  fixtures/rewrite.txt                      ChatGPT rewrite of one copy
  src/slot-count.ts     prints slots per sentence for the memo
  src/pair-sheet.ts     writes a sheet of every rule in both forms to push through channels
  src/pair-compare.ts   compares the sheet coming back from each channel with the original
  src/channel.ts        bit-level channel model (random flips plus family bias)
  src/simulate.ts       random-flip and biased simulations, sentences-needed curve
  src/e2e.ts            1,000 end-to-end trials through real text
  src/real.ts           traces the real copies, measures flip rates
  src/report.ts         writes out/kill-report.md
  test/channel.test.ts
  out/                  generated (git-ignored except kill-report.md, flip-rates.json)
```

`sim/` imports the decoder by relative path (`../../decoder/src/index.js`). tsx resolves that to the `.ts` file.

---

### Task 1: Decoder package, swap rules and slot finding

**Files:**
- Create: `decoder/package.json`, `decoder/tsconfig.json`, `decoder/vitest.config.ts`, `decoder/src/types.ts`, `decoder/src/locked.ts`, `decoder/src/rules.ts`, `decoder/src/slots.ts`
- Test: `decoder/test/slots.test.ts`, `decoder/test/locked.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export interface SwapRule { id: string; family: string; forms: [string, string] } // forms[0] and forms[1] are both acceptable wordings
  export interface Slot { id: number; start: number; end: number; family: string; forms: [string, string]; original: 0 | 1; capitalised: boolean }
  export function isLocked(phrase: string): boolean
  export const RULES: SwapRule[]
  export function findSlots(text: string, rules?: SwapRule[]): Slot[] // defaults to RULES, sorted by start, no overlaps
  ```

- [ ] **Step 1: Scaffold the package.** Set `package.json` with `"type": "module"`, scripts `test: vitest run` and `typecheck: tsc --noEmit`, and devDeps `typescript`, `vitest`, `@types/node`. Set tsconfig to `strict`, `module`/`moduleResolution` `NodeNext`, `target ES2022`. Run `npm install` in `decoder/`. Add `node_modules/` (already in the root `.gitignore`) and `sim/out/*` with exceptions `!sim/out/kill-report.md` and `!sim/out/flip-rates.json` to `.gitignore`.

- [ ] **Step 2: Write the failing tests**

```ts
// locked.test.ts
expect(isLocked('in order to')).toBe(false);
for (const p of ['will', 'not', '$5', '2027', 'March', 'only', 'shall']) expect(isLocked(p)).toBe(true);
for (const r of RULES) { expect(isLocked(r.forms[0])).toBe(false); expect(isLocked(r.forms[1])).toBe(false); }

// slots.test.ts
const t = 'In order to close, we said that the plan works. Apples, pears, and figs.';
const s = findSlots(t);
expect(s.map(x => t.slice(x.start, x.end))).toEqual(['In order to', 'said that', ', and']);
expect(s[0]).toMatchObject({ family: 'in-order-to', original: 0, capitalised: true });
expect(findSlots('We will not, and must not, sell.')).toEqual([]);   // a ", and" touching locked words is not proposed
expect(findSlots('')).toEqual([]);
// slots never overlap and are sorted
```

- [ ] **Step 3: Run** `npm test` in `decoder/`. Expected: FAIL (modules missing).

- [ ] **Step 4: Implement.**
  - `RULES` starts with these families (Task 2 prunes them):
    - `in-order-to`: `in order to` / `to`
    - `whether-or-not`: `whether or not` / `whether`
    - `prior-to`: `prior to` / `before`
    - `that`: `<verb> that` / `<verb>` for verbs `said, believe, expect, confirm, note, agree, ensure, indicate, think, know`
    - `serial-comma`: `, and` / ` and`
    - `intro-comma`: `<word>,` / `<word>` for `However, Therefore, Additionally, Meanwhile, Finally, Currently` at the start of a sentence
  - `findSlots` matches either form, case-insensitively, at word boundaries. It prefers the longer form when the two overlap ("in order to" wins over "to"). It sets `original` to whichever form was found, `capitalised` from the first matched character, and skips any match whose 3-word window on either side touches a locked token.
  - A bare short form ("to", "before", " and", a verb without "that") is proposed as a slot only when the rule marks it as detectable. Mark only `serial-comma`'s ` and` as **not** detectable, and the `that`-verb short forms as **not** detectable. Those slots exist only where the author wrote the long form. (This is my call: proposing every bare "to" would flood the author with bad slots.)

- [ ] **Step 5: Run** `npm test && npm run typecheck`. Expected: PASS.

- [ ] **Step 6: Commit** `#3 decoder: package, swap rules, slot finding`

---

### Task 2: Demo memo, slot count and swap-pair channel test (13 Dec, part manual)

**Files:**
- Create: `sim/package.json` (devDeps `tsx`, `typescript`, `vitest`, `@types/node`), `sim/tsconfig.json`, `sim/fixtures/demo-memo.txt`, `sim/src/slot-count.ts`, `sim/src/pair-sheet.ts`, `sim/src/pair-compare.ts`
- Modify: `decoder/src/rules.ts` (prune)

**Interfaces:**
- Consumes: `findSlots`, `RULES`, `isLocked` from Task 1.
- Produces: an approved `RULES` list. `sim/out/slot-count.txt`.

- [ ] **Step 1: Write the demo memo.** About 30 sentences: a private board memo about an acquisition, with figures, dates and names (locked), written naturally. Do not stuff it with swap phrases. It must be realistic text, because the capacity claim depends on it.

- [ ] **Step 2: `slot-count.ts`** prints, for the memo: sentences (split on `/[.!?]+\s+/`), slots per family, the usable slots (families with 4 or more), and usable marks per sentence. Run `npx tsx src/slot-count.ts` and save the output to `sim/out/slot-count.txt`.

- [ ] **Step 3: `pair-sheet.ts`** writes `sim/out/pair-sheet.txt`: for every rule, two numbered sentences, one using each form. **`pair-compare.ts <channel> <returned.txt>`** prints, for each rule, whether both forms came back byte-identical after `normalize`-style whitespace clean-up. (`normalize` comes in Task 5. Until then, only collapse whitespace and straighten quotes.)

- [ ] **Step 4 (MANUAL, Ibrahim):** push `pair-sheet.txt` through Slack, Gmail, Google Docs, and a phone photo with text recognition. Save each result to `sim/fixtures/pairs/<channel>.txt`, then run `pair-compare` on each one.

- [ ] **Step 5: Prune `RULES`** to the rules whose both forms survive all 4 channels. Record which rules were dropped and why in the commit message.

- [ ] **Step 6: Gate check.** Rerun `slot-count`. If the usable marks per sentence come out **below 0.7**, stop and tell Ibrahim: widen the rules or take the kill early (PLAN.md calendar). Do not continue silently.

- [ ] **Step 7: Commit** `#3 sim: demo memo, slot count, channel-tested swap list`

---

### Task 3: Balanced codewords

**Files:**
- Create: `decoder/src/codeword.ts`
- Test: `decoder/test/codeword.test.ts`

**Interfaces:**
- Consumes: `Slot` (Task 1).
- Produces:
  ```ts
  export type CandidateId = `acct:${string}` | `label:${string}`;
  export type Codeword = Uint8Array; // length = slots.length, values 0|1
  export function codeword(key: Uint8Array, candidateId: CandidateId, blockVersionId: string, slots: Slot[]): Codeword
  export function candidateIdForLabel(label: string): CandidateId
  export function usableFamilies(slots: Slot[]): Map<string, number[]> // family -> slot indices, only families with >= 4 slots
  ```
  This adds `slots` as a fourth parameter to the PLAN.md signature, because the codeword's length and its families come from the slots. Task 8 updates PLAN.md to match.

- [ ] **Step 1: Write the failing tests**

```ts
const key = new Uint8Array(32).fill(7);
const slots = /* 9 'that' slots + 4 'serial-comma' slots + 2 'prior-to' slots, built by hand */;
const c = codeword(key, 'label:board member 3', 'bv1', slots);
expect(codeword(key, 'label:board member 3', 'bv1', slots)).toEqual(c);          // deterministic
expect(codeword(key, 'label:board member 4', 'bv1', slots)).not.toEqual(c);
expect(codeword(key, 'label:board member 3', 'bv2', slots)).not.toEqual(c);      // per block version
// balance: 'that' family (9) has 4 or 5 ones; serial-comma (4) has exactly 2
// tiny family 'prior-to' (2 slots) equals each slot's .original in every codeword
// over 1,000 candidate ids, the 9-slot family gets 4 ones in 40–60% of codewords
expect(candidateIdForLabel('  Board   Member 3 ')).toBe('label:board member 3');
```

- [ ] **Step 2: Run** and expect FAIL.

- [ ] **Step 3: Implement.** The random stream is HMAC-SHA256(key, `${blockVersionId}|${candidateId}|${counter}`), with the counter incremented to get more bytes. For each usable family, in sorted family-name order: shuffle its slot indices (Fisher-Yates, drawing from the stream), give the first `floor(n/2)` indices 1, and if `n` is odd draw one more bit to decide the extra slot's value. Ignored slots are set to `slot.original`.

- [ ] **Step 4: Run** and expect PASS. **Step 5: Commit** `#3 decoder: balanced codewords`

---

### Task 4: Render

**Files:** Create `decoder/src/render.ts`. Test `decoder/test/render.test.ts`.

**Interfaces:**
- Consumes: `Slot`, `Codeword`.
- Produces: `export function render(text: string, slots: Slot[], cw: Codeword): string`

- [ ] **Step 1: Failing tests:**
  - A codeword equal to every slot's `original` reproduces `text` exactly.
  - Flipping the `In order to` slot of the Task 1 sentence gives `'To close, …'` (capital kept).
  - Flipping the `, and` slot gives `'Apples, pears and figs.'`.
  - Every character outside slot spans is unchanged. Check this by removing the slot spans from both strings and comparing.
- [ ] **Step 2: Run, FAIL. Step 3: Implement**: replace spans right to left, capitalising the first letter when `slot.capitalised`. **Step 4: Run, PASS. Step 5: Commit** `#3 decoder: render`

---

### Task 5: Normalize and align

**Files:** Create `decoder/src/normalize.ts`, `decoder/src/align.ts`. Test `decoder/test/align.test.ts`.

**Interfaces:**
- Consumes: `Slot`, `render`.
- Produces:
  ```ts
  export function normalize(s: string): string // NFKC, curly quotes->straight, dashes->'-', strip zero-width, collapse whitespace, remove space before , . ; :
  export type Observation = 0 | 1 | null;       // null = missing
  export function align(text: string, slots: Slot[], pasted: string): Observation[] // length = slots.length
  ```

- [ ] **Step 1: Failing tests.** Use the demo memo and a random codeword `cw` to build `copy = render(memo, slots, cw)`.
  - `align(memo, slots, copy)` equals `cw` on every slot whose context is unique.
  - Gmail-style mangling: replace spaces with ` `, quotes with `“ ”`, and add `\n` in the middle of sentences. The result is the same as the unmangled copy.
  - An excerpt of `copy` starting at character 37 and ending 50 characters before the end: slots fully inside the excerpt are read, and slots cut by either edge are `null`.
  - The memo with one sentence duplicated: the slots inside the duplicated sentence are `null` if the two occurrences disagree, and read normally if they agree.
  - A "To close" sentence at the start of a sentence reads back as the short form.
  - `align(memo, slots, '')` is all `null`.

- [ ] **Step 2: Run, FAIL.**

- [ ] **Step 3: Implement.** For each slot, build one regex from the normalized template:
  - Take up to 30 characters of left context and up to 30 of right context, each cut at a word boundary.
  - Any *neighbouring* slot that falls inside the context becomes the alternation `(?:formA|formB)`.
  - The slot itself becomes the capture `(formA|formB)`.
  - Spaces become `\s*` next to punctuation and `\s+` elsewhere. Matching is case-insensitive.

  Run the regex globally over `normalize(pasted)`. If every match captures the same form, return that state. If there are no matches, or matches disagree, return `null`.

- [ ] **Step 4: Run, PASS. Step 5: Commit** `#3 decoder: normalize and align`

---

### Task 6: Exact odds and formatting

**Files:** Create `decoder/src/odds.ts`, `decoder/src/format.ts`. Test `decoder/test/odds.test.ts`, `decoder/test/format.test.ts`.

**Interfaces:**
- Produces:
  ```ts
  export interface FamilyObs { n: number; ones: number; zeros: number } // n = family size, ones/zeros = observed states
  export function familyMatchDist(f: FamilyObs): number[]  // P(innocent matches = j), j = 0..ones+zeros
  export function combine(dists: number[][]): number[]      // convolution
  export function tailAtLeast(dist: number[], k: number): number
  export function formatOdds(p: number): string
  ```

- [ ] **Step 1: Failing tests**

```ts
// a family of 4 with all 4 observed (2 ones, 2 zeros): an innocent balanced codeword matches 4 with P = 1/6, 2 with 4/6, 0 with 1/6
expect(familyMatchDist({ n: 4, ones: 2, zeros: 2 })).toEqual([1/6, 0, 4/6, 0, 1/6].map(expect.closeTo));
// every distribution sums to 1 (check odd n = 5, 9 with partial observation)
// a 13-slot coin model would give 2^-13; a balanced code is stricter. Check combine() of families against brute force over all balanced codewords for n = 6 + 5
expect(formatOdds(1 / 50_000)).toBe('about 1 in 50,000');
expect(formatOdds(1 / 1_637)).toBe('about 1 in 1,600');   // 2 significant figures
expect(formatOdds(1e-12)).toBe('less than 1 in 1,000,000,000');
expect(formatOdds(0.6)).toBe('about 1 in 2');            // anything >= 0.5
```

- [ ] **Step 2: Run, FAIL.**

- [ ] **Step 3: Implement `familyMatchDist`.** The innocent codeword puts `h` ones uniformly across the family's `n` slots, where `h = n/2`, or for odd `n` it is `floor` or `ceil` with probability 1/2 each. With `o1` observed ones, `o0` observed zeros and `u = n - o1 - o0` unobserved slots:

  `P(a ones on observed-ones, b ones on observed-zeros) = C(o1,a)·C(o0,b)·C(u,h-a-b) / C(n,h)`, and the number of matches is `a + (o0 - b)`.

  Sum over `a` and `b`, then average over the two `h` values when `n` is odd. Use log-factorials for `C`.

- [ ] **Step 4: Implement `formatOdds`:** round `1/p` to 2 significant figures and format it with `en-US` grouping. Apply the floors and caps shown in the tests.

- [ ] **Step 5: Run, PASS. Step 6: Commit** `#3 decoder: exact per-family odds and formatting`

---

### Task 7: Score and verdict

**Files:** Create `decoder/src/score.ts`. Test `decoder/test/score.test.ts`.

**Interfaces:**
- Consumes: `Observation`, `Codeword`, `usableFamilies`, `familyMatchDist`, `combine`, `tailAtLeast`, `formatOdds`.
- Produces:
  ```ts
  export interface CandidateScore { candidateId: CandidateId; matched: number; found: number; falseMatch: number; text: { matched: string; odds: string } }
  export interface Score { verdict: 'named' | 'shortlist' | 'inconclusive'; named: CandidateId | null; found: number; setAside: number; candidates: CandidateScore[]; gapToRunnerUp: number | null }
  export function score(slots: Slot[], obs: Observation[], codewords: Map<CandidateId, Codeword>): Score
  ```

- [ ] **Step 1: Failing tests.** Build the observations directly, with no text.
  - Leaker's codeword observed perfectly on 20 usable slots, 5 candidates: `verdict 'named'`, `named` is the leaker, `falseMatch < 0.001`, `gapToRunnerUp >= 100`.
  - The same with only 8 slots found: not named (`shortlist` or `inconclusive`).
  - **Biased family:** one family of 10 has all 10 observed slots in state 1. The family is set aside (`setAside === 10`) and the verdict depends only on the other families.
  - **A family with 4 found slots that are all the same is not collapsed.** The collapse rule applies only when a family has 5 or more found slots. (This is my call: with fewer, an honest copy is often uniform. Flag it to Ibrahim in review.)
  - Fewer than 10 usable found slots: `inconclusive`. (My call. This is the "minimum number of matching marks" from Q15.)
  - Two candidates with identical codewords on the found slots: never `named`.
  - No candidates: `inconclusive`, with no exception thrown.
  - `candidates` is sorted by `falseMatch` ascending, and `text.matched === 'matched 14 of 16 marks'` style.

- [ ] **Step 2: Run, FAIL.**

- [ ] **Step 3: Implement.**
  - Drop tiny families and collapsed families.
  - Compute the combined innocent distribution once per call.
  - For each candidate: `matched` is the number of agreements on the kept slots, and `falseMatch = min(1, N · tailAtLeast(dist, matched))`.
  - Named: best `falseMatch < 0.001` and `runnerUp.falseMatch >= 100 · best.falseMatch`. With only one candidate, the gap rule is met automatically.
  - Shortlist: not named, and the top `falseMatch < 0.05` (my call). List up to 5 candidates with `falseMatch < 0.05`.
  - Otherwise: inconclusive.

- [ ] **Step 4: Run, PASS. Step 5: Commit** `#3 decoder: score and verdict`

---

### Task 8: trace, capacity, public exports, contract update

**Files:** Create `decoder/src/trace.ts`, `decoder/src/capacity.ts`, `decoder/src/index.ts`. Test `decoder/test/trace.test.ts`, `decoder/test/capacity.test.ts`. Modify `PLAN.md` (the "Shared contracts" code block only).

**Interfaces:**
- Consumes: everything above.
- Produces (the contract the app uses):
  ```ts
  export function trace(text: string, slots: Slot[], pasted: string, key: Uint8Array, blockVersionId: string, candidateIds: CandidateId[]): TraceResult
  // TraceResult = Score & { slots: { total; found; setAside }; moreSentencesNeeded: number;
  //   text: { verdict: string; evidence: string; gap: string; moreText: string; disclaimer: 'Evidence, not proof.' } }
  export function capacity(text: string, slots: Slot[], candidateCount: number, opts?: { flipRate?: number }): CapacityReport
  // CapacityReport = { english: boolean; refused: string | null; level: 'ok' | 'warn' | 'refuse'; sentences: number;
  //   usableMarks: number; marksPerSentence: number; copiesDistinguishable: number; leakSentencesNeeded: number;
  //   text: { meter: string; warning: string | null } }
  // index.ts exports: trace, capacity, codeword, render, findSlots, candidateIdForLabel, RULES, and all types
  ```

- [ ] **Step 1: Failing tests.**
  - **trace:** 5 label candidates over the demo memo.
    - Paste the full copy of candidate 3: `named`, and it is candidate 3.
    - Paste the first 3 sentences: not named.
    - Paste `sim/fixtures/rewrite.txt` (or, until it exists, a hand-reworded paragraph): `inconclusive`.
    - Paste `''`: `inconclusive`.
    - Paste unrelated English text: `inconclusive`.
    - `text.disclaimer === 'Evidence, not proof.'`.
    - `text.verdict` never contains `guilty`.
  - **capacity:**
    - The demo memo with 5 candidates: `level 'ok'`, and `text.meter` matches `/^\d+ marks, tells apart [\d,]+ copies at 1 in 1,000, a leak needs about \d+ sentences$/`.
    - A 2-sentence text: `level 'refuse'`.
    - French text: `english false`, `level 'refuse'`, and `refused` explains why.
    - Raising `candidateCount` from 5 to 500 raises `leakSentencesNeeded`.

- [ ] **Step 2: Run, FAIL.**

- [ ] **Step 3: Implement.**
  - `trace` builds a codeword for each candidate, then runs `align` and then `score`, and fills in the strings.
  - `moreSentencesNeeded` is the smallest number of extra marks for which a leak with flip rate `0.05` would reach the 0.001 line with this candidate count, divided by marks per sentence and rounded up. The default flip rate is `0.05` until Task 10 measures the real one.
  - `capacity` checks English first: at least 25% of the tokens must be in a fixed list of 50 common English words (my call). It then reports:
    - `copiesDistinguishable`: the largest N for which a perfect full-text leak still passes the 0.001 line.
    - `leakSentencesNeeded`: computed the same way as `moreSentencesNeeded`, starting from zero.
    - `level`: `refuse` if even the full text cannot name anyone at this candidate count, `warn` if the full text is under 1.5× what is needed, and `ok` otherwise.

- [ ] **Step 4: Update PLAN.md "Shared contracts".** Replace the four signatures with the `index.ts` signatures above (`slots: Slot[]` instead of `swaps`, `slots` passed to `codeword`, and `findSlots` and `candidateIdForLabel` added). Add one line: "`swaps` approved by the author = the `Slot[]` they kept from `findSlots`."

- [ ] **Step 5: Run** `npm test && npm run typecheck`. Expected: PASS, with `grep -r "@forge" decoder/src` finding nothing.

- [ ] **Step 6: Commit** `#3 decoder: trace, capacity, public contract`

---

### Task 9: Simulations (random flips, biased channels, end-to-end)

**Files:** Create `sim/src/channel.ts`, `sim/src/simulate.ts`, `sim/src/e2e.ts`. Test `sim/test/channel.test.ts`.

**Interfaces:**
- Consumes: `findSlots`, `codeword`, `render`, `trace`, `score` (imported from `decoder/src/score.js` for the bit-level runs), `usableFamilies`.
- Produces:
  ```ts
  export interface ChannelModel { flipRate: number; bias?: { family: string; towards: 0 | 1; strength: number } } // strength 0.8–1.0
  export function applyChannel(cw: Codeword, slots: Slot[], m: ChannelModel, rng: () => number): Observation[]
  export function excerpt(slots: Slot[], sentenceStarts: number[], sentences: number, rng): boolean[] // which slots fall inside a random contiguous excerpt
  ```
  Output: `sim/out/sim-random.json`, `sim/out/sim-biased.json`, `sim/out/e2e.json`.

- [ ] **Step 1: Failing tests (`channel.test.ts`):**
  - `flipRate 0` with no bias returns `cw` unchanged.
  - `strength 1` sets every slot of the biased family to `towards`.
  - Over 10,000 draws, `flipRate 0.1` flips 9–11% of slots.
  - A seeded rng gives identical results on every run.
- [ ] **Step 2: Run, FAIL. Step 3: Implement `channel.ts`.**

- [ ] **Step 4: `simulate.ts --mode random|biased --trials 100000 --candidates 5 --flip <rate>`:**
  - Each trial uses the demo memo slots and a fresh random key and block version. It picks a random leaker, takes a random excerpt of S sentences (S cycles through 5, 10, 15, 20, 25, 30), applies the channel and calls `score`.
  - `biased` additionally picks a random usable family, a random direction and a strength from {0.8, 0.9, 1.0} on each trial.
  - It records: the number of innocents named (must be 0), and the rate of correct naming at each S.
  - **Sentences needed** = the smallest S at which 90% or more of trials name the leaker. This is my definition of the speed kill item; flag it to Ibrahim.
  - `--flip` defaults to the worst measured channel from `sim/out/flip-rates.json`, or to `0.05` if that file doesn't exist yet.

- [ ] **Step 5: `e2e.ts`:** 1,000 trials through real text. Render, take an excerpt, apply text mangling (Gmail-style whitespace and quotes, plus random comma deletion at the flip rate), then run `trace`. Report any innocent named, and how often the leaker is named compared with the bit-level run at the same S. A large gap means `align` is losing slots, so investigate.

- [ ] **Step 6: Run** both modes at 100,000 trials, plus e2e. Expected: 0 innocents named, run time under 10 minutes each. Commit the JSON outputs. **Step 7: Commit** `#3 sim: random, biased and end-to-end simulations`

---

### Task 10: Real copy tests and the rewrite check (14 to 15 Dec, part manual)

**Files:** Create `sim/src/real.ts`, `sim/fixtures/real/**`, `sim/fixtures/rewrite.txt`. Output `sim/out/flip-rates.json`, `sim/out/real.json`.

**Interfaces:**
- Consumes: `trace`, `render`, `codeword`, `align`.
- Produces: `flip-rates.json`: `{ [channel]: { overall: number; byFamily: Record<string, { flipRate: number; towards0: number; towards1: number }> } }`, which Task 9 reads.

- [ ] **Step 1: `real.ts issue`** writes 5 copies (`label:copy 1` … `label:copy 5`, fixed test key in `sim/fixtures/real/key.hex`, a **test key only**) to `sim/out/real-copies/`.
- [ ] **Step 2 (MANUAL, Ibrahim):** send each copy through Slack, Gmail, Google Docs, and a phone photo with text recognition. Save each result as `sim/fixtures/real/<channel>/copy-<n>.txt`. Ask ChatGPT to rewrite copy 2 and save the result as `sim/fixtures/rewrite.txt`.
- [ ] **Step 3: `real.ts check`** traces all 20 results against the 5 candidates. For each, it records the verdict, whether the right copy was named, and whether an innocent was named. It traces the rewrite too. It writes the measured flips per channel and per family to `flip-rates.json`.
- [ ] **Step 4:** Rerun Task 9 `simulate.ts` in both modes with the measured worst-channel flip rate and the measured family bias.
- [ ] **Step 5: Commit** `#3 sim: real copy tests, measured flip rates, rewrite check`

---

### Task 11: Kill report (night of 15 Dec)

**Files:** Create `sim/src/report.ts`. Output `sim/out/kill-report.md`.

**Interfaces:**
- Consumes: `sim-random.json`, `sim-biased.json`, `e2e.json`, `real.json`, `flip-rates.json`, `slot-count.txt`.

- [ ] **Step 1: `report.ts`** writes a one-page report with one row per Ibrahim kill item:
  - (2) speed: sentences needed against the limit of 20
  - (3) random-flip innocents named, out of 100,000
  - (4) biased-channel innocents named, out of 100,000
  - (5) real-test innocents named and the measured flip rates
  - (6) rewrite verdict

  Each row shows **PASS/FAIL** and the numbers. Leak routes (item 1) are left as "Abdullah: see his PR". The report adds the rule-of-three note: 0 in 100,000 bounds the rate below about 3 in 100,000.
- [ ] **Step 2: Run** `npx tsx src/report.ts`, read the report, and check every number against its JSON source.
- [ ] **Step 3: Commit** `#3 sim: kill report`. Then use the `finish-a-task` skill: push, open a PR with `Closes #3`, and paste the report table into the PR body for Abdullah to review.

---

## Calls made in this plan (for Ibrahim to check)

- Bare short forms are not proposed as slots for `that` and `serial-comma`, to avoid flooding the author with bad slots. (Task 1)
- The collapse rule applies only to families with 5 or more found slots. (Task 7)
- Fewer than 10 usable found slots gives `inconclusive`. (Task 7)
- A shortlist needs a top `falseMatch < 0.05`, and shows at most 5 candidates. (Task 7)
- The English check is 25% or more of tokens in a list of 50 common words. (Task 8)
- The default flip rate is 0.05 until it is measured. (Tasks 8 and 9)
- Speed kill item = the smallest excerpt length at which 90% or more of trials name the leaker. (Task 9)
- `codeword` takes `slots` as a fourth parameter, and the PLAN.md contract is updated to match. (Tasks 3 and 8)
