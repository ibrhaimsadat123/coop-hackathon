import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { codeword, codewordStream, drawCodeword, nearCopies, candidateIdForLabel, usableFamilies } from '../src/codeword.js';
import { findSlots } from '../src/slots.js';
import type { Slot } from '../src/types.js';

const key = new Uint8Array(32).fill(7);

function make(family: string, n: number, startId: number): Slot[] {
  return Array.from({ length: n }, (_, i) => ({
    id: startId + i,
    start: (startId + i) * 10,
    end: (startId + i) * 10 + 4,
    family,
    forms: ['a long', 'a'] as [string, string],
    original: ((startId + i) % 2) as 0 | 1,
    capitalised: false,
  }));
}
const slots: Slot[] = [...make('that', 9, 0), ...make('serial-comma', 4, 9), ...make('prior-to', 2, 13)];
const ones = (c: Uint8Array, idx: number[]) => idx.reduce((s, i) => s + c[i]!, 0);
const range = (a: number, n: number) => Array.from({ length: n }, (_, i) => a + i);

describe('codeword', () => {
  const c = codeword(key, 'label:board member 3', 'bv1', slots);

  it('is deterministic and varies with candidate and block version', () => {
    expect(c.length).toBe(slots.length);
    expect(codeword(key, 'label:board member 3', 'bv1', slots)).toEqual(c);
    expect(codeword(key, 'label:board member 4', 'bv1', slots)).not.toEqual(c);
    expect(codeword(key, 'label:board member 3', 'bv2', slots)).not.toEqual(c);
  });

  it('balances each usable family', () => {
    for (let n = 0; n < 50; n++) {
      const w = codeword(key, `label:p${n}`, 'bv1', slots);
      expect([4, 5]).toContain(ones(w, range(0, 9)));
      expect(ones(w, range(9, 4))).toBe(2);
    }
  });

  it('leaves tiny families at the original', () => {
    for (let n = 0; n < 20; n++) {
      const w = codeword(key, `label:q${n}`, 'bv1', slots);
      expect(w[13]).toBe(slots[13]!.original);
      expect(w[14]).toBe(slots[14]!.original);
    }
  });

  it('gives the odd extra slot a one about half the time', () => {
    let four = 0;
    for (let n = 0; n < 1000; n++) {
      const w = codeword(key, `label:r${n}`, 'bv1', slots);
      if (ones(w, range(0, 9)) === 4) four++;
    }
    expect(four).toBeGreaterThanOrEqual(400);
    expect(four).toBeLessThanOrEqual(600);
  });

  it('gives each slot a one in about half the codewords', () => {
    const counts = new Array<number>(slots.length).fill(0);
    for (let n = 0; n < 1000; n++) {
      const w = codeword(key, `label:s${n}`, 'bv1', slots);
      w.forEach((v, i) => {
        counts[i]! += v;
      });
    }
    for (const i of range(0, 13)) {
      expect(counts[i]).toBeGreaterThanOrEqual(400);
      expect(counts[i]).toBeLessThanOrEqual(600);
    }
  });

  it('lists only usable families', () => {
    const f = usableFamilies(slots);
    expect([...f.keys()].sort()).toEqual(['serial-comma', 'that']);
    expect(f.get('serial-comma')).toEqual([9, 10, 11, 12]);
  });
});

describe('candidateIdForLabel', () => {
  it('trims, collapses spaces and lowercases', () => {
    expect(candidateIdForLabel('  Board   Member 3 ')).toBe('label:board member 3');
  });
});

describe('codeword on the two-page demo document', () => {
  const memo = readFileSync(new URL('../../sim/fixtures/demo-memo.txt', import.meta.url), 'utf8');
  const memoSlots = findSlots(memo);
  const families = usableFamilies(memoSlots);

  it('balances each content half on its own, and the other families too', () => {
    expect([...families.keys()].sort()).toEqual(['comma', 'content-a', 'content-b', 'word']);
    for (let n = 0; n < 50; n++) {
      const w = codeword(key, `label:m${n}`, 'bv1', memoSlots);
      for (const [name, idx] of families) {
        const total = ones(w, idx);
        // Exactly half, or one more or fewer in a family with an odd number of slots.
        const expected = idx.length / 2;
        expect(Math.abs(total - expected), `${name} for candidate ${n}`).toBeLessThanOrEqual(0.5);
      }
    }
  });

  it('does not force the two content halves to match each other', () => {
    // Balanced per half, but the two halves are shuffled independently: their patterns differ.
    const a = families.get('content-a')!;
    const b = families.get('content-b')!;
    let differ = 0;
    for (let n = 0; n < 50; n++) {
      const w = codeword(key, `label:h${n}`, 'bv1', memoSlots);
      const pa = a.map((i) => w[i]!).join('');
      const pb = b.map((i) => w[i]!).join('');
      if (pa !== pb) differ++;
    }
    expect(differ).toBeGreaterThan(45);
  });
});

describe('redraw guard: a copy is never the original', () => {
  const memo = readFileSync(new URL('../../sim/fixtures/demo-memo.txt', import.meta.url), 'utf8');
  const memoSlots = findSlots(memo);

  /** The draw as it was before the guard, written out again here. */
  function oldCodeword(id: string, bv: string, sl: Slot[]): Uint8Array {
    const stream = codewordStream(key, id as never, bv);
    return drawCodeword(stream, sl, usableFamilies(sl));
  }
  const isOriginal = (c: Uint8Array, sl: Slot[]): boolean => c.every((v, i) => v === sl[i]!.original);

  it('leaves every codeword that was not the original byte-identical', () => {
    const small = make('that', 4, 0);
    for (const sl of [memoSlots, small, slots]) {
      for (let n = 0; n < 3000; n++) {
        const id = `label:person ${n}`;
        const old = oldCodeword(id, 'bv', sl);
        const now = codeword(key, id as never, 'bv', sl);
        if (!isOriginal(old, sl)) expect(Buffer.from(now).equals(Buffer.from(old))).toBe(true);
        else expect(isOriginal(now, sl)).toBe(false);
      }
    }
  });

  it('redraws when the first draw is the original, stays balanced, and is deterministic', () => {
    // One family of 4 whose original is balanced (1,1,0,0): 1 draw in 6 is the original.
    const sl = make('that', 4, 0).map((s, i) => ({ ...s, original: (i < 2 ? 1 : 0) as 0 | 1 }));
    const hits: string[] = [];
    for (let n = 0; n < 2000 && hits.length < 5; n++) {
      const id = `label:probe ${n}`;
      if (isOriginal(oldCodeword(id, 'bv', sl), sl)) hits.push(id);
    }
    expect(hits.length).toBe(5);
    for (const id of hits) {
      const c = codeword(key, id as never, 'bv', sl);
      expect(isOriginal(c, sl)).toBe(false);
      expect(ones(c, [0, 1, 2, 3])).toBe(2);
      expect(codeword(key, id as never, 'bv', sl)).toEqual(c);
    }
  });

  it('throws when there is no usable family (capacity refuses that text)', () => {
    const sl = make('that', 3, 0);
    expect(() => codeword(key, 'label:x', 'bv', sl)).toThrow(RangeError);
    expect(() => codeword(key, 'label:x', 'bv', [])).toThrow(RangeError);
  });
});

describe('nearCopies', () => {
  const sl = make('that', 6, 0);
  const cw = (...v: number[]): Uint8Array => Uint8Array.from(v);
  it('lists pairs that differ in within or fewer usable slots', () => {
    const m = new Map([
      ['label:a', cw(1, 1, 1, 0, 0, 0)],
      ['label:b', cw(1, 1, 0, 1, 0, 0)],
      ['label:c', cw(0, 0, 0, 1, 1, 1)],
    ] as const);
    expect(nearCopies(sl, m as never)).toEqual([{ a: 'label:a', b: 'label:b', differ: 2 }]);
    expect(nearCopies(sl, m as never, 1)).toEqual([]);
    expect(nearCopies(sl, m as never, 6).length).toBe(3);
  });
  it('counts only usable-family slots', () => {
    const mixed = [...make('that', 4, 0), ...make('x', 2, 4)];
    const m = new Map([
      ['label:a', cw(1, 1, 0, 0, 0, 0)],
      ['label:b', cw(1, 1, 0, 0, 1, 1)],
    ] as const);
    expect(nearCopies(mixed, m as never, 0)).toEqual([{ a: 'label:a', b: 'label:b', differ: 0 }]);
  });
});
