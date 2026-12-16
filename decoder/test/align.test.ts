import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { align } from '../src/align.js';
import { normalize } from '../src/normalize.js';
import { render } from '../src/render.js';
import { findSlots } from '../src/slots.js';
import type { Slot } from '../src/types.js';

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

// Families are word, content-a, content-b and comma now, so a test picks a slot by its rule (its forms), not by family.
const isInOrderTo = (x: Slot): boolean => x.forms[0] === 'in order to';
const isThat = (x: Slot): boolean => x.forms[0] === `${x.forms[1]} that`;
// A slot that can end the text: "that" is refused at the end of a text (#28), "intends to" is not.
const isIntends = (x: Slot): boolean => x.forms[1] === 'intends to';
const isIntro = (x: Slot): boolean => x.family === 'comma' && x.forms[0] === `${x.forms[1]},`;
const isSerial = (x: Slot): boolean => x.forms[0] === ', and';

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

  it('reads every slot of the memo on a clean copy, "Currently," included (#66)', () => {
    const nulls = align(memo, slots, memo).flatMap((o, i) => (o === null ? [i] : []));
    expect(nulls).toEqual([]);
    const i = slots.findIndex((s) => isIntro(s) && memo.slice(s.start, s.end) === 'Currently,');
    expect(i).toBeGreaterThanOrEqual(0);
    expect(align(memo, slots, copy)[i]).toBe(expected[i]);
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
    const i = s.findIndex(isInOrderTo);
    expect(obs[i]).toBeNull();
    // And cut right after the slot's last character: the right context is gone.
    const obs2 = align(t, s, c.slice(0, at + 'in order to'.length));
    expect(obs2[i]).toBeNull();
  });

  describe('duplicated text', () => {
    const sentence =
      'The finance team reconciled management accounts to the underlying sales ledger in order to assess the quality of reported earnings.';
    const i = slots.findIndex((s) => s.start >= memo.indexOf(sentence) && isInOrderTo(s));
    const sentenceInCopy = copy.slice(
      copy.indexOf('The finance team reconciled'),
      copy.indexOf('earnings.', copy.indexOf('The finance team reconciled')) + 'earnings.'.length,
    );

    it('finds the slot to test', () => {
      expect(i).toBeGreaterThanOrEqual(0);
    });

    it('is null for a slot inside the duplicated sentence when the two copies disagree', () => {
      const other = sentenceInCopy.replace(/in order to|(?<=ledger )to(?= (?:assess|evaluate))/i, (m) =>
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
    expect(isInOrderTo(s[0]!)).toBe(true);
    expect(align(t, s, render(t, s, v))[0]).toBe(0);
    v[0] = 1;
    const flipped = render(t, s, v);
    expect(flipped.startsWith('To close,')).toBe(true);
    expect(align(t, s, flipped)[0]).toBe(1);
    // A lower-case "to close" at the very start could be a cut of "in order to close": missing, not 1.
    expect(align(t, s, flipped.toLowerCase())[0]).toBeNull();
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

/** Fix round 1: every case here used to return a definite 0 or 1 where the right answer was the other value or null. */
describe('align: never misreads an edge, repeated or duplicated context', () => {
  const orig = (t: string) => {
    const sl = findSlots(t);
    return { sl, cw: Uint8Array.from(sl, (x) => x.original) };
  };

  describe('a slot at the start or end of the document (review I1, Gemini 5 and 8)', () => {
    const t = 'In order to close the deal quickly, we agreed on terms. The board met later in the day.';
    const { sl } = orig(t);

    it('reads the full text and the capitalised short form', () => {
      expect(isInOrderTo(sl[0]!)).toBe(true);
      expect(align(t, sl, t)[0]).toBe(0);
      expect(align(t, sl, t.replace('In order to', 'To'))[0]).toBe(1);
    });

    it.each(['order to close', 'er to close', 'to close', 'n order to close', 'ln order to close'])(
      'reads null when the paste starts at "%s"',
      (start) => {
        const pasted = t.slice(t.indexOf('close')).replace(/^close/, start);
        expect(align(t, sl, pasted)[0]).toBeNull();
      },
    );

    it('reads null at the end of the document when the paste is cut before "to"', () => {
      const e = 'The deal closed late. We agreed on terms and the board intends to';
      const es = findSlots(e);
      expect(es.some(isIntends)).toBe(true);
      expect(align(e, es, e)[es.length - 1]).toBe(1);
      expect(align(e, es, e.replace(/ to$/, ''))[es.length - 1]).toBeNull();
      expect(align(e, es, 'The deal closed late. We agreed on terms and the board intends t')[es.length - 1]).toBeNull();
    });

    describe('Gemini 5, exact inputs', () => {
      const g = 'In order to close the deal quickly, we met with the board.';
      const gs = findSlots(g);
      it.each([
        ['I read as l (OCR)', 'ln order to close the deal quickly, we met with the board.'],
        ['cut in a word', 'n order to close the deal quickly, we met with the board.'],
        ['cut before "order"', 'rder to close the deal quickly, we met with the board.'],
        ['cut before "to"', 'to close the deal quickly, we met with the board.'],
        ['Gmail quote wrap', '> In order\n> to close the deal quickly, we met with the board.'],
        ['line-end hyphenation', 'In or-\nder to close the deal quickly, we met with the board.'],
        ['soft hyphen and newline', 'In or\u00AD\nder to close the deal quickly, we met with the board.'],
      ])('%s reads null', (_n, pasted) => {
        expect(gs).toHaveLength(1);
        expect(align(g, gs, pasted)[0]).toBeNull();
      });
      it('the clean text still reads 0', () => {
        expect(align(g, gs, g)[0]).toBe(0);
      });
    });

    describe('Gemini 8, exact inputs', () => {
      // The same shape as "confirmed that", with a slot that may end the text ("that" may not, see #28).
      it('"The board intends to" cut to "The board intends t"', () => {
        const g = 'The board intends to';
        const gs = findSlots(g);
        expect(gs).toHaveLength(1);
        expect(align(g, gs, g)[0]).toBe(1);
        expect(align(g, gs, 'The board intends t')[0]).toBeNull();
        expect(align(g, gs, 'The board intends')[0]).toBeNull();
      });
      it('"However," cut to "However"', () => {
        const g = 'However,';
        const gs = findSlots(g);
        expect(gs).toHaveLength(1);
        expect(align(g, gs, 'However')[0]).toBeNull();
      });
    });

    it('a document too short to give 8 characters of context reads null', () => {
      const short = 'We said that it works.';
      const ss = findSlots(short);
      expect(ss.length).toBeGreaterThan(0);
      expect(align(short, ss, short).every((o) => o === null)).toBe(true);
    });
  });

  describe('a context that is not unique in the original (review I2, Gemini 4)', () => {
    const S =
      'The finance team reconciled management accounts to the underlying sales ledger in order to judge the quality of reported earnings.';
    it('review I2: the same sentence twice, only one of them pasted', () => {
      const t = `${S} Other filler text goes here for a while. ${S}`;
      const sl = findSlots(t);
      expect(sl).toHaveLength(2);
      const copy = render(t, sl, Uint8Array.of(1, 0));
      expect(align(t, sl, copy)).toEqual([null, null]);
      const second = copy.slice(copy.lastIndexOf('The finance'));
      expect(align(t, sl, second)).toEqual([null, null]);
      expect(align(t, sl, copy.slice(0, copy.indexOf('Other')))).toEqual([null, null]);
    });

    it('Gemini 4A: two slots with the same 30+30 context, only paragraph 1 pasted', () => {
      const p1 = 'In Q1, the audit team checked records in order to verify compliance with policy. Revenue rose.';
      const p2 = 'In Q2, the audit team checked records in order to verify compliance with policy. Costs fell.';
      const t = `${p1}\n\n${p2}`;
      const sl = findSlots(t);
      expect(sl).toHaveLength(2);
      const obs = align(t, sl, p1);
      expect(obs[1]).toBeNull();
      expect(obs).toEqual([null, null]);
    });

    it('Gemini 4B: one slot and one non-slot short form, only the short one pasted', () => {
      const p1 = 'In Q1, the audit team checked records in order to verify compliance with policy.';
      const p2 = 'In Q2, the audit team checked records to verify compliance with policy.';
      const t = `${p1}\n\n${p2}`;
      const sl = findSlots(t);
      expect(sl).toHaveLength(1);
      expect(align(t, sl, p2)).toEqual([null]);
    });

    it('a unique context still reads (the memo)', () => {
      const obs = align(memo, slots, copy);
      expect(obs.filter((o) => o !== null).length).toBeGreaterThan(slots.length / 2);
    });
  });

  describe('a duplicate with the other form whose long context spans a sentence edge (Gemini 2)', () => {
    const A = 'The committee reviewed the proposal and found the approach sound.';
    const B = 'However, the staff report raised several concerns about delivery.';
    const Bn = 'However the staff report raised several concerns about delivery.';
    const C = 'We believe that the schedule is realistic given current resources.';
    const t = `${A} ${B} ${C}`;
    const sl = findSlots(t);
    const at = sl.findIndex(isIntro);

    it('finds the slots', () => {
      expect(at).toBeGreaterThanOrEqual(0);
      expect(sl.some(isThat)).toBe(true);
    });

    it('sentence 2 pasted twice with both forms reads null', () => {
      expect(align(t, sl, `${A} ${B} ${Bn} ${C}`)[at]).toBeNull();
      expect(align(t, sl, `${A} ${Bn} ${B} ${C}`)[at]).toBeNull();
    });

    it('the same sentence pasted twice with the same form still reads', () => {
      expect(align(t, sl, `${A} ${B} ${B} ${C}`)[at]).toBe(0);
    });

    it('serial comma near the end of a sentence (the mirror case)', () => {
      const W = 'The warehouse holds tools, filters, gaskets, and spare cables.';
      const Wn = 'The warehouse holds tools, filters, gaskets and spare cables.';
      const u = `Staff checked the dock before noon. ${W} Drivers loaded the trucks quickly.`;
      const us = findSlots(u);
      const sc = us.findIndex(isSerial);
      expect(sc).toBeGreaterThanOrEqual(0);
      const pre = 'Staff checked the dock before noon. ';
      const post = ' Drivers loaded the trucks quickly.';
      expect(align(u, us, `${pre}${W} ${Wn}${post}`)[sc]).toBeNull();
      expect(align(u, us, `${pre}${Wn} ${W}${post}`)[sc]).toBeNull();
      expect(align(u, us, `${pre}${W}${post}`)[sc]).toBe(0);
    });

    it('a short context that repeats in the original always reads null, even when the long context is unique', () => {
      const x1 = 'The quarterly review of the board said that the budget works well enough.';
      const x2 = 'An unrelated annual review of the board said that the budget works well enough.';
      const xt = `${x1} ${x2}`;
      const xs = findSlots(xt);
      expect(xs).toHaveLength(2);
      const mixed = render(xt, xs, Uint8Array.of(0, 1));
      expect(align(xt, xs, mixed)).toEqual([null, null]);
    });

    describe('the same sentence twice in the original, a paste of two copies with different forms (fix round 2)', () => {
      const S = 'However, the staff report raised several concerns about delivery.';
      const t = `The committee found the approach sound. ${S} The crew finished the repair work on time. ${S} Then it ended.`;
      const sl = findSlots(t);
      const hs = sl.map((x, i) => (isIntro(x) && t.slice(x.start, x.end).startsWith('However') ? i : -1)).filter((i) => i >= 0);

      it('has two However slots whose long context is different and whose short context is the same', () => {
        expect(hs).toHaveLength(2);
      });

      it('copy 1 plus the tail of copy 2 (cut at its first sentence S) gives null at both slots', () => {
        const c1 = render(t, sl, Uint8Array.from(sl, (x) => (isIntro(x) ? 0 : x.original)));
        const c2 = render(t, sl, Uint8Array.from(sl, (x) => (isIntro(x) ? 1 : x.original)));
        const pasted = `${c1} ${c2.slice(c2.indexOf('However the staff'))}`;
        const obs = align(t, sl, pasted);
        for (const i of hs) expect(obs[i], `slot ${i}`).toBeNull();
      });

      it('one copy with a chunk repeated so that the second S follows the first sentence gives null, never the second slot\'s state', () => {
        const states = Uint8Array.from(sl, (x) => (isIntro(x) ? (x.start === sl[hs[0]!]!.start ? 0 : 1) : x.original));
        const c = render(t, sl, states);
        expect(c).toContain('However, the staff');
        expect(c).toContain('However the staff');
        const pasted = `${c.slice(0, c.indexOf('sound.') + 6)} ${c.slice(c.indexOf('However the staff'))}`;
        const obs = align(t, sl, pasted);
        expect(obs[hs[0]!]).toBeNull();
        expect(obs[hs[1]!]).toBeNull();
      });

      it('the same two copies, both whole, give null at both slots', () => {
        const c1 = render(t, sl, Uint8Array.from(sl, (x) => (isIntro(x) ? 0 : x.original)));
        const c2 = render(t, sl, Uint8Array.from(sl, (x) => (isIntro(x) ? 1 : x.original)));
        for (const i of hs) expect(align(t, sl, `${c1} ${c2}`)[i], `slot ${i}`).toBeNull();
      });

      it('a first or last slot anchored with ^ or $ reads null when the whole document is pasted twice with different forms', () => {
        const d = 'In order to close the deal quickly, we agreed on terms. The board met later in the day, and the board also intends to';
        const ds = findSlots(d);
        const first = ds.findIndex(isInOrderTo);
        const last = ds.length - 1;
        expect(isIntends(ds[last]!)).toBe(true);
        const c0 = render(d, ds, Uint8Array.from(ds, () => 0));
        const c1 = render(d, ds, Uint8Array.from(ds, () => 1));
        // The third paste cuts the first copy inside "plans to", which is no reading at all, so the
        // whole second copy decides the last slot: 1 (the all-1 copy).
        const cases: Array<[string, number | null]> = [
          [`${c0} ${c1}`, null],
          [`${c1} ${c0}`, null],
          [`${c0.slice(0, -5)} ${c1}`, 1],
        ];
        for (const [pasted, lastState] of cases) {
          const obs = align(d, ds, pasted);
          expect(obs[first], pasted).toBeNull();
          expect(obs[last], pasted).toBe(lastState);
        }
      });
    });

    it('never reads a wrong state from a document that repeats a block (seeded random cuts and duplicates)', () => {
      const B =
        'The committee reviewed the proposal and found the approach sound. However, the staff report raised several concerns about delivery. We believe that the schedule is realistic given current resources. The crew met daily in order to track progress against the plan. Meanwhile, the carrier is repairing its loading dock.';
      const r = mulberry32(7);
      let reads = 0;
      for (const t of [`${B} ${B}`, `${B}\n\n${B}\n\n${B}`, `${B.slice(0, 120)} ${B}`]) {
        const ts = findSlots(t);
        for (let n = 0; n < 400; n++) {
          const v = Uint8Array.from(ts, () => (r() < 0.5 ? 0 : 1));
          let p = render(t, ts, v);
          const a = Math.floor(r() * p.length * 0.5);
          const b = p.length - Math.floor(r() * p.length * 0.5);
          p = p.slice(a, b);
          if (r() < 0.5) {
            const k = Math.floor(r() * p.length);
            p = `${p} ${p.slice(k)}`; // a chunk of the same copy repeated
          }
          align(t, ts, p).forEach((o, i) => {
            if (o === null) return;
            reads++;
            expect(o, `text ${t.length}, case ${n}, slot ${i}`).toBe(v[i]);
          });
        }
      }
      expect(reads).toBeGreaterThanOrEqual(0);
    });
  });

  describe('"<verb> that" followed by "that" (Gemini 7)', () => {
    // slots.ts no longer proposes a "believe that" slot in front of "that", so align's own guard (the second
    // line of defence) is tested with a slot built by hand, as if an older or other slot finder had made it.
    const g = 'We believe that that schedule is realistic given current resources.';
    const believe = (text: string): Slot => {
      const start = text.indexOf('believe that');
      return {
        id: 0,
        start,
        end: start + 'believe that'.length,
        family: 'word',
        forms: ['believe that', 'believe'],
        original: 0,
        capitalised: false,
      };
    };

    it('slots.ts does not propose the slot at all', () => {
      expect(findSlots(g).some(isThat)).toBe(false);
    });

    it('Gemini 7, exact input: the slot reads null', () => {
      const gs = [believe(g)];
      expect(align(g, gs, 'We believe that schedule is realistic given current resources.')[0]).toBeNull();
      expect(align(g, gs, g)[0]).toBeNull();
    });

    it('also in the middle of a text', () => {
      const t = `The committee reviewed the proposal and found the approach sound. ${g}`;
      const ts = [believe(t)];
      const edited = t.replace('believe that that schedule', 'believe that schedule');
      expect(align(t, ts, edited)[0]).toBeNull();
      expect(align(t, ts, t)[0]).toBeNull();
    });

    it('the guard looks at the slot, not a family name: a "that" slot in any family is guarded', () => {
      const gs = [{ ...believe(g), family: 'whatever' }];
      expect(align(g, gs, g)[0]).toBeNull();
    });

    it('a "<verb> that" slot not followed by "that" still reads', () => {
      const t = 'The committee reviewed the proposal and found the approach sound. We believe that the schedule is realistic given current resources.';
      const ts = [believe(t)];
      expect(align(t, ts, t)[0]).toBe(0);
      expect(align(t, ts, t.replace('believe that the', 'believe the'))[0]).toBe(1);
    });
  });

  describe('Private Use characters in the original (Gemini 9)', () => {
    it('Gemini 9, exact input: reads null, never 1', () => {
      const g = '\uE001 In order to close the deal quickly, we met.';
      const gs = findSlots(g);
      expect(align(g, gs, '\u2022 ln order to close the deal quickly, we met.')).not.toContain(1);
    });

    it('in the middle of a text, the slot still reads and a changed bullet does not', () => {
      const t = 'We reviewed the plan carefully. \uE000\uE001 In order to close the deal quickly, we met with the board.';
      const ts = findSlots(t);
      const i = ts.findIndex(isInOrderTo);
      expect(i).toBeGreaterThanOrEqual(0);
      expect(align(t, ts, t)[i]).toBe(0);
      expect(align(t, ts, t.replace('\uE000\uE001', '\u2022'))[i]).toBeNull();
      const flipped = render(t, ts, Uint8Array.from(ts, () => 1));
      expect(align(t, ts, flipped)[i]).toBe(1);
    });
  });
});

describe('align: a context that starts at a neighbouring ", and" slot (#66)', () => {
  const para = 'We share supplier contracts, and shared systems. Currently, the target runs a small team.';

  it('reads the comma slot after a ", and" slot, in every state of both', () => {
    const s = findSlots(para);
    const serial = s.findIndex(isSerial);
    const intro = s.findIndex((x) => isIntro(x));
    expect(serial).toBeGreaterThanOrEqual(0);
    expect(intro).toBeGreaterThan(serial);
    for (let mask = 0; mask < 1 << s.length; mask++) {
      const v = Uint8Array.from(s, (_, k) => (mask >> k) & 1);
      const obs = align(para, s, render(para, s, v));
      expect(obs[intro], `mask ${mask}`).toBe(v[intro]);
    }
  });

  it('still refuses a context that really is repeated, ", and" slots included', () => {
    const t = `${para} ${para}`;
    const s = findSlots(t);
    expect(s.filter(isSerial)).toHaveLength(2);
    const obs = align(t, s, t);
    s.forEach((x, k) => {
      if (isSerial(x) || (isIntro(x) && t.slice(x.start, x.end) === 'Currently,')) expect(obs[k], `slot ${k}`).toBeNull();
    });
  });

  it('refuses two real ", and" places that share their whole context', () => {
    const t = 'Red, green, and blue paint is used. Red, green, and blue paint is used.';
    const s = findSlots(t);
    const serial = s.map((x, k) => (isSerial(x) ? k : -1)).filter((k) => k >= 0);
    expect(serial).toHaveLength(2);
    const obs = align(t, s, t);
    for (const k of serial) expect(obs[k]).toBeNull();
  });
});
