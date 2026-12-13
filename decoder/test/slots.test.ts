import { describe, expect, it } from 'vitest';
import { findSlots } from '../src/slots.js';

const t = 'In order to close, we said that the plan works. Apples, pears, and figs.';

describe('findSlots', () => {
  it('finds the long forms in the sample text', () => {
    const s = findSlots(t);
    expect(s.map((x) => t.slice(x.start, x.end))).toEqual(['In order to', 'said that', ', and']);
    expect(s[0]).toMatchObject({ family: 'word', original: 0, capitalised: true });
    expect(s[1]).toMatchObject({ family: 'word', original: 0, capitalised: false });
    expect(s[2]).toMatchObject({ family: 'comma', original: 0, capitalised: false });
  });

  it('does not propose a slot next to a locked word', () => {
    expect(findSlots('We will not, and must not, sell.')).toEqual([]);
  });

  it('gives no slots for empty text', () => {
    expect(findSlots('')).toEqual([]);
  });

  it('keeps slots sorted, non-overlapping and numbered in order', () => {
    const text =
      'However, prior to the call, we agreed that it rains, apples, pears, and figs are fine. Finally, we left in order to rest.';
    const s = findSlots(text);
    expect(s.length).toBeGreaterThan(3);
    s.forEach((x, i) => {
      expect(x.id).toBe(i);
      expect(x.start).toBeLessThan(x.end);
      if (i > 0) expect(x.start).toBeGreaterThanOrEqual(s[i - 1]!.end);
    });
  });

  it('prefers the longer form when forms overlap', () => {
    const text = 'We left in order to rest.';
    const s = findSlots(text);
    expect(s.map((x) => text.slice(x.start, x.end))).toEqual(['in order to']);
  });

  it('never proposes bare "to" or "before"', () => {
    expect(findSlots('We left to rest before dawn.')).toEqual([]);
  });

  it('does not propose bare short forms the rule marks as not detectable', () => {
    expect(findSlots('She said the plan works, apples and figs.')).toEqual([]);
  });

  it('only treats intro words as slots at the start of a sentence', () => {
    expect(findSlots('Finally, we left.')).toHaveLength(1);
    expect(findSlots('Results. However we left.')).toHaveLength(1);
    expect(findSlots('We left, however, late.')).toEqual([]);
  });

  it('matches at word boundaries only', () => {
    expect(findSlots('The tomato and potato are ready.')).toEqual([]);
    expect(findSlots('Apples, pears, andiron.')).toEqual([]);
  });

  it('treats a lock three words away as touching but four as clear', () => {
    expect(findSlots('Pay $5 now red, and blue green pink.')).toHaveLength(0);
    expect(findSlots('Pay $5 now red blue, and green pink teal.')).toHaveLength(1);
  });

  it('treats a capitalised word mid-sentence as a locked name', () => {
    expect(findSlots('Send it to Acme Corp in order to settle.')).toEqual([]);
  });

  it('still proposes slots that start a sentence', () => {
    const text = 'In order to win, we left. However, we came back.';
    const s = findSlots(text);
    expect(s.map((x) => text.slice(x.start, x.end))).toEqual(['In order to', 'However,']);
  });

  it('a long form rejected by a nearby lock does not leave a short form behind', () => {
    expect(findSlots('We will go in order to rest.')).toEqual([]);
    expect(findSlots('However, we paid $5.')).toEqual([]);
  });

  it('finds content-word swaps in either form', () => {
    const text = 'The commercial team reviewed the backlog and the operations team examined the leases.';
    const s = findSlots(text);
    expect(s.map((x) => text.slice(x.start, x.end))).toEqual(['reviewed', 'examined']);
    expect(s[0]).toMatchObject({ family: 'content', original: 0, forms: ['reviewed', 'examined'] });
    expect(s[1]).toMatchObject({ family: 'content', original: 1, forms: ['reviewed', 'examined'] });
  });

  it('finds the inflected content forms as separate rules', () => {
    const text = 'Counsel reviews the leases while finance is examining the ledger and reviewing covenants.';
    const s = findSlots(text);
    expect(s.map((x) => text.slice(x.start, x.end))).toEqual(['reviews', 'examining', 'reviewing']);
    expect(s.every((x) => x.family === 'content')).toBe(true);
  });

  it('binds plans/intends to the word "to" so the noun "plans" is left alone', () => {
    const verb = 'The deal team plans to review the terms.';
    expect(findSlots(verb).map((x) => verb.slice(x.start, x.end))).toEqual(['plans to']);
    expect(findSlots('The plans for the integration are ready.')).toEqual([]);
  });

  it('keeps a content word out of a slot when a locked word is close by', () => {
    expect(findSlots('The main risk is $5 now.')).toEqual([]);
    expect(findSlots('The main risk is the supplier base.')).toHaveLength(1);
  });

  it('never proposes a "<verb> that" slot directly followed by "that"', () => {
    expect(findSlots('We confirm that that clause is final.')).toEqual([]);
    expect(findSlots('We confirm that   That clause is final.')).toEqual([]);
    expect(findSlots('We confirm that the clause is final.')).toHaveLength(1);
    expect(findSlots('We confirm that thatched roofs are cheap.')).toHaveLength(1);
  });
});
