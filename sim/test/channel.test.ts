import { expect, test } from 'vitest';
import type { Slot } from '../../decoder/src/types.js';
import {
  applyChannel, biasedFamilies, chooseBias, drawTrialCopy, excerpt, seededRng, type ChannelModel,
} from '../src/channel.js';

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

// Four families, as the decoder finds them in a real document.
const fourFamilies = ['word', 'content-a', 'content-b', 'comma'];
const documentSlots: Slot[] = Array.from({ length: 40 }, (_, id) => ({
  id, start: id * 10, end: id * 10 + 1, family: fourFamilies[id % 4],
  forms: ['a', 'b'], original: 0, capitalised: false,
}));
const documentMarks = Uint8Array.from(documentSlots, (_, id) => id % 2);
const strengths = [0.8, 0.9, 1.0];

test('the old single-family bias form still works', () => {
  const legacy = applyChannel(marks, slots, { flipRate: 1, bias: { family: 'a', towards: 1, strength: 1 } }, () => 0);
  const listed = applyChannel(marks, slots, { flipRate: 1, bias: { families: ['a'], towards: 1, strength: 1 } }, () => 0);
  expect(listed).toEqual(legacy);
});

test('a bias on a set of families pushes all of them and nothing else', () => {
  const pushed = applyChannel(documentMarks, documentSlots, {
    flipRate: 0, bias: { families: ['content-a', 'content-b'], towards: 1, strength: 1 },
  }, () => 0);
  pushed.forEach((mark, index) => {
    const family = documentSlots[index].family;
    expect(mark).toBe(family.startsWith('content') ? 1 : documentMarks[index]);
  });
});

test('real groups: a content pick pushes both halves with the same direction and strength', () => {
  for (const family of ['content-a', 'content-b']) {
    expect(biasedFamilies(family, 'real')).toEqual(['content-a', 'content-b']);
  }
  // Pick content-a (index 1 of 4) in real mode.
  const picks = [0.3, 0.7, 0.5];
  const bias = chooseBias(fourFamilies, strengths, 'real', () => picks.shift()!);
  expect(bias).toEqual({ families: ['content-a', 'content-b'], towards: 1, strength: 0.9 });
  const observed = applyChannel(documentMarks, documentSlots, { flipRate: 0, bias: { ...bias, strength: 1 } }, () => 0);
  for (const half of ['content-a', 'content-b']) {
    const indices = documentSlots.flatMap((slot, index) => (slot.family === half ? [index] : []));
    expect(indices.every((index) => observed[index] === 1)).toBe(true);
  }
});

test('real groups: word and comma picks push one family, as before', () => {
  expect(biasedFamilies('word', 'real')).toEqual(['word']);
  expect(biasedFamilies('comma', 'real')).toEqual(['comma']);
  for (const [draw, family] of [[0.1, 'word'], [0.9, 'comma']] as const) {
    const picks = [draw, 0.2, 0.2];
    const bias = chooseBias(fourFamilies, strengths, 'real', () => picks.shift()!);
    expect(bias).toEqual({ families: [family], towards: 0, strength: 0.8 });
  }
});

/** The channel as it was before bias.families: one family compared by name. */
function legacyChannel(cw: Uint8Array, all: Slot[], { flipRate, bias }: {
  flipRate: number; bias?: { family: string; towards: 0 | 1; strength: number };
}, rng: () => number) {
  return all.map(({ family }, index) => {
    const flipped = cw[index] ^ Number(rng() < flipRate);
    if (bias && family === bias.family && rng() < bias.strength) return bias.towards;
    return flipped as 0 | 1;
  });
}

test('single groups reproduce the old channel byte for byte with the same seed', () => {
  const below = (rng: () => number) => (limit: number) => Math.floor(rng() * limit);
  const oldRng = seededRng(10);
  const newRng = seededRng(10);
  let oldOutput = '';
  let newOutput = '';
  for (let trial = 0; trial < 2_000; trial++) {
    // The old draw order, written out.
    const draw = below(oldRng);
    const oldBias = { family: fourFamilies[draw(4)], towards: draw(2) === 0 ? 0 : 1, strength: strengths[draw(3)] } as const;
    oldOutput += legacyChannel(documentMarks, documentSlots, { flipRate: 0.05, bias: oldBias }, oldRng).join('');

    const bias = chooseBias(fourFamilies, strengths, 'single', newRng);
    expect(bias.families).toEqual([oldBias.family]);
    newOutput += applyChannel(documentMarks, documentSlots, { flipRate: 0.05, bias } as ChannelModel, newRng).join('');
  }
  expect(newOutput).toBe(oldOutput);
  // Both streams used exactly the same number of draws.
  expect(newRng()).toBe(oldRng());
});

test('real and single groups draw the same family, direction and strength from a seed', () => {
  const single = seededRng(7);
  const real = seededRng(7);
  for (let trial = 0; trial < 500; trial++) {
    const one = chooseBias(fourFamilies, strengths, 'single', single);
    const two = chooseBias(fourFamilies, strengths, 'real', real);
    expect([two.towards, two.strength]).toEqual([one.towards, one.strength]);
    expect(two.families).toContain(one.families![0]);
  }
});

test('groups pick chooses word, content and comma about a third of the time each', () => {
  const rng = seededRng(10);
  const tally = { word: 0, content: 0, comma: 0 };
  const draws = 30_000;
  for (let draw = 0; draw < draws; draw++) {
    const { families } = chooseBias(fourFamilies, strengths, 'real', rng, 'groups');
    if (families!.length === 2) {
      expect(families).toEqual(['content-a', 'content-b']);
      tally.content++;
    } else tally[families![0] as 'word' | 'comma']++;
  }
  for (const count of Object.values(tally)) {
    expect(count / draws).toBeGreaterThan(0.32);
    expect(count / draws).toBeLessThan(0.347);
  }
});

test('families pick keeps content at half of the picks, and is the default', () => {
  const rng = seededRng(10);
  let content = 0;
  const draws = 20_000;
  for (let draw = 0; draw < draws; draw++) {
    if (chooseBias(fourFamilies, strengths, 'real', rng).families!.length === 2) content++;
  }
  expect(content / draws).toBeGreaterThan(0.48);
  expect(content / draws).toBeLessThan(0.52);
});

test('groups pick needs real groups', () => {
  expect(() => chooseBias(fourFamilies, strengths, 'single', () => 0, 'groups')).toThrow();
});
