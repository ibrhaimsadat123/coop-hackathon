import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { codeword, type CandidateId, type Codeword } from '../src/codeword.js';
import { formatOdds } from '../src/format.js';
import { NAMING_LINE, score, type Observation } from '../src/score.js';
import { findSlots } from '../src/slots.js';
import type { Slot } from '../src/types.js';

const key = new Uint8Array(32).fill(3);

function family(name: string, n: number, startId: number): Slot[] {
  return Array.from({ length: n }, (_, i) => ({
    id: startId + i,
    start: (startId + i) * 10,
    end: (startId + i) * 10 + 4,
    family: name,
    forms: ['a long', 'a'] as [string, string],
    original: ((startId + i) % 2) as 0 | 1,
    capitalised: false,
  }));
}

function build(spec: [string, number][]): Slot[] {
  const out: Slot[] = [];
  for (const [name, n] of spec) out.push(...family(name, n, out.length));
  return out;
}

const ids = (k: number, prefix = 'p'): CandidateId[] =>
  Array.from({ length: k }, (_, i) => `label:${prefix}${i}` as CandidateId);

function codewords(slots: Slot[], cands: CandidateId[], k = key): Map<CandidateId, Codeword> {
  return new Map(cands.map((c) => [c, codeword(k, c, 'bv1', slots)]));
}

/** The leaker's marks, seen only on the slot indices in `found`. */
function observe(cw: Codeword, found: Iterable<number>): Observation[] {
  const obs: Observation[] = new Array(cw.length).fill(null);
  for (const i of found) obs[i] = cw[i] as 0 | 1;
  return obs;
}

const all = (slots: Slot[]) => slots.map((_, i) => i);
const indicesOf = (slots: Slot[], fam: string) =>
  slots.flatMap((s, i) => (s.family === fam ? [i] : []));

describe('score', () => {
  // 12 + 12: the smallest balanced pair of families that can name among 5 candidates at 1 in 100,000
  const slots = build([
    ['that', 12],
    ['comma', 12],
  ]);
  const cands = ids(5);
  const cws = codewords(slots, cands);
  const leaker = cands[2]!;

  it('names the leaker when 24 usable slots are observed perfectly among 5 candidates', () => {
    const s = score(slots, observe(cws.get(leaker)!, all(slots)), cws);
    expect(s.verdict).toBe('named');
    expect(s.named).toBe(leaker);
    expect(s.found).toBe(24);
    expect(s.setAside).toBe(0);
    expect(s.candidates[0]!.candidateId).toBe(leaker);
    expect(s.candidates[0]!.falseMatch).toBeLessThan(NAMING_LINE);
    // exact: perfect match on two balanced families of 12 is 1/924^2, times 5 candidates
    expect(s.candidates[0]!.falseMatch).toBeCloseTo(5 / 924 ** 2, 12);
    expect(s.gapToRunnerUp).toBeGreaterThanOrEqual(100);
    expect(s.candidates).toHaveLength(5);
  });

  it('the line is 1 in 100,000', () => {
    expect(NAMING_LINE).toBe(1e-5);
  });

  it('does not name when the best falseMatch is between 1e-5 and 1e-3, but shortlists it', () => {
    // perfect on two balanced families of 10, 5 candidates: 5/252^2 = about 7.9e-5, named at 1 in 1,000 only
    const mid = build([
      ['that', 10],
      ['comma', 10],
    ]);
    const w = codewords(mid, cands);
    const s = score(mid, observe(w.get(leaker)!, all(mid)), w);
    const best = s.candidates[0]!;
    expect(best.candidateId).toBe(leaker);
    expect(best.falseMatch).toBeGreaterThan(NAMING_LINE);
    expect(best.falseMatch).toBeLessThan(1e-3);
    expect(s.gapToRunnerUp).toBeGreaterThanOrEqual(100);
    expect(s.verdict).toBe('shortlist');
    expect(s.named).toBeNull();
  });

  it('does not name anyone with only 8 slots found', () => {
    const found = [...indicesOf(slots, 'that').slice(0, 4), ...indicesOf(slots, 'comma').slice(0, 4)];
    const s = score(slots, observe(cws.get(leaker)!, found), cws);
    expect(s.verdict).not.toBe('named');
    expect(s.named).toBeNull();
  });

  it('fewer than 10 usable found slots is inconclusive, even if perfect', () => {
    const found = [...indicesOf(slots, 'that').slice(0, 5), ...indicesOf(slots, 'comma').slice(0, 4)];
    const s = score(slots, observe(cws.get(leaker)!, found), cws);
    expect(s.verdict).toBe('inconclusive');
    expect(s.named).toBeNull();
    expect(s.candidates[0]!.found).toBe(9);
  });

  it('slots in tiny families do not count toward the 10', () => {
    const withTiny = build([
      ['that', 9],
      ['t1', 3],
      ['t2', 3],
      ['t3', 3],
      ['t4', 3],
    ]);
    const w = codewords(withTiny, cands);
    const s = score(withTiny, observe(w.get(leaker)!, all(withTiny)), w);
    // 9 usable slots, perfect: 5/252 would otherwise make a shortlist
    expect(s.verdict).toBe('inconclusive');
    expect(s.found).toBe(9);
    const top = s.candidates.find((c) => c.candidateId === leaker)!;
    expect(top.matched).toBe(9);
    expect(top.found).toBe(9);
    expect(top.falseMatch).toBeCloseTo(5 / 252, 12);
  });

  it('sets aside a one-sided family; the verdict depends only on the other families', () => {
    const biased = build([
      ['that', 12],
      ['comma', 12],
      ['prior-to', 10],
    ]);
    const w = codewords(biased, cands);
    const clean = observe(w.get(leaker)!, all(biased));
    const pushed = [...clean];
    for (const i of indicesOf(biased, 'prior-to')) pushed[i] = 1;
    const s = score(biased, pushed, w);
    expect(s.setAside).toBe(10);
    expect(s.found).toBe(34);
    expect(s.verdict).toBe('named');
    expect(s.named).toBe(leaker);

    const without = [...clean];
    for (const i of indicesOf(biased, 'prior-to')) without[i] = null;
    const ref = score(biased, without, w);
    expect(s.candidates).toEqual(ref.candidates);
    expect(s.verdict).toBe(ref.verdict);
    expect(s.gapToRunnerUp).toBe(ref.gapToRunnerUp);
  });

  it('a one-sided family cannot push an innocent above chance', () => {
    // The leaker is not a candidate, and the channel pushes every family to state 1.
    const fams = build([
      ['a', 10],
      ['b', 10],
      ['c', 9],
    ]);
    const w = codewords(fams, ids(5, 'innocent'));
    const s = score(fams, fams.map(() => 1 as const), w);
    expect(s.setAside).toBe(29);
    expect(s.verdict).toBe('inconclusive');
    expect(s.named).toBeNull();
    for (const c of s.candidates) expect(c.falseMatch).toBe(1);
  });

  it('90% one way collapses a family of 10; 80% does not', () => {
    const fams = build([
      ['a', 10],
      ['b', 10],
    ]);
    const w = codewords(fams, cands);
    const obs = observe(w.get(leaker)!, all(fams));
    const a = indicesOf(fams, 'a');
    const nine: Observation[] = [...obs];
    a.forEach((i, k) => (nine[i] = k < 9 ? 1 : 0));
    expect(score(fams, nine, w).setAside).toBe(10);
    const eight: Observation[] = [...obs];
    a.forEach((i, k) => (eight[i] = k < 8 ? 1 : 0));
    expect(score(fams, eight, w).setAside).toBe(0);
  });

  it('does not collapse a family with only 4 found slots that are all the same', () => {
    const fams = build([
      ['that', 10],
      ['comma', 10],
    ]);
    const w = codewords(fams, cands);
    const obs = observe(w.get(leaker)!, indicesOf(fams, 'comma'));
    const that = indicesOf(fams, 'that').slice(0, 4);
    for (const i of that) obs[i] = 1;
    const s = score(fams, obs, w);
    expect(s.setAside).toBe(0);
    expect(s.found).toBe(14);
    expect(s.candidates.every((c) => c.found === 14)).toBe(true);
  });

  it('never names when two candidates share a codeword on the found slots', () => {
    const lw = cws.get(leaker)!;
    const twin = new Uint8Array(lw);
    const w = new Map(cws);
    w.set('label:twin', twin);
    const s = score(slots, observe(lw, all(slots)), w);
    expect(s.verdict).not.toBe('named');
    expect(s.named).toBeNull();
    expect(s.gapToRunnerUp).toBe(1);
    expect(s.verdict).toBe('shortlist');
  });

  it('never names identical codewords even when the odds underflow', () => {
    const huge = build(Array.from({ length: 150 }, (_, i) => [`f${i}`, 10] as [string, number]));
    const one = codeword(key, 'label:x', 'bv1', huge);
    const w = new Map<CandidateId, Codeword>([
      ['label:x', one],
      ['label:y', new Uint8Array(one)],
    ]);
    const s = score(huge, observe(one, all(huge)), w);
    expect(s.verdict).not.toBe('named');
    expect(s.named).toBeNull();
  });

  it('with one candidate the gap rule is met automatically', () => {
    const only = new Map([[leaker, cws.get(leaker)!]]);
    const s = score(slots, observe(cws.get(leaker)!, all(slots)), only);
    expect(s.verdict).toBe('named');
    expect(s.named).toBe(leaker);
    expect(s.gapToRunnerUp).toBeNull();
  });

  it('no candidates is inconclusive, with no exception', () => {
    const s = score(slots, observe(cws.get(leaker)!, all(slots)), new Map());
    expect(s).toEqual({
      verdict: 'inconclusive',
      named: null,
      found: 24,
      setAside: 0,
      candidates: [],
      gapToRunnerUp: null,
    });
  });

  it('empty input is inconclusive, with no exception', () => {
    expect(score([], [], new Map()).verdict).toBe('inconclusive');
    const s = score([], [], new Map([['label:a', new Uint8Array(0)]]));
    expect(s.verdict).toBe('inconclusive');
    expect(s.candidates[0]!.text.matched).toBe('matched 0 of 0 marks');
    const none = score(slots, slots.map(() => null), cws);
    expect(none.verdict).toBe('inconclusive');
    expect(none.found).toBe(0);
  });

  it('sorts candidates by falseMatch and gives ready-made strings', () => {
    const fams = build([
      ['that', 8],
      ['comma', 8],
    ]);
    const w = codewords(fams, cands);
    const obs = observe(w.get(leaker)!, all(fams));
    // flip one mark in each family: 14 of 16 match
    const flip = [indicesOf(fams, 'that')[0]!, indicesOf(fams, 'comma')[0]!];
    for (const i of flip) obs[i] = (1 - obs[i]!) as 0 | 1;
    const s = score(fams, obs, w);
    const top = s.candidates.find((c) => c.candidateId === leaker)!;
    expect(top.text.matched).toBe('matched 14 of 16 marks');
    for (const c of s.candidates) expect(c.text.odds).toBe(formatOdds(c.falseMatch));
    for (let i = 1; i < s.candidates.length; i++) {
      expect(s.candidates[i]!.falseMatch).toBeGreaterThanOrEqual(s.candidates[i - 1]!.falseMatch);
    }
  });

  it('a shortlist holds at most 5 candidates, all below 0.05', () => {
    const lw = cws.get(leaker)!;
    const w = new Map<CandidateId, Codeword>();
    for (let i = 0; i < 8; i++) w.set(`label:twin${i}` as CandidateId, new Uint8Array(lw));
    const s = score(slots, observe(lw, all(slots)), w);
    expect(s.verdict).toBe('shortlist');
    expect(s.candidates.length).toBe(5);
    for (const c of s.candidates) expect(c.falseMatch).toBeLessThan(0.05);
  });

  it('rejects observations or codewords of the wrong length', () => {
    expect(() => score(slots, [], cws)).toThrow();
    const bad = new Map([['label:a' as CandidateId, new Uint8Array(3)]]);
    expect(() => score(slots, slots.map(() => null), bad)).toThrow();
  });
});

describe('innocents under simulated channels', () => {
  /** Small deterministic PRNG (mulberry32), so the test is reproducible. */
  function rng(seed: number) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const slots = build([
    ['a', 4],
    ['b', 5],
    ['c', 6],
    ['d', 7],
    ['e', 8],
    ['f', 9],
    ['g', 10],
  ]);
  const famIdx = [...new Set(slots.map((s) => s.family))].map((f) => indicesOf(slots, f));

  it('the leaker absent, random flips, drops and biased families: no innocent named, odds calibrated', () => {
    const rand = rng(20261213);
    const trials = 1500;
    let named = 0;
    let below05 = 0;
    for (let t = 0; t < trials; t++) {
      const k = new Uint8Array(32).map(() => Math.floor(rand() * 256));
      const w = codewords(slots, ids(5, 'innocent'), k);
      const leak = codeword(k, 'label:the-real-leaker', 'bv1', slots);
      const obs: Observation[] = Array.from(leak, (v) => v as 0 | 1);
      const flip = rand() * 0.3;
      for (const idx of famIdx) {
        const push = rand() < 0.4 ? 0.8 + rand() * 0.2 : 0;
        const side = rand() < 0.5 ? 0 : 1;
        for (const i of idx) {
          if (rand() < 0.2) obs[i] = null;
          else if (push && rand() < push) obs[i] = side;
          else if (rand() < flip) obs[i] = (1 - obs[i]!) as 0 | 1;
        }
      }
      const s = score(slots, obs, w);
      if (s.verdict === 'named') named++;
      if (s.candidates.length && s.candidates[0]!.falseMatch < 0.05) below05++;
    }
    expect(named).toBe(0);
    // falseMatch is a conservative (Bonferroni) bound: below 0.05 at most about 5% of the time
    expect(below05 / trials).toBeLessThan(0.05 + 0.02);
  });
});

describe('a biased push on one content half of the two-page demo', () => {
  const memo = readFileSync(new URL('../../sim/fixtures/demo-memo.txt', import.meta.url), 'utf8');
  const memoSlots = findSlots(memo);
  const cands = ids(5);
  const w = codewords(memoSlots, cands);
  const leaker = cands[1]!;
  const clean = observe(w.get(leaker)!, all(memoSlots));
  const size = (fam: string) => indicesOf(memoSlots, fam).length;

  it('sets aside only that half and leaves the other content family in use', () => {
    for (const half of ['content-a', 'content-b']) {
      const pushed = [...clean];
      for (const i of indicesOf(memoSlots, half)) pushed[i] = 1;
      const s = score(memoSlots, pushed, w);
      expect(s.setAside, half).toBe(size(half));
      // found counts every slot in a usable family, before any family is set aside.
      expect(s.found, half).toBe(memoSlots.length);
      expect(s.verdict, half).toBe('named');
      expect(s.named, half).toBe(leaker);
    }
  });

  it('reads the same as if that half had never been found', () => {
    const half = 'content-a';
    const pushed = [...clean];
    for (const i of indicesOf(memoSlots, half)) pushed[i] = 0;
    const without = [...clean];
    for (const i of indicesOf(memoSlots, half)) without[i] = null;
    const s = score(memoSlots, pushed, w);
    const ref = score(memoSlots, without, w);
    expect(s.setAside).toBe(size(half));
    expect(s.candidates).toEqual(ref.candidates);
    expect(s.verdict).toBe(ref.verdict);
  });

  it('sets aside both halves only when both are pushed', () => {
    const pushed = [...clean];
    for (const half of ['content-a', 'content-b']) {
      for (const i of indicesOf(memoSlots, half)) pushed[i] = 1;
    }
    const s = score(memoSlots, pushed, w);
    expect(s.setAside).toBe(size('content-a') + size('content-b'));
  });
});
