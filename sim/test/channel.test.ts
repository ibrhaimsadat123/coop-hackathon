import { expect, test } from 'vitest';
import type { Slot } from '../../decoder/src/types.js';
import { applyChannel, drawTrialCopy, excerpt, seededRng } from '../src/channel.js';

const slots: Slot[] = [0, 1, 2, 3].map((id) => ({
  id, start: id * 10, end: id * 10 + 1, family: id < 2 ? 'a' : 'b',
  forms: ['a', 'b'], original: 0, capitalised: false,
}));
const marks = Uint8Array.of(0, 1, 1, 0);

test('the absent leaker has a distinct id and codeword', () => {
  const ids = ['label:a', 'label:b', 'label:c', 'label:d', 'label:e'] as const;
  const smallDocument = slots.map((slot) => ({ ...slot, family: 'a' }));
  const rng = seededRng(10);
  for (let trial = 0; trial < 20; trial++) {
    const { leaker, leakerCodeword, codewords } = drawTrialCopy(ids, smallDocument, true, trial, rng);
    expect([...codewords.keys()]).toEqual(ids);
    expect(codewords.has(leaker)).toBe(false);
    for (const candidateCodeword of codewords.values()) {
      expect(candidateCodeword).not.toEqual(leakerCodeword);
    }
  }
});

test('a zero flip rate preserves all marks', () => {
  expect(applyChannel(marks, slots, { flipRate: 0 }, () => 0)).toEqual([0, 1, 1, 0]);
});

test('full bias overrides flips only in the selected family', () => {
  expect(applyChannel(marks, slots, {
    flipRate: 1, bias: { family: 'a', towards: 1, strength: 1 },
  }, () => 0)).toEqual([1, 1, 0, 1]);
});

test('a 10% flip rate produces between 9% and 11% flips', () => {
  const rng = seededRng(10);
  let flips = 0;
  for (let draw = 0; draw < 2_500; draw++) {
    const observed = applyChannel(marks, slots, { flipRate: 0.1 }, rng);
    flips += observed.filter((mark, index) => mark !== marks[index]).length;
  }
  expect(flips).toBeGreaterThanOrEqual(900);
  expect(flips).toBeLessThanOrEqual(1_100);
});

test('a seeded channel repeats its sequence', () => {
  const run = (seed: number) => {
    const rng = seededRng(seed);
    return Array.from({ length: 20 }, () => applyChannel(marks, slots, { flipRate: 0.5 }, rng));
  };
  expect(run(10)).toEqual(run(10));
  expect(run(10)).not.toEqual(run(11));
});

test('an excerpt can start at the last valid sentence boundary', () => {
  expect(excerpt(slots, [0, 10, 20, 30], 2, () => 0.99)).toEqual([false, false, true, true]);
});
