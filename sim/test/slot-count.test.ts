import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { capacity, findSlots } from '../../decoder/src/index.js';
import { readableFamilies } from '../../decoder/src/readable.js';
import { measureMemo, METER_CANDIDATES } from '../src/slot-count.js';

describe('slot count on the two-page demo document', () => {
  const memo = readFileSync(new URL('../fixtures/demo-memo.txt', import.meta.url), 'utf8');
  const count = measureMemo(memo);
  const { families } = count;
  const byName = (name: string) => families.find((f) => f.family === name)!;

  it('lists the four families: word, content-a, content-b, comma', () => {
    expect(families.map((f) => f.family)).toEqual(['word', 'content-a', 'content-b', 'comma']);
  });

  it('splits the content slots into halves that differ by at most one', () => {
    const a = byName('content-a');
    const b = byName('content-b');
    expect(a.slots + b.slots).toBeGreaterThanOrEqual(22);
    expect(Math.abs(a.slots - b.slots)).toBeLessThanOrEqual(1);
  });

  it('gives the same headline as the app meter (capacity on the whole document)', () => {
    const slots = findSlots(memo);
    const meter = capacity(memo, slots, METER_CANDIDATES);
    expect(count.proposedSlots).toBe(slots.length);
    expect(count.usableMarks).toBe(meter.usableMarks);
    expect(count.sentences).toBe(meter.sentences);
    expect(count.meter).toBe(meter.text.meter);
    // The per-family readable counts add up to the meter too, family by family.
    const usable = families.filter((f) => f.usable);
    expect(usable.reduce((n, f) => n + f.readable, 0)).toBe(meter.usableMarks);
    expect(usable.map((f) => [f.slots, f.readable]).sort())
      .toEqual(readableFamilies(memo, slots).map((f) => [f.n, f.readable]).sort());
  });

  it('pins the demo document: 56 slots, 56 usable marks in 67 sentences', () => {
    expect(count.proposedSlots).toBe(56);
    expect(count.usableSlots).toBe(56);
    expect(count.usableMarks).toBe(56);
    expect(count.sentences).toBe(67);
    expect(families.map((f) => [f.family, f.slots, f.readable])).toEqual([
      ['word', 14, 14],
      ['content-a', 12, 12],
      ['content-b', 12, 12],
      ['comma', 18, 18],
    ]);
    // Every slot is readable since #66 ("Currently," used to be the one align refused): see the kill report, swap list.
    expect(count.readings.filter((r) => !r.readable).map((r) => r.matched)).toEqual([]);
  });
});
