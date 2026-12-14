import { describe, expect, it } from 'vitest';
import { findSlots, quotedRanges } from '../src/slots.js';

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

describe('quotedRanges', () => {
  const q = (t: string): string[] => quotedRanges(t).map(([a, b]) => t.slice(a, b));

  it('finds each kind of quote, marks included', () => {
    expect(q('a "b c" d')).toEqual(['"b c"']);
    expect(q('a \u201Cb c\u201D d')).toEqual(['\u201Cb c\u201D']);
    expect(q('a \u2018b c\u2019 d')).toEqual(['\u2018b c\u2019']);
    expect(q("a 'b c' d")).toEqual(["'b c'"]);
    expect(q('say "one" and "two"')).toEqual(['"one"', '"two"']);
  });

  it('does not start a quote at an apostrophe', () => {
    expect(q("We don't know the patients' records.")).toEqual([]);
    expect(q("We worked 'til late, 'cause 'em and 'tis the '90s.")).toEqual([]);
  });

  it('does not start a quote at an inch mark', () => {
    expect(q('The size was 5" and we believe that it works.')).toEqual([]);
  });

  it('counts two straight single quotes as a double quote', () => {
    expect(q("He wrote ''we believe that it works'' and left.")).toEqual(["''we believe that it works''"]);
  });

  it('keeps apostrophes inside a curly single quote', () => {
    expect(q('He said \u2018we don\u2019t know\u2019 twice.')).toEqual(['\u2018we don\u2019t know\u2019']);
    expect(q('He said \u2018it\u2019s fine here\u2019 twice.')).toEqual(['\u2018it\u2019s fine here\u2019']);
  });

  it('keeps a plural possessive inside a single quote', () => {
    expect(q("He said 'the patients' records show it' and left.")).toEqual(["'the patients' records show it'"]);
    expect(q('He said \u2018the nurses\u2019 view is it\u2019 and left.')).toEqual(['\u2018the nurses\u2019 view is it\u2019']);
  });

  it('ends an unclosed quote at the blank line, also with CRLF', () => {
    expect(q('a "b c\n\nd e')).toEqual(['"b c']);
    expect(q('a "b c\r\n\r\nd e')).toEqual(['"b c\r']);
    expect(q('a "b c\r\n \r\nd e')).toEqual(['"b c\r']);
  });

  it('is fast on 100 KB with no blank line', () => {
    const t = 'He said "yes" and the patients\' records, \'til late. '.repeat(2000);
    const t0 = Date.now();
    quotedRanges(t + '"unclosed');
    expect(Date.now() - t0).toBeLessThan(2000);
  });
});

describe('findSlots with trickier quotes', () => {
  const words = (t: string): string[] => findSlots(t).map((s) => t.slice(s.start, s.end));

  it('a plural possessive inside single quotes does not end the quote early', () => {
    expect(words("He said 'the patients' records show that the main risk is low' and left.")).toEqual([]);
    expect(words('He said \u2018the nurses\u2019 view is that we believe that it works\u2019 and left.')).toEqual([]);
  });

  it('a word that starts with an apostrophe does not hide later slots', () => {
    expect(words("We worked 'til late, and we believe that it works.")).toEqual([', and', 'believe that']);
  });

  it('an inch mark does not hide later slots', () => {
    expect(words('The size was 5" and the team will say that the plan is sound. The main risk is low.')).toEqual(['main']);
  });

  it("doubled straight single quotes hide what is inside", () => {
    expect(words("He wrote ''we believe that it works'' and we expect that it ends.")).toEqual(['expect that']);
  });

  it('a slot that partly overlaps a quote is refused', () => {
    expect(words('Quote "we believe" that the plan is sound.')).toEqual([]);
    expect(words('We believe "that" the plan is sound.')).toEqual([]);
  });

  it('a blank line made of CRLF ends an unclosed quote', () => {
    expect(words('He said "we believe that it is sound.\r\n\r\nWe expect that it works.')).toEqual(['expect that']);
  });

  it('only a mark after an s is ambiguous: a plain closing mark closes at once', () => {
    const t = 'The memo called it the \u2018main risk\u2019 for us, and we believe that it works. The members\u2019 vote is due.';
    // The unquoted text gives 3 slots (main, ", and", believe that); "main" is inside the quote now.
    expect(words(t)).toEqual([', and', 'believe that']);
    expect(words("The plan is 'sound' for us, and the board is 5'. We note that it works.")).toContain(', and');
  });

  it('an elided word after a curly single quote does not open a quote', () => {
    expect(words('We worked \u2018til late, and we believe that it works.')).toEqual([', and', 'believe that']);
  });

  it('pins: a quote closing after a non-s letter closes at once, so a later plural possessive does not extend it', () => {
    expect(words("The 'main risk' for us is low. The nurses' view is that we believe that it works.")).toEqual(['believe that']);
  });
});

describe('the lock window stops at the sentence end (#68)', () => {
  const next = ' I believe that the plan is sound.';
  const matched = (text: string) => findSlots(text).map((x) => text.slice(x.start, x.end));

  it.each([
    'The budget is 42 million.',
    'The budget is now Rs forty million.',
    'The contractor has asked for a response by Friday.',
  ])('a figure or date ending "%s" does not lock the next sentence', (first) => {
    expect(matched(first + next)).toEqual(['believe that']);
  });

  it('gives one slot after a plain sentence, as before', () => {
    expect(matched('The warehouse in Lahore is ready.' + next)).toEqual(['believe that']);
  });

  it('a name at the end of the sentence before does not lock the next one', () => {
    expect(matched('The meeting is with Sana Ahmed.' + next)).toEqual(['believe that']);
  });

  it('a figure at the start of the next sentence does not lock this one', () => {
    expect(matched('I believe that the plan is sound. The budget is 42 million.')).toEqual(['believe that']);
    expect(matched('I believe that the plan is sound. Friday is the deadline.')).toEqual(['believe that']);
  });

  it('a locked word or name in the same sentence still locks (right and left)', () => {
    expect(matched('I believe that 42 people came.')).toEqual([]);
    expect(matched('I believe that Sana Ahmed came.')).toEqual([]);
    expect(matched('42 people said that it works.')).toEqual([]);
    expect(matched('The plan, said Sana Ahmed, is that it works.')).toEqual([]);
    expect(matched('Yesterday Sana said that it works.')).toEqual([]);
  });

  it('an abbreviation or an initial is not a sentence end', () => {
    expect(matched('We think that Rs. 40 will do.')).toEqual([]);
    expect(matched('Ask Dr. Khan, who said that it works.')).toEqual([]);
    expect(matched('Pay Rs. 40 as we think that it works.')).toEqual([]);
    expect(matched('Please ask Dr. Khan, and he will help.')).toEqual([]);
    expect(matched('We think that Dr. Khan agrees.')).toEqual([]);
    expect(matched('Dr. Khan will say that it works.')).toEqual([]);
    expect(matched('Ask J. Smith, and say that it works.')).toEqual([]);
  });

  it('e.g. and i.e. are not sentence ends', () => {
    expect(matched('Bring e.g. Friday, and note that it works.')).toEqual([]);
    expect(matched('We said that e.g. 42 will do.')).toEqual([]);
  });

  it('a decimal is not a sentence end', () => {
    expect(matched('We think that 3.5 million will do.')).toEqual([]);
    expect(matched('The price is 3.5 million so we think that it is fine.')).toEqual([]);
  });

  it('a title or company abbreviation before a name is not a sentence end', () => {
    expect(matched('We met Col. Ali, who said that it works.')).toEqual([]);
    expect(matched('Acme Pvt. Ltd. said that the price is fine.')).toEqual([]);
    expect(matched('We met Gen. Musharraf, who said that it works.')).toEqual([]);
    expect(matched('A letter from Engr. Ali said that it works.')).toEqual([]);
    expect(matched('The report by Mohd. Ali said that it works.')).toEqual([]);
    expect(matched('The Govt. Punjab office said that it works.')).toEqual([]);
  });

  it('a blank line ends the sentence, so a heading does not lock the next paragraph', () => {
    expect(matched('Budget 2027\n\nI believe that the plan is sound.')).toEqual(['believe that']);
    expect(matched('The budget is 42 million.\n\nI believe that the plan is sound.')).toEqual(['believe that']);
  });

  it('a single line break ends the sentence only after . ! ? : or before a list marker', () => {
    expect(matched('The budget is 42 million.\nI believe that the plan is sound.')).toEqual(['believe that']);
    expect(matched('The total:\nI believe that the plan is sound.')).toEqual(['believe that']);
    expect(matched('Budget 2027\n- we believe that the plan is sound.')).toEqual(['believe that']);
    expect(matched('Budget 2027\n1. I believe that the plan is sound.')).toEqual(['believe that']);
  });

  it('a wrapped line is not a sentence end', () => {
    expect(matched('The total was 42\nso we think that it works.')).toEqual([]);
    expect(matched('We believe that the\nRs 40 fee is fine.')).toEqual([]);
    expect(matched('The deal was signed with Sana\nso we think that it works.')).toEqual([]);
  });

  it('a full stop before a lower-case word is not a sentence end', () => {
    expect(matched('The budget is 42 million. i believe that it is sound.')).toEqual([]);
  });

  it('more title and company abbreviations are not sentence ends', () => {
    expect(matched('Acme Pty. Ltd. said that the price is fine.')).toEqual([]);
    expect(matched('We met Amb. Ali, who said that it works.')).toEqual([]);
    expect(matched('We met Amb.\nAli, who said that it works.')).toEqual([]);
    for (const title of ['Atty', 'Pres', 'Adm', 'Cmdr']) expect(matched(`We met ${title}. Ali, who said that it works.`)).toEqual([]);
    expect(matched('The Mgmt. Board said that it works.')).toEqual([]);
    expect(matched('Acme LLC. Ali said that it works.')).toEqual([]);
  });

  it('an unknown short or all-capital word before a full stop is not a sentence end', () => {
    expect(matched('We met Wing Cdr. Ali, who said that it works.')).toEqual([]);
    expect(matched('Our partner ACME. Ali said that it works.')).toEqual([]);
    expect(matched('We met Xyz.\nAli, who said that it works.')).toEqual([]);
  });

  it('pins the cost of that fallback: a real end after a short word next to a fact stays locked (the safe side)', () => {
    expect(matched('The fee is 42 now.' + next)).toEqual([]);
    expect(matched('The deadline is by June.' + next)).toEqual([]);
    expect(matched('The price is fine.' + next)).toEqual(['believe that']);
  });

  it('a line ending in . ! ? : then a lower-case word or a digit is not a sentence end', () => {
    expect(matched('Approved by 42 members:\nwe believe that it is fine.')).toEqual([]);
    expect(matched('The fee is Rs 40:\nwe think that it works.')).toEqual([]);
    expect(matched('The fee is 42.\nso we think that it works.')).toEqual([]);
    expect(matched('We believe that:\n40 staff came.')).toEqual([]);
  });

  it('an upper-case "A. " at a line start is an initial, not a list marker', () => {
    expect(matched('We paid 40\nA. Khan said that it works.')).toEqual([]);
    expect(matched('We paid 40\nA) Khan said that it works.')).toEqual([]);
  });

  it('lower-case letter list markers still start a new sentence', () => {
    expect(matched('Budget 2027\na. we believe that the plan is sound.')).toEqual(['believe that']);
    expect(matched('Budget 2027\na) we believe that the plan is sound.')).toEqual(['believe that']);
    expect(matched('Budget 2027\n(a) we believe that the plan is sound.')).toEqual(['believe that']);
  });
});
