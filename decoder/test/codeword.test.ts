import { describe, expect, it } from 'vitest';
import { codeword, candidateIdForLabel, usableFamilies } from '../src/codeword.js';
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
