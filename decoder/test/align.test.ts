import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { align } from '../src/align.js';
import { normalize } from '../src/normalize.js';
import { render } from '../src/render.js';
import { findSlots } from '../src/slots.js';

const memo = readFileSync(new URL('../../sim/fixtures/demo-memo.txt', import.meta.url), 'utf8');
const slots = findSlots(memo);

/** Small seeded generator, so the random codeword is the same on every run. */
function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(20261213);
/** Random state at every slot, not balanced: align must read any state. */
const cw = Uint8Array.from(slots, () => (rand() < 0.5 ? 0 : 1));
const copy = render(memo, slots, cw);
const expected = Array.from(cw);

/** A slot is "unique" if no other slot shares its raw 30+30 window. */
function uniqueSlots(): number[] {
  const keys = slots.map((s) => memo.slice(Math.max(0, s.start - 30), s.start) + '|' + memo.slice(s.end, s.end + 30));
  return keys.flatMap((k, i) => (keys.indexOf(k) === keys.lastIndexOf(k) ? [i] : []));
}

describe('normalize', () => {
  it('folds quotes, dashes, zero-width characters and whitespace', () => {
    expect(normalize('\u201CHi\u201D \u2018there\u2019 \u2013 a\u2014b')).toBe('"Hi" \'there\' - a-b');
    expect(normalize('a\u200Bb\u00A0c\n\n d')).toBe('ab c d');
  });

  it('removes a space before , . ; :', () => {
    expect(normalize('one , two . three ; four :')).toBe('one, two. three; four:');
  });

  it('applies NFKC', () => {
    expect(normalize('\uFB01nal')).toBe('final');
  });

  it('turns an empty string into an empty string', () => {
    expect(normalize('')).toBe('');
  });
});

describe('align', () => {
  it('has slots to read', () => {
    expect(slots.length).toBeGreaterThan(5);
  });

  it('reads a clean copy back on every slot with a unique context', () => {
    const obs = align(memo, slots, copy);
    expect(obs).toHaveLength(slots.length);
    const unique = uniqueSlots();
    expect(unique.length).toBeGreaterThan(0);
    for (const i of unique) expect(obs[i], `slot ${i}`).toBe(expected[i]);
  });

  it('never reads a wrong state on a clean copy', () => {
    const obs = align(memo, slots, copy);
    obs.forEach((o, i) => {
      if (o !== null) expect(o, `slot ${i}`).toBe(expected[i]);
    });
  });

  it('reads the original text as the original codeword', () => {
    const obs = align(memo, slots, memo);
    uniqueSlots().forEach((i) => expect(obs[i]).toBe(slots[i]!.original));
  });

  it('reads Gmail-style mangling the same as the clean copy', () => {
    const clean = align(memo, slots, copy);
    let n = 0;
    const mangled = copy
      .replace(/ /g, () => (++n % 7 === 0 ? '\n' : '\u00A0'))
      .replace(/'/g, '\u2019')
      .replace(/"/g, (m, off: number) => (off % 2 ? '\u201D' : '\u201C'));
    expect(mangled).not.toBe(copy);
    expect(align(memo, slots, mangled)).toEqual(clean);
  });

  it('reads Google Docs-style mangling (zero-width, dashes, curly quotes, tabs) the same', () => {
    const clean = align(memo, slots, copy);
    const mangled = copy
      .replace(/ the /g, ' \u200Bthe\u200B ')
      .replace(/\n\n/g, '\r\n\t\r\n')
      .replace(/'/g, '\u2018');
    expect(align(memo, slots, mangled)).toEqual(clean);
  });

  it('reads slots inside an excerpt and gives null for slots cut by either edge', () => {
    const from = 37;
    const to = copy.length - 50;
    const excerpt = copy.slice(from, to);
    const obs = align(memo, slots, excerpt);
    // The copy and the memo differ in length, so map slot spans through the render offsets.
    let delta = 0;
    const spans = slots.map((s, i) => {
      const len = render(memo, [s], Uint8Array.of(cw[i]!)).length - memo.length;
      const span = { start: s.start + delta, end: s.end + delta + len };
      delta += len;
      return span;
    });
    let inside = 0;
    slots.forEach((s, i) => {
      const { start, end } = spans[i]!;
      // Context is up to 30 characters either side; a slot is "inside" when its context is too.
      const ctxFrom = Math.max(0, start - 30 - 12);
      const ctxTo = Math.min(copy.length, end + 30 + 12);
      if (ctxFrom >= from && ctxTo <= to) {
        inside++;
        if (uniqueSlots().includes(i)) expect(obs[i], `inside slot ${i}`).toBe(expected[i]);
      }
      if (start < from && end > from) {
        expect(obs[i], `cut slot ${i}`).toBeNull();
      }
      if (start < to && end > to) {
        expect(obs[i], `cut slot ${i}`).toBeNull();
      }
      if (end <= from || start >= to) expect(obs[i], `outside slot ${i}`).toBeNull();
    });
    expect(inside).toBeGreaterThan(3);
  });

  it('reads nothing at the slots an excerpt cuts through, and reads the slots well inside', () => {
    // In the copy, where each slot sits.
    let delta = 0;
    const spans = slots.map((s, i) => {
      const len = render(memo, [s], Uint8Array.of(cw[i]!)).length - memo.length;
      const span = { start: s.start + delta, end: s.end + delta + len };
      delta += len;
      return span;
    });
    expect(spans.map((x) => copy.slice(x.start, x.end).length).every((n) => n > 0)).toBe(true);
    // Start inside slot 3 and stop inside slot 11.
    const from = spans[3]!.start + 1;
    const to = spans[11]!.end - 1;
    const obs = align(memo, slots, copy.slice(from, to));
    expect(obs[3]).toBeNull();
    expect(obs[11]).toBeNull();
    const unique = uniqueSlots();
    let read = 0;
    slots.forEach((_, i) => {
      if (i < 3 || i > 11) expect(obs[i], `outside slot ${i}`).toBeNull();
      else if (obs[i] !== null) {
        expect(obs[i], `slot ${i}`).toBe(expected[i]);
        read++;
      }
    });
    expect(read).toBeGreaterThan(3);
    for (const i of unique) {
      const { start, end } = spans[i]!;
      if (start - 45 >= from && end + 45 <= to) expect(obs[i], `inside slot ${i}`).toBe(expected[i]);
    }
  });

  it('gives null for a slot whose own text is cut by the paste edge', () => {
    const t = 'We met and agreed that the plan works, in order to close the deal quickly today.';
    const s = findSlots(t);
    const v = Uint8Array.from(s, () => 0);
    const c = render(t, s, v);
    const at = c.indexOf('in order to');
    // Cut "in order to" in the middle: leaves "der to close ..."
    const obs = align(t, s, c.slice(at + 6));
    const i = s.findIndex((x) => x.family === 'in-order-to');
    expect(obs[i]).toBeNull();
    // And cut right after the slot's last character: the right context is gone.
    const obs2 = align(t, s, c.slice(0, at + 'in order to'.length));
    expect(obs2[i]).toBeNull();
  });

  describe('duplicated text', () => {
    const sentence =
      'The finance team reconciled management accounts to the underlying sales ledger in order to assess the quality of reported earnings.';
    const i = slots.findIndex((s) => s.start >= memo.indexOf(sentence) && s.family === 'in-order-to');
    const sentenceInCopy = copy.slice(
      copy.indexOf('The finance team reconciled'),
      copy.indexOf('earnings.', copy.indexOf('The finance team reconciled')) + 'earnings.'.length,
    );

    it('finds the slot to test', () => {
      expect(i).toBeGreaterThanOrEqual(0);
    });

    it('is null for a slot inside the duplicated sentence when the two copies disagree', () => {
      const other = sentenceInCopy.replace(/in order to|(?<=ledger )to(?= assess)/i, (m) =>
        m.toLowerCase() === 'to' ? 'in order to' : 'to',
      );
      expect(other).not.toBe(sentenceInCopy);
      const pasted = copy.replace(sentenceInCopy, `${sentenceInCopy} ${other}`);
      const obs = align(memo, slots, pasted);
      expect(obs[i]).toBeNull();
    });

    it('reads normally when the two copies agree', () => {
      const pasted = copy.replace(sentenceInCopy, `${sentenceInCopy} ${sentenceInCopy}`);
      const obs = align(memo, slots, pasted);
      expect(obs[i]).toBe(expected[i]);
    });
  });

  it('reads a sentence-start "To close" as the short form', () => {
    const t = 'In order to close, we said that the plan works. Apples, pears, and figs.';
    const s = findSlots(t);
    const v = Uint8Array.from(s, (x) => x.original);
    expect(s[0]!.family).toBe('in-order-to');
    expect(align(t, s, render(t, s, v))[0]).toBe(0);
    v[0] = 1;
    const flipped = render(t, s, v);
    expect(flipped.startsWith('To close,')).toBe(true);
    expect(align(t, s, flipped)[0]).toBe(1);
    // A lower-case paste reads the same.
    expect(align(t, s, flipped.toLowerCase())[0]).toBe(1);
  });

  it('reads a slot next to another slot, whatever the neighbour says', () => {
    const t = 'Management said that the board expects to act, in order to close, and said that it will.';
    const s = findSlots(t);
    expect(s.length).toBeGreaterThanOrEqual(2);
    for (let mask = 0; mask < 1 << s.length; mask++) {
      const v = Uint8Array.from(s, (_, k) => (mask >> k) & 1);
      const obs = align(t, s, render(t, s, v));
      obs.forEach((o, k) => {
        if (o !== null) expect(o, `mask ${mask} slot ${k}`).toBe(v[k]);
      });
    }
  });

  it('gives all null for an empty paste', () => {
    const obs = align(memo, slots, '');
    expect(obs).toHaveLength(slots.length);
    expect(obs.every((o) => o === null)).toBe(true);
  });

  it('gives all null for whitespace-only and unrelated text', () => {
    expect(align(memo, slots, ' \n\t ').every((o) => o === null)).toBe(true);
    expect(align(memo, slots, 'The quick brown fox jumps over the lazy dog.').every((o) => o === null)).toBe(true);
  });

  it('does not crash with no slots', () => {
    expect(align('Nothing to swap here.', [], 'Nothing to swap here.')).toEqual([]);
    expect(align('', [], '')).toEqual([]);
  });
});
