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
});
