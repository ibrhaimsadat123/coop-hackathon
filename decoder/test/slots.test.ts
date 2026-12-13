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
    expect(s[0]).toMatchObject({ family: 'content-a', original: 0, forms: ['reviewed', 'examined'] });
    expect(s[1]).toMatchObject({ family: 'content-b', original: 1, forms: ['reviewed', 'examined'] });
  });

  it('finds the inflected content forms as separate rules', () => {
    const text = 'Counsel reviews the leases while finance is examining the ledger and reviewing covenants.';
    const s = findSlots(text);
    expect(s.map((x) => text.slice(x.start, x.end))).toEqual(['reviews', 'examining', 'reviewing']);
    expect(s.map((x) => x.family)).toEqual(['content-a', 'content-b', 'content-a']);
  });

  it('splits content slots into content-a and content-b by alternating in document order', () => {
    // Other families sit between the content slots: they must not shift the alternation.
    const text =
      'The team reviewed the file. However, staff examined the records in order to check it. ' +
      'Counsel assessed the terms, and we believe that the main risk is small. ' +
      'Finally, the additional information is further evidence.';
    const s = findSlots(text);
    const seen = s.map((x) => `${x.family}:${text.slice(x.start, x.end)}`);
    expect(seen).toEqual([
      'content-a:reviewed',
      'comma:However,',
      'content-b:examined',
      'word:in order to',
      'content-a:assessed',
      'comma:, and',
      'word:believe that',
      'content-b:main',
      'comma:Finally,',
      'content-a:additional',
      'content-b:further',
    ]);
    // Slot ids are in document order too, and no slot keeps the unsplit family name.
    expect(s.map((x) => x.id)).toEqual(s.map((_, i) => i));
    expect(s.some((x) => x.family === 'content')).toBe(false);
  });

  it('numbers the content halves from the slots kept, not from every match', () => {
    // The first "reviewed" is rejected by the lock ($5 is close by), so "examined" is the first content slot.
    const text = 'We reviewed $5 now. Later the team examined the file and the team reviewed the plan.';
    const s = findSlots(text);
    expect(s.map((x) => `${x.family}:${text.slice(x.start, x.end)}`)).toEqual([
      'content-a:examined',
      'content-b:reviewed',
    ]);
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
    expect(findSlots('We confirm that the thatched roofs are cheap.')).toHaveLength(1);
  });
});

describe('findSlots never proposes a swap inside quotation marks', () => {
  const words = (t: string): string[] => findSlots(t).map((s) => t.slice(s.start, s.end));

  it('word family: a that-slot inside straight double quotes is refused, the same slot outside is kept', () => {
    expect(words('He said "we believe that the plan is sound" yesterday.')).toEqual([]);
    expect(words('He said we believe that the plan is sound yesterday.')).toEqual(['believe that']);
  });

  it('comma family: ", and" and an opening "However," inside quotes are refused', () => {
    expect(words('She wrote "the work is done, and the team is happy" today.')).toEqual([]);
    expect(words('She wrote "However, it is done" today.')).toEqual([]);
    expect(words('The work is done, and the team is happy.')).toEqual([', and']);
  });

  it('content family: a content word inside quotes is refused', () => {
    expect(words('The memo called it "the main risk" for us.')).toEqual([]);
    expect(words('The memo called it the main risk for us.')).toEqual(['main']);
  });

  it('curly double quotes are quotes', () => {
    expect(words('He said \u201Cwe believe that the plan is sound\u201D yesterday.')).toEqual([]);
    expect(words('The memo called it \u201Cthe main risk\u201D for us.')).toEqual([]);
  });

  it('curly single quotes are quotes', () => {
    expect(words('The memo called it the \u2018main risk\u2019 for us.')).toEqual([]);
  });

  it('straight single quotes around words are quotes', () => {
    expect(words("The memo called it the 'main risk' for us.")).toEqual([]);
    expect(words("He said ('we believe that it works') twice.")).toEqual([]);
  });

  it('a slot just outside a closing quote still works', () => {
    expect(words('He said "stop" and we believe that the plan is sound.')).toEqual(['believe that']);
    expect(words('He said "stop." We believe that the plan is sound.')).toEqual(['believe that']);
    expect(words('He said "we agree", and then he left.')).toEqual([', and']);
  });

  it('an unclosed quote runs to the next blank line, then slots work again', () => {
    const t = 'He said "we believe that it is sound.\nWe note that it is fine.\n\nWe expect that it works.';
    expect(words(t)).toEqual(['expect that']);
  });

  it('an unclosed quote runs to the end of the text', () => {
    expect(words('He said "we believe that it is sound and the main risk is low.')).toEqual([]);
  });

  it('a quote does not span a blank line: a later quote mark does not close an earlier one', () => {
    const t = 'He said "we believe that it is sound.\n\nWe expect that it works.\n\nThen we note that it ends.';
    expect(words(t)).toEqual(['expect that', 'note that']);
  });

  it('apostrophes do not start a quote', () => {
    expect(words("We don't know, but we think that the plan is sound.")).toEqual(['think that']);
    expect(words("The patients' records show that the main risk is low.")).toEqual(['main']);
    expect(words("We don't know. The patients' records are in. We believe that it works.")).toEqual(['believe that']);
  });
});
