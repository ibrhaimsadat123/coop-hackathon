import { describe, expect, it } from 'vitest';
import { render } from '../src/render.js';
import { findSlots } from '../src/slots.js';

const t = 'In order to close, we said that the plan works. Apples, pears, and figs.';
const slots = findSlots(t);
const orig = Uint8Array.from(slots.map((s) => s.original));

function strip(text: string, spans: [number, number][]): string {
  let out = '';
  let p = 0;
  for (const [a, b] of spans) {
    out += text.slice(p, a);
    p = b;
  }
  return out + text.slice(p);
}

describe('render', () => {
  it('reproduces the text for the original codeword', () => {
    expect(render(t, slots, orig)).toBe(t);
  });

  it('keeps the sentence-start capital', () => {
    const cw = Uint8Array.from(orig);
    cw[0] = 1;
    expect(render(t, slots, cw)).toBe('To close, we said that the plan works. Apples, pears, and figs.');
  });

  it('drops the serial comma', () => {
    const cw = Uint8Array.from(orig);
    cw[2] = 1;
    expect(render(t, slots, cw)).toBe('In order to close, we said that the plan works. Apples, pears and figs.');
  });

  it('changes nothing outside slots', () => {
    const cw = Uint8Array.from(orig, (v) => 1 - v);
    const out = render(t, slots, cw);
    // Re-find spans in output by rendering each replacement length.
    let delta = 0;
    const outSpans: [number, number][] = slots.map((s) => {
      const len = (s.capitalised ? s.forms[1].charAt(0).toUpperCase() + s.forms[1].slice(1) : s.forms[1]).length;
      const a = s.start + delta;
      delta += len - (s.end - s.start);
      return [a, a + len];
    });
    expect(strip(out, outSpans)).toBe(strip(t, slots.map((s) => [s.start, s.end] as [number, number])));
  });

  it('reproduces all-caps and title-case spans for the original codeword', () => {
    for (const txt of ['IN ORDER TO close, we met.', 'We met Prior To the call.', 'We met PRIOR TO the call.']) {
      const sl = findSlots(txt);
      expect(sl.length).toBeGreaterThan(0);
      expect(render(txt, sl, Uint8Array.from(sl.map((x) => x.original)))).toBe(txt);
    }
  });

  it('uppercases the whole replacement when an all-caps span is flipped', () => {
    const txt = 'IN ORDER TO close, we met.';
    const sl = findSlots(txt);
    const cw = Uint8Array.from(sl.map((x) => 1 - x.original));
    expect(render(txt, sl, cw).startsWith('TO close')).toBe(true);
  });

  describe('refuses a slot list that does not fit the text', () => {
    it('different text, same slots: throws instead of returning a garbled copy', () => {
      const other = 'A short text that is not the one the slots were made for.';
      expect(() => render(other, slots, Uint8Array.from(orig))).toThrow(RangeError);
    });

    it('a text of the same length whose spans are not the slots\' forms', () => {
      const edited = t.replace('In order to', 'Instead of');
      expect(edited).toHaveLength(t.length - 'In order to'.length + 'Instead of'.length);
      expect(() => render(edited, slots, Uint8Array.from(orig))).toThrow(/does not fit/);
      const shifted = ` ${t}`;
      expect(() => render(shifted, slots, Uint8Array.from(orig))).toThrow(RangeError);
    });

    it('slots out of order, overlapping, or out of bounds', () => {
      const [a, b] = [slots[0]!, slots[1]!];
      expect(() => render(t, [b, a], Uint8Array.of(0, 0))).toThrow(RangeError);
      expect(() => render(t, [a, { ...b, start: a.start + 1 }], Uint8Array.of(0, 0))).toThrow(RangeError);
      expect(() => render(t, [{ ...a, end: t.length + 5 }], Uint8Array.of(0))).toThrow(RangeError);
    });

    it('a codeword of the wrong length', () => {
      expect(() => render(t, slots, Uint8Array.of(0))).toThrow(/codeword/);
      expect(() => render(t, slots, new Uint8Array(slots.length + 1))).toThrow(RangeError);
    });

    it('accepts a span in either stored form and in any case', () => {
      const shouty = 'IN ORDER TO close, we agreed. Apples, pears, and figs. We said that it works.';
      const s2 = findSlots(shouty);
      expect(s2.length).toBeGreaterThan(0);
      expect(render(shouty, s2, Uint8Array.from(s2.map((x) => x.original)))).toBe(shouty);
    });
  });
});
