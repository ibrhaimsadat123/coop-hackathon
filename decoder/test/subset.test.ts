import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { align } from '../src/align.js';
import { usableFamilies } from '../src/codeword.js';
import { capacity, codeword, findSlots, render, trace } from '../src/index.js';
import type { Candidate, Slot } from '../src/index.js';

/**
 * The author may untick any slot. The approved list (each slot with the family it was given) is
 * stored and passed back unchanged, so every function must work on any subset of what findSlots
 * proposed, and dropping a slot must not move any other slot between families.
 */
const memo = readFileSync(new URL('../../sim/fixtures/demo-memo.txt', import.meta.url), 'utf8');
const all = findSlots(memo);
const key = Uint8Array.from({ length: 32 }, (_, i) => (i * 29 + 5) % 256);
const BLOCK = 'bv-subset';
const candidates: Candidate[] = ['a', 'b', 'c', 'd', 'e'].map((x) => ({ id: `label:board ${x}`, name: `Board ${x.toUpperCase()}` }));
const leaker = candidates[3]!;

/** A codeword for the full list: the subset's marks, and the author's own wording for every dropped slot. */
const expandTo = (subset: Slot[], cw: Uint8Array, full: Slot[]): Uint8Array => {
  const at = new Map(subset.map((s, k) => [s.id, cw[k]!]));
  return Uint8Array.from(full, (s) => at.get(s.id) ?? s.original);
};

const without = (drop: Iterable<number>): Slot[] => {
  const gone = new Set(drop);
  return all.filter((_, i) => !gone.has(i));
};

/** Render the leaker's copy from the subset, then align and trace it. */
function leakOf(subset: Slot[], pasted?: string) {
  const cw = codeword(key, leaker.id, BLOCK, subset);
  const copy = pasted ?? render(memo, subset, cw);
  return { cw, copy, read: align(memo, subset, copy), result: trace(memo, subset, copy, key, BLOCK, candidates) };
}

describe('unticked slots', () => {
  it('the memo has slots in every family to drop from', () => {
    const fams = usableFamilies(all);
    expect([...fams.keys()].sort()).toEqual(['comma', 'content-a', 'content-b', 'word']);
    for (const idx of fams.values()) expect(idx.length).toBeGreaterThanOrEqual(11);
  });

  it('dropping a slot leaves every other slot exactly as stored, family included', () => {
    const contentA = all.findIndex((s) => s.family === 'content-a');
    const subset = without([contentA]);
    expect(subset).toHaveLength(all.length - 1);
    expect(subset).toEqual(all.filter((_, i) => i !== contentA));
    // the other content slots keep content-a / content-b: nothing slides along to fill the gap
    expect(subset.filter((s) => s.family === 'content-b')).toEqual(all.filter((s) => s.family === 'content-b'));
  });

  it('dropping any single slot, one at a time: render, align and trace still name the leaker', () => {
    for (let i = 0; i < all.length; i++) {
      const subset = without([i]);
      const { cw, copy, read, result } = leakOf(subset);
      // the dropped slot's span keeps the author's own wording: the copy is exactly the full list
      // rendered with the dropped slot pinned to what the author wrote
      const expanded = expandTo(subset, cw, all);
      expect(copy, `slot ${i}`).toBe(render(memo, all, expanded));
      // the comparison would catch a copy that had marked the dropped slot
      const marked = Uint8Array.from(expanded);
      marked[i] = (1 - all[i]!.original) as 0 | 1;
      expect(render(memo, all, marked), `slot ${i}`).not.toBe(copy);
      // and each family of the subset is still balanced
      for (const idxs of usableFamilies(subset).values()) {
        const ones = idxs.filter((k) => cw[k] === 1).length;
        expect([Math.floor(idxs.length / 2), Math.ceil(idxs.length / 2)], `slot ${i}`).toContain(ones);
      }
      // every slot align can read comes back as the codeword says
      read.forEach((v, k) => {
        if (v !== null) expect(v, `slot ${i}, position ${k}`).toBe(cw[k]);
      });
      expect(result.verdict, `slot ${i}`).toBe('named');
      expect(result.named, `slot ${i}`).toBe(leaker.id);
      expect(result.text.verdict, `slot ${i}`).toContain(leaker.name);
    }
  });

  it('dropping several at once, content slots included, shifts nothing', () => {
    const idx = (family: string, n: number): number[] =>
      all.flatMap((s, i) => (s.family === family ? [i] : [])).filter((_, k) => k % 4 === n);
    const drop = [...idx('content-a', 1), ...idx('content-b', 2), ...idx('word', 3), ...idx('comma', 0)];
    expect(drop.length).toBeGreaterThanOrEqual(10);
    const subset = without(drop);
    const { cw, copy, read, result } = leakOf(subset);
    read.forEach((v, k) => {
      if (v !== null) expect(v, `position ${k}`).toBe(cw[k]);
    });
    expect(copy).toBe(render(memo, all, expandTo(subset, cw, all)));
    // no dropped slot was marked: marking any one of them would change the copy
    const expanded = expandTo(subset, cw, all);
    for (const i of drop) {
      const marked = Uint8Array.from(expanded);
      marked[i] = (1 - all[i]!.original) as 0 | 1;
      expect(render(memo, all, marked), `slot ${i}`).not.toBe(copy);
    }
    expect(result.named).toBe(leaker.id);
    // the codeword is balanced in the families the author kept
    for (const idxs of usableFamilies(subset).values()) {
      const ones = idxs.filter((i) => cw[i] === 1).length;
      expect([Math.floor(idxs.length / 2), Math.ceil(idxs.length / 2)]).toContain(ones);
    }
  });

  it('the full list is just the biggest subset and names the leaker too', () => {
    const { result } = leakOf(all);
    expect(result.named).toBe(leaker.id);
  });

  it('a family cut to 3 slots is set aside as tiny; the others still name the leaker', () => {
    const comma = all.flatMap((s, i) => (s.family === 'comma' ? [i] : []));
    const subset = without(comma.slice(3));
    expect(subset.filter((s) => s.family === 'comma')).toHaveLength(3);
    expect(usableFamilies(subset).has('comma')).toBe(false);
    const { cw, copy, result } = leakOf(subset);
    // the three left-over comma slots keep the author's wording in every copy
    subset.forEach((s, k) => {
      if (s.family === 'comma') expect(cw[k], `slot ${s.id}`).toBe(s.original);
    });
    expect(copy).toBe(render(memo, all, expandTo(subset, cw, all)));
    expect(result.named).toBe(leaker.id);
    expect(result.slots.total).toBe(subset.length - 3);
  });

  it('every candidate of the subset can be traced from their own copy', () => {
    const subset = without([2, 9, 17, 30, 41]);
    for (const c of candidates) {
      const copy = render(memo, subset, codeword(key, c.id, BLOCK, subset));
      const r = trace(memo, subset, copy, key, BLOCK, candidates);
      expect(r.named, c.name).toBe(c.id);
    }
  });

  it('capacity reads the same subset, and counts fewer marks than the full list', () => {
    const subset = without([2, 9, 17, 30, 41]);
    const full = capacity(memo, all, 5);
    const less = capacity(memo, subset, 5);
    expect(less.usableMarks).toBeLessThan(full.usableMarks);
    expect(less.text.meter).toMatch(/^\d+ marks, tells apart [\d,]+ copies at 1 in 100,000, a leak needs about \d+ sentences$/);
  });

  it('copies made from different subsets are different copies: the stored list is what ties them together', () => {
    const subset = without([2, 9]);
    const full = render(memo, all, codeword(key, leaker.id, BLOCK, all));
    const part = render(memo, subset, codeword(key, leaker.id, BLOCK, subset));
    expect(part).not.toBe(full);
  });
});
