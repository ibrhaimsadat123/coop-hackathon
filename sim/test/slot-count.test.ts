import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { measureMemo } from '../src/slot-count.js';

describe('slot count on the two-page demo document', () => {
  const memo = readFileSync(new URL('../fixtures/demo-memo.txt', import.meta.url), 'utf8');
  const { families } = measureMemo(memo);

  it('lists the four families: word, content-a, content-b, comma', () => {
    expect(families.map((f) => f.family)).toEqual(['word', 'content-a', 'content-b', 'comma']);
  });

  it('splits the content slots into halves that differ by at most one', () => {
    const a = families.find((f) => f.family === 'content-a')!;
    const b = families.find((f) => f.family === 'content-b')!;
    expect(a.slots + b.slots).toBeGreaterThanOrEqual(22);
    expect(Math.abs(a.slots - b.slots)).toBeLessThanOrEqual(1);
  });
});
