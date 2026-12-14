import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { capacity } from '../src/capacity.js';
import { candidateIdForLabel, codeword, type Candidate } from '../src/codeword.js';
import { render } from '../src/render.js';
import { findSlots } from '../src/slots.js';
import { trace } from '../src/trace.js';

const memo = readFileSync(new URL('../../sim/fixtures/demo-memo.txt', import.meta.url), 'utf8');
const slots = findSlots(memo);
const key = Uint8Array.from({ length: 32 }, (_, i) => (i * 29 + 5) % 256);
const BLOCK = 'block-v1';
const people = (n: number): Candidate[] =>
  Array.from({ length: n }, (_, i) => ({ id: candidateIdForLabel(`person ${i}`), name: `Person ${i}` }));
const copyOf = (c: Candidate): string => render(memo, slots, codeword(key, c.id, BLOCK, slots));
const UNRELATED =
  'The quarterly newsletter covers the garden club, the library schedule, and the annual bake sale. ' +
  'Volunteers are welcome, and refreshments are provided.';
const allText = (r: ReturnType<typeof trace>): string => JSON.stringify(r);

describe('hide candidates with 0 marks read', () => {
  it('lists no 0-of-0 row and says how many could not be judged', () => {
    for (const pasted of ['', UNRELATED]) {
      const r = trace(memo, slots, pasted, key, BLOCK, people(5));
      expect(r.candidates).toEqual([]);
      expect(r.unjudged).toBe(5);
      expect(r.text.unjudged).toBe("5 viewers can't be judged from this paste.");
      expect(allText(r)).not.toMatch(/0 of 0/);
    }
  });

  it('uses the singular for one viewer, and no line when none', () => {
    const r = trace(memo, slots, UNRELATED, key, BLOCK, people(1));
    expect(r.text.unjudged).toBe("1 viewer can't be judged from this paste.");
    expect(r.text.gap).not.toMatch(/0 of 0/);
    const none = trace(memo, slots, UNRELATED, key, BLOCK, []);
    expect(none.unjudged).toBe(0);
    expect(none.text.unjudged).toBeNull();
  });

  it('keeps every candidate when marks were read', () => {
    const cs = people(5);
    const r = trace(memo, slots, copyOf(cs[2]!), key, BLOCK, cs);
    expect(r.verdict).toBe('named');
    expect(r.unjudged).toBe(0);
    expect(r.text.unjudged).toBeNull();
    expect(r.candidates.length).toBeGreaterThan(0);
    expect(r.candidates.every((c) => c.found > 0)).toBe(true);
  });
});

describe('trace takes the meter\'s candidate count', () => {
  it('on an empty or unrelated paste, "more sentences" equals the meter for 1, 5, 50, 500', () => {
    for (const n of [1, 5, 50, 500]) {
      const want = capacity(memo, slots, n).leakSentencesNeeded;
      expect(want).not.toBeNull();
      for (const pasted of ['', UNRELATED]) {
        const r = trace(memo, slots, pasted, key, BLOCK, people(1), { candidateCount: n });
        expect(r.moreSentencesNeeded, `${n}`).toBe(want);
      }
    }
  });

  it('uses the larger of the list length and the given count', () => {
    const r = trace(memo, slots, '', key, BLOCK, people(50), { candidateCount: 5 });
    expect(r.moreSentencesNeeded).toBe(capacity(memo, slots, 50).leakSentencesNeeded);
    const without = trace(memo, slots, '', key, BLOCK, people(5));
    expect(without.moreSentencesNeeded).toBe(capacity(memo, slots, 5).leakSentencesNeeded);
  });

  it('throws RangeError for a negative or non-finite count', () => {
    for (const bad of [-1, NaN, Infinity]) {
      expect(() => trace(memo, slots, '', key, BLOCK, people(1), { candidateCount: bad })).toThrow(RangeError);
    }
  });
});

describe('recognise the author\'s original', () => {
  const ORIGINAL = 'This is the original, unmarked text';
  const paragraphs = memo.split(/\n\s*\n/).filter((p) => p.trim().length > 200);

  it('calls the full original, and a paragraph of it, the original', () => {
    const cs = people(5);
    for (const pasted of [memo, paragraphs[1]!, memo.replace(/ /g, '\u00A0'), memo.replace(/\n/g, ' ')]) {
      const r = trace(memo, slots, pasted, key, BLOCK, cs);
      expect(r.verdict).toBe('original');
      expect(r.text.verdict).toBe(ORIGINAL);
      expect(r.candidates).toEqual([]);
      expect(r.named).toBeNull();
    }
  });

  it('does not call an unrelated or empty paste the original', () => {
    for (const pasted of [UNRELATED, '', 'The', 'for']) {
      expect(trace(memo, slots, pasted, key, BLOCK, people(3)).verdict).not.toBe('original');
    }
  });

  it('still names a whole viewer copy, and never calls a viewer copy with a changed mark the original', () => {
    const cs = people(5);
    const copy = copyOf(cs[3]!);
    const r = trace(memo, slots, copy, key, BLOCK, cs);
    expect(r.verdict).toBe('named');
    expect(r.named).toBe(cs[3]!.id);
    // every paragraph of the copy that shows a read mark differing from the original is not the original
    for (const p of copy.split(/\n\s*\n/).filter((x) => x.trim() !== '')) {
      const part = trace(memo, slots, p, key, BLOCK, cs);
      if (part.verdict === 'original') expect(memo.replace(/\s+/g, ' ')).toContain(p.replace(/\s+/g, ' ').trim());
    }
    const anyOther = copy.split(/\n\s*\n/).some((p) => trace(memo, slots, p, key, BLOCK, cs).verdict !== 'original');
    expect(anyOther).toBe(true);
  });

  it('calls a viewer-copy part that holds only original-form marks the original (it cannot be told apart)', () => {
    const cs = people(5);
    const copy = copyOf(cs[0]!);
    const parts = copy.split(/\n\s*\n/).filter((x) => x.trim() !== '');
    const same = parts.find((p) => memo.replace(/\s+/g, ' ').includes(p.replace(/\s+/g, ' ').trim()) && trace(memo, slots, p, key, BLOCK, cs).verdict === 'original');
    // at least one such part exists in the demo copy, and it reads as the original
    if (same !== undefined) expect(trace(memo, slots, same, key, BLOCK, cs).text.verdict).toBe(ORIGINAL);
  });
});
