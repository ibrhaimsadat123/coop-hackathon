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

describe('pinned codewords from before the redraw guard (commit 0aa31b9)', () => {
  // Taken by running codeword() from 0aa31b9 with key = 32 bytes of 7 and block version 'bv1'.
  const four = make('that', 4, 0).map((s, i) => ({ ...s, original: (i < 2 ? 1 : 0) as 0 | 1 })); // original 1100
  const bits = (c: Uint8Array): string => [...c].join('');

  it('keeps every codeword that was not the original exactly as it was', () => {
    const pinnedFour: Record<string, string> = {
      'label:pin 0': '1001',
      'label:pin 1': '0110',
      'label:pin 2': '0110',
      'label:pin 3': '0011',
    };
    for (const [id, want] of Object.entries(pinnedFour)) expect(bits(codeword(key, id as never, 'bv1', four))).toBe(want);
    const pinnedFifteen: Record<string, string> = {
      'label:pin 0': '110010100100110',
      'label:pin 1': '011100101011010',
      'label:pin 2': '100110010011010',
    };
    for (const [id, want] of Object.entries(pinnedFifteen)) expect(bits(codeword(key, id as never, 'bv1', slots))).toBe(want);
  });

  it('gives a different, balanced codeword where the old draw was the original (1100)', () => {
    // The old code returned 1100 for each of these. The redraw now gives these instead.
    const redrawn: Record<string, string> = {
      'label:pin 12': '1010',
      'label:pin 16': '1001',
      'label:pin 25': '0011',
      'label:pin 45': '0101',
    };
    for (const [id, want] of Object.entries(redrawn)) {
      const got = bits(codeword(key, id as never, 'bv1', four));
      expect(got).not.toBe('1100');
      expect(got).toBe(want);
      expect([...got].filter((v) => v === '1').length).toBe(2);
    }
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

  it('throws a RangeError when a codeword has the wrong length', () => {
    const m = new Map([
      ['label:a', cw(1, 1)],
      ['label:b', cw(1, 1, 0, 0, 0, 0)],
    ] as const);
    expect(() => nearCopies(sl, m as never, 0)).toThrow(RangeError);
    expect(() => nearCopies(sl, m as never, 0)).toThrow(/label:a.*2 values.*slots: 6/);
    expect(() => nearCopies(sl, new Map([['label:a', cw(1, 1, 0, 0, 0, 0, 0)]]) as never)).toThrow(RangeError);
  });
  it('throws a RangeError for a codeword value other than 0 or 1', () => {
    const four = make('that', 4, 0);
    const m = (w: number[]) => new Map([['label:a', cw(...w)], ['label:b', cw(1, 0, 0, 0)]] as const);
    expect(nearCopies(four, m([1, 0, 0, 0]) as never, 0)).toEqual([{ a: 'label:a', b: 'label:b', differ: 0 }]);
    expect(() => nearCopies(four, m([2, 0, 0, 0]) as never, 0)).toThrow(RangeError);
  });
  it('throws a RangeError for a bad within', () => {
    const m = new Map([['label:a', cw(1, 1, 0, 0, 0, 0)]] as const);
    for (const bad of [-1, 1.5, Number.NaN, Infinity, -Infinity]) {
      expect(() => nearCopies(sl, m as never, bad)).toThrow(RangeError);
    }
    expect(nearCopies(sl, m as never, 0)).toEqual([]);
  });
  it('gives exactly the pairs of a plain reference version on random inputs', () => {
    const reference = (
      sls: Slot[],
      words: Map<string, Uint8Array>,
      within: number,
    ): { a: string; b: string; differ: number }[] => {
      const usable = [...usableFamilies(sls).values()].flat();
      const ids = [...words.keys()];
      const out: { a: string; b: string; differ: number }[] = [];
      for (let x = 0; x < ids.length; x++) {
        for (let y = x + 1; y < ids.length; y++) {
          let differ = 0;
          for (const i of usable) if (words.get(ids[x]!)![i] !== words.get(ids[y]!)![i]) differ++;
          if (differ <= within) out.push({ a: ids[x]!, b: ids[y]!, differ });
        }
      }
      return out;
    };
    let seed = 12345;
    const rnd = (n: number): number => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed % n;
    };
    // Sizes around the 32-bit word boundary, with usable and unusable families mixed in.
    for (const total of [4, 5, 31, 32, 33, 64, 65, 100]) {
      const usableSlots = make('that', total - 2 > 4 ? total - 2 : total, 0);
      const unusable = total - 2 > 4 ? make('x', 2, total - 2) : [];
      for (let round = 0; round < 6; round++) {
        // Put the unusable slots after, before, or in the middle of the usable ones.
        const cut = [usableSlots.length, 0, Math.floor(usableSlots.length / 2)][round % 3]!;
        const sls = [...usableSlots.slice(0, cut), ...unusable, ...usableSlots.slice(cut)];
        const words = new Map<string, Uint8Array>();
        const base = Uint8Array.from({ length: sls.length }, () => rnd(2));
        const count = 2 + rnd(25);
        for (let k = 0; k < count; k++) {
          // Mostly near copies of the base, so small distances really occur; sometimes unrelated.
          const w = Uint8Array.from(base);
          const flips = rnd(5) === 0 ? sls.length : rnd(5);
          for (let f = 0; f < flips; f++) w[rnd(sls.length)] ^= 1;
          words.set(`label:r${k}`, w);
        }
        for (const within of [0, 1, 2, 3, 7, sls.length]) {
          expect(nearCopies(sls, words as never, within)).toEqual(reference(sls, words, within));
        }
      }
    }
  });
  it('handles no candidates and one candidate', () => {
    expect(nearCopies(sl, new Map())).toEqual([]);
    expect(nearCopies(sl, new Map([['label:a', cw(1, 1, 0, 0, 0, 0)]]) as never)).toEqual([]);
  });
});
