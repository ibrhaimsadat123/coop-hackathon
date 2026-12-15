import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { render } from '../src/render.js';
import { findSlots } from '../src/slots.js';
import type { Slot } from '../src/types.js';

const matched = (text: string): string[] => findSlots(text).map((s) => text.slice(s.start, s.end));

/** The sentence around a slot once only that slot is flipped to its other form. */
function swappedSentence(text: string, slots: Slot[], i: number): string {
  const cw = new Uint8Array(slots.length);
  slots.forEach((s, k) => (cw[k] = s.original));
  cw[i] = slots[i]!.original === 0 ? 1 : 0;
  const out = render(text, slots, cw);
  for (const m of out.matchAll(/[^.!?]+[.!?]/g)) {
    if (m.index! <= slots[i]!.start && slots[i]!.start < m.index! + m[0].length) return m[0].trim();
  }
  throw new Error('no sentence');
}

describe('content swaps keep ordinary English right: the examples from issue #28', () => {
  it('"requests" as a noun is not swapped to "seeks"', () => {
    expect(matched('The office logged all customer requests in a shared sheet.')).toEqual([]);
    expect(matched('Customer requests are answered within a day.')).toEqual([]);
    expect(matched('Parents sent several requests for a later start time.')).toEqual([]);
  });

  it('"further reduces" is not swapped to "additional reduces"', () => {
    expect(matched('This change further reduces the delay at checkout.')).toEqual([]);
  });

  it('"statistically significant" is not swapped to "substantial"', () => {
    expect(matched('The second result is statistically significant and was checked twice.')).toEqual([]);
    expect(matched('A statistically significant increase appeared in the pilot group.')).toEqual([]);
  });

  it('"primary school" is not swapped to "main school"', () => {
    expect(matched('The primary school opens early.')).toEqual([]);
    expect(matched('Her sister teaches at a primary school near the station.')).toEqual([]);
  });

  it('"seeks to" is not swapped to "requests to"', () => {
    expect(matched('The new teacher seeks to improve reading skills.')).toEqual([]);
    expect(matched('The principal requests that parents sign the form.')).toEqual([]);
  });

  it('"Further to our call" is not swapped to "Additional to our call"', () => {
    expect(matched('Further to our call, we attach the revised timetable.')).toEqual([]);
    expect(matched('Until further notice, the library closes at noon.')).toEqual([]);
  });

  it('still proposes the same words where both forms are right', () => {
    expect(matched('The school requests help with the garden.')).toEqual(['requests']);
    expect(matched('The school seeks help with the garden.')).toEqual(['seeks']);
    expect(matched('Staff need any further information before the meeting.')).toEqual(['further']);
    expect(matched('The team saw a significant increase in sales.')).toEqual(['significant']);
    expect(matched('The main reason for the delay is a late shipment.')).toEqual(['main']);
    expect(matched('The primary reason for the delay is a late shipment.')).toEqual(['primary']);
  });
});

describe('content swaps: other traps found when checking every pair', () => {
  const none = (...sentences: string[]): void => {
    for (const s of sentences) expect(matched(s), s).toEqual([]);
  };

  it('noun "plans to" is left alone, verb "plans to" is swapped', () => {
    none(
      'Our plans to expand the shop are on hold.',
      'The council announced plans to close the pool.',
      'The architect shared detailed plans to rebuild the hall.',
      'Plans to expand the shop are on hold.',
    );
    expect(matched('The school plans to open a new library.')).toEqual(['plans to']);
    // "intends to" is always a verb, so "plans to" is right wherever it stands.
    expect(matched('The head teacher intends to keep the uniform rules.')).toEqual(['intends to']);
  });

  it('articles: "an additional", "a further", "a reviewed", "an examined" would be wrong after a swap', () => {
    none(
      'An additional room was booked for the class.',
      'We asked for a further delay on the handover.',
      'A reviewed copy of the textbook arrived.',
      'An examined sample was kept in the lab.',
    );
  });

  it('"reviewed"/"examined" are left alone for people, products and peer review', () => {
    none(
      'The patient was examined by a nurse.',
      'The doctor examined the patient carefully.',
      'The judge examined the witness.',
      'The students examined the frog in biology class.',
      'The paper was peer reviewed before it was printed.',
      'The paper was peer-reviewed before it was printed.',
      'The critic reviewed the film last week.',
      'The film was well reviewed by the critics.',
    );
  });

  it('noun "reviews" and "-ing" nouns are left alone', () => {
    none('Book reviews help new readers choose.', 'The annual reviews are held in the hall.', 'The reviewing process is slow.');
  });

  it('"assess"/"evaluate" are left alone for fines, taxes and maths', () => {
    none(
      'The city assesses a fine on late filers.',
      'Students learn to evaluate the integral of a function.',
      'The assessed value of the house rose.',
      'Pupils evaluate an expression in the maths test.',
    );
  });

  it('"main"/"primary" are left alone in fixed phrases', () => {
    none(
      'The primary care clinic opens early.',
      'Main Street is closed for repairs.',
      'The main course was served at noon.',
      'The main entrance is on the left.',
      'The primary source is the diary.',
      'The primary election takes place in the autumn.',
      'The primary key identifies each row.',
      'The mainframe is old.',
    );
  });

  it('"significant" is left alone in fixed phrases', () => {
    none(
      'Her significant other joined us for dinner.',
      'The significant figures were rounded in the table.',
      'This is highly significant in the larger scheme.',
      'The most significant increase came late.',
    );
  });

  it('"further" is left alone as an adverb, a verb or a distance', () => {
    none(
      'We further review the file each week.',
      'The shop is further down the road.',
      'He wants to further his career.',
      'Further, we attach the timetable.',
      'Further reductions in waste seem likely.',
    );
  });

  it('"requests" is left alone for "requests that", "requests for" and a sentence-initial noun', () => {
    none(
      'The principal requests that parents sign the form.',
      'The principal requests for leave were all approved.',
      'Requests approval workflows are listed on the wiki.',
      'Management seeks to grow.',
    );
  });

  it('"that" is not dropped before a demonstrative or a contraction, or at the end of a clause', () => {
    none(
      'We know that is wrong.',
      'We believe that.',
      "He said that's fine.",
      'The team thinks that was a good result.',
    );
    expect(matched('We know that the plan is wrong.')).toEqual(['know that']);
  });
});

describe('fix round 1: the review sentences', () => {
  const none = (...sentences: string[]): void => {
    for (const s of sentences) expect(matched(s), s).toEqual([]);
  };

  it('"further" before a word that is also a verb or gerund', () => {
    none(
      'The strike further delays shipments to the region.',
      'The report further details the findings of the audit.',
      'This further questions the assumptions behind the forecast.',
      'The memo further comments on the proposal.',
      'The grant is further funding the pilot programme.',
      'We hope to further discussions with the buyer.',
      'The funds will be used to further training for staff.',
      'We want further delays like a hole in the head.',
    );
    expect(matched('Staff need any further information before the meeting.')).toEqual(['further']);
  });

  it('noun "reviews" and "requests" after an adjective or a noun modifier', () => {
    none(
      'Positive reviews improve performance in the second year.',
      'Good reviews boost performance across the market.',
      'Mixed reviews position the product badly.',
      'Legal reviews of the contract take two weeks.',
      'Safety reviews of the systems are done every year.',
      'Regulatory reviews of the terms take time.',
      'Client reviews of the proposal were positive.',
      'Employee reviews of performance are due soon.',
      'Staff reviews of the records reveal a pattern.',
      'Change requests approval is handled by the board.',
      'Incoming requests information is stored in a log.',
    );
    expect(matched('The team reviews the records each week.')).toEqual(['reviews']);
    expect(matched('The team examines the records each week.')).toEqual(['examines']);
  });

  it('"that" is kept before a demonstrative, a noun or a pronoun-like verb', () => {
    none(
      'I think that price is too high.',
      'I know that man from the bank.',
      'She said that word again.',
      'Do you think that meeting went well.',
      'We know that team well.',
      'I know that works well.',
      'I think that helps a lot.',
      'We note that applies to everyone.',
      'We know that happened last year.',
    );
    expect(matched('We know that the plan works.')).toEqual(['know that']);
    expect(matched('We think that retention of staff is a risk.')).toEqual(['think that']);
  });

  it('"that" at the very end of the text is not a slot', () => {
    none('Do you believe that', 'We believe that');
  });

  it('a passive with a person as the subject', () => {
    none(
      'The witness was examined on the terms of the agreement.',
      'The candidate was examined on the policy last week.',
      'The patient was examined for risk factors.',
      'The accounts were reviewed by the board.',
    );
    expect(matched('The board has examined the records.')).toEqual(['examined']);
  });

  it('the statistical "significant difference" and other minor cases', () => {
    none(
      'No significant difference was found between groups.',
      'A significant difference emerged between the groups.',
      'The review examined the evidence.',
      'The assessment assessed the evidence.',
      'The primary key issues were fixed in the database.',
    );
  });
});

describe('fix round 2: the re-review sentences', () => {
  const none = (...sentences: string[]): void => {
    for (const s of sentences) expect(matched(s), s).toEqual([]);
  };

  it('"reviews" after a listed subject noun used as a modifier (R1)', () => {
    none(
      'Team reviews improve performance across the firm.',
      'School reviews show the results of each pupil.',
      'Finance reviews identify issues early.',
      'Management reviews have shown risks in the plan.',
      'Counsel reviews drive quality in the department.',
      'Department reviews cover the budget and the accounts.',
      'Government reviews raise concerns about the terms.',
    );
    expect(matched('The team reviews the records each week.')).toEqual(['reviews']);
    expect(matched('Finance reviews records each week.')).toEqual(['reviews']);
    expect(matched('She reviews our proposals each week.')).toEqual(['reviews']);
  });

  it('a passive with adverbs between the auxiliary and the verb (R2)', () => {
    none(
      'The student was thoroughly examined on the records she kept.',
      'The defendant was briefly examined about the contract.',
      'The witness was carefully examined on the terms of the agreement.',
      'Pupils are routinely examined on the records of the school.',
      'Our nurse has been regularly examined for compliance.',
      'The patient was later examined for risk factors.',
      'The candidate was formally examined on the policy last week.',
      'The student was very carefully examined on the records.',
    );
    expect(matched('She quickly reviewed the contract.')).toEqual(['reviewed']);
    // assessed/evaluated is right for a person too ("was assessed on the risk").
    expect(matched('The accounts were also assessed against the budget.')).toEqual(['assessed']);
  });

  it('noun-compound "plans to" with a plural verb later in the clause', () => {
    none(
      'School plans to extend the day were announced by the board.',
      'The company plans to relocate were approved by the board.',
      'Now plans to open are on hold.',
      'Still plans to expand are under review.',
    );
    expect(matched('The school plans to extend the day.')).toEqual(['plans to']);
  });

  it('"further evidence" where "evidence" is a verb', () => {
    none('The figures further evidence the trend.', 'The data further evidence that the plan works.');
    expect(matched('The team wants further evidence before it decides.')).toEqual(['further']);
  });

  it('"that" plus an abstract noun that starts a compound', () => {
    none('I know that demand curve well.', 'We know that inflation target is high.');
    expect(matched('We think that demand is falling.')).toEqual(['think that']);
    expect(matched('We think that retention of staff is a risk.')).toEqual(['think that']);
  });

  it('animals count as living things for "examined"', () => {
    none('The vet examined the animal condition.', "The vet examined the horse's condition.", 'The vet examined the dog.');
  });

  it('"significant findings" keeps the statistical sense, other nouns stay', () => {
    none('The significant findings were shared with the team.');
    expect(matched('We found significant issues in the lease.')).toEqual(['significant']);
    expect(matched('The main findings were shared with the team.')).toEqual(['main']);
  });

  it('"<verb> that that" gets no slot (the whitelist covers what followedByThat used to)', () => {
    none('We confirm that that clause is final.', 'We confirm that   That clause is final.', 'We confirm that thatched roofs are cheap.');
  });

  it('findSlots is for the author\'s text only: a rendered copy can give another slot list', () => {
    // The author wrote "examines" (no subject check). The copy says "reviews", which is also a plural
    // noun, so the guard asks for a listed subject, and "adjuster" is not one.
    const original = 'The adjuster examines the claims each week.';
    const slots = findSlots(original);
    expect(slots).toHaveLength(1);
    const copy = render(original, slots, Uint8Array.from([slots[0]!.original === 0 ? 1 : 0]));
    expect(copy).toBe('The adjuster reviews the claims each week.');
    expect(findSlots(copy)).toEqual([]);
  });
});

describe('fix round 3: the second re-review sentences', () => {
  const none = (...sentences: string[]): void => {
    for (const s of sentences) expect(matched(s), s).toEqual([]);
  };
  const one = (sentence: string, word: string): void => expect(matched(sentence), sentence).toEqual([word]);

  it('a passive with any word between the auxiliary and "examined" (N1)', () => {
    none(
      'The witness was again examined on the terms of the contract.',
      'The witnesses were both examined on the evidence.',
      'The defendant was first examined on the contract by the judge.',
      'The patient was twice examined for risk factors last week.',
      'The applicant was thoroughly and carefully examined on the policy.',
      'The student, thoroughly examined on the records, passed.',
      "The student, thoroughly and carefully examined on the records, passed.",
      "The student was 'thoroughly' examined on the records.",
      'The student was "thoroughly" examined on the records.',
      'The student was \u2018thoroughly\u2019 examined on the records.',
    );
  });

  it('"assessed"/"evaluated" are fine in the passive', () => {
    one('The applicant was then assessed on the risk of default.', 'assessed');
    one('The applicant was evaluated on the risk of default.', 'evaluated');
  });

  it('a noun compound "plans to" followed by a past-tense verb (N2)', () => {
    none(
      'The company plans to relocate offices caused concern.',
      'School plans to cut jobs sparked protests across the district.',
      'Bank plans to merge drew criticism.',
    );
    one('The school plans to cut costs this year.', 'plans to');
  });

  it('"further evidence" needs a listed word after it (N3)', () => {
    none(
      'The figures further evidence our view of the market.',
      'The study provides further evidence that the model works.',
      'The figures further evidence their case.',
    );
    one('The study offers further evidence for the claim.', 'further');
    one('The team wants further evidence before it decides.', 'further');
    one('The team wants further evidence.', 'further');
  });

  it('context does not cross a paragraph break (N4)', () => {
    none('The board\n\nreviews the records.', 'We believe that\n\nthe plan is sound.', 'The board\n \n reviews the records.');
    one('We believe that\nthe plan is sound.', 'believe that');
    expect(matched('The board reviews the records.\n\nThe board examines the file.')).toEqual(['reviews', 'examines']);
  });

  it('everyday agents are subjects, and "reviews" + verb stays blocked', () => {
    one('The auditor reviews the accounts every spring.', 'reviews');
    one('The auditor requests approval for the revised plan.', 'requests');
    one('The panel reviews the findings each year.', 'reviews');
    one('The regulator reviews the records of each lender.', 'reviews');
    one('The inspector requests access to the files.', 'requests');
    one('The landlord requests permission to enter.', 'requests');
    one('The insurer requests information about the claim.', 'requests');
    one('The vendor seeks payment for the delivery.', 'seeks');
    none(
      'Auditor reviews improve quality across the firm.',
      'Panel reviews show the results of each pupil.',
      'Court reviews raise concerns about the terms.',
      'Regulator reviews have shown risks in the plan.',
      'Team reviews improve performance across the firm.',
      'School reviews show the results of each pupil.',
      'Finance reviews identify issues early.',
      'Landlord reviews of the lease take weeks.',
      'Inspector requests access forms are on the wiki.',
    );
  });
});

// About thirty sentences of ordinary business and school English. Several of them are traps (noun or
// verb use, fixed phrases, articles). The only slots are the eleven below, and each one's swapped
// sentence is still right English.
const TRAP_TEXT =
  'The primary school curriculum was reviewed by an outside panel. ' +
  'Parents sent several requests for a later start time. ' +
  'The office manager logged all customer requests in a shared sheet. ' +
  'Customer requests are answered within a day. ' +
  'Further to our call, we attach the revised timetable. ' +
  'This change further reduces the delay at checkout. ' +
  'Until further notice, the library closes at noon. ' +
  'The second paper is statistically significant and was peer reviewed. ' +
  'A statistically significant increase appeared in the pilot group. ' +
  'Her significant other joined us for dinner. ' +
  'The significant figures were rounded in the table. ' +
  'The primary care clinic opens early. ' +
  'Main Street is closed for repairs. ' +
  'The main course was served at noon. ' +
  'Our plans to expand the shop are on hold. ' +
  'The architect shared detailed plans to rebuild the hall. ' +
  'The council announced plans to close the pool. ' +
  'The patient was examined by a nurse. ' +
  'The doctor examined the patient carefully. ' +
  'The judge examined the witness. ' +
  'The city assesses a fine on late filers. ' +
  'Students learn to evaluate the integral of a function. ' +
  'A reviewed copy of the textbook arrived. ' +
  'An examined sample was kept in the lab. ' +
  'An additional room was booked for the class. ' +
  'We need a further delay like we need a hole in the head. ' +
  'Book reviews help new readers choose. ' +
  'We know that is wrong. ' +
  'We believe that. ' +
  'He said that\'s fine. ' +
  'The students examined the frog in biology class. ' +
  'The new teacher seeks to improve reading skills. ' +
  'The principal requests that parents sign the form. ' +
  'The school requests help with the garden. ' +
  'The finance team reviewed the budget and the board examined the contract. ' +
  'The main reason for the delay is a late shipment. ' +
  'Staff need any further information before the meeting. ' +
  'The team saw a significant increase in sales. ' +
  'The school plans to open a new library. ' +
  'The head teacher intends to keep the uniform rules. ' +
  'Counsel assesses the risk of delay in the contract. ' +
  'Management seeks approval for the budget. ' +
  'The board plans to meet in the hall.';;

const EXPECTED: Array<{ family: string; matched: string; swapped: string }> = [
  { family: 'content-a', matched: 'requests', swapped: 'The school seeks help with the garden.' },
  { family: 'content-b', matched: 'reviewed', swapped: 'The finance team examined the budget and the board examined the contract.' },
  { family: 'content-a', matched: 'examined', swapped: 'The finance team reviewed the budget and the board reviewed the contract.' },
  { family: 'content-b', matched: 'main', swapped: 'The primary reason for the delay is a late shipment.' },
  { family: 'content-a', matched: 'further', swapped: 'Staff need any additional information before the meeting.' },
  { family: 'content-b', matched: 'significant', swapped: 'The team saw a substantial increase in sales.' },
  { family: 'content-a', matched: 'plans to', swapped: 'The school intends to open a new library.' },
  { family: 'content-b', matched: 'intends to', swapped: 'The head teacher plans to keep the uniform rules.' },
  { family: 'content-a', matched: 'assesses', swapped: 'Counsel evaluates the risk of delay in the contract.' },
  { family: 'content-b', matched: 'seeks', swapped: 'Management requests approval for the budget.' },
  { family: 'content-a', matched: 'plans to', swapped: 'The board intends to meet in the hall.' },
];

describe('trap text of ordinary business and school English', () => {
  const slots = findSlots(TRAP_TEXT);

  it('is about thirty sentences long', () => {
    expect(TRAP_TEXT.split(/(?<=[.!?])\s+/).length).toBeGreaterThanOrEqual(30);
  });

  it('proposes exactly the listed slots, in order', () => {
    expect(slots.map((s) => ({ family: s.family, matched: TRAP_TEXT.slice(s.start, s.end) }))).toEqual(
      EXPECTED.map(({ family, matched }) => ({ family, matched })),
    );
  });

  it('gives correct English in every proposed slot, whichever form a copy shows', () => {
    expect(slots.map((_, i) => swappedSentence(TRAP_TEXT, slots, i))).toEqual(EXPECTED.map((e) => e.swapped));
  });
});

describe('demo memo', () => {
  const memo = readFileSync(new URL('../../sim/fixtures/demo-memo.txt', import.meta.url), 'utf8');
  const DEMO_SLOTS = [
  'content-a:requests',
  'word:believe that',
  'content-b:main',
  'comma:, and',
  'content-a:main',
  'comma:, and',
  'comma:, and',
  'word:note that',
  'content-b:plans to',
  'content-a:reviewed',
  'comma:, and',
  'comma:However,',
  'word:expect that',
  'comma:, and',
  'content-b:intends to',
  'word:in order to',
  'content-a:assess',
  'word:note that',
  'comma:Additionally,',
  'word:indicate that',
  'content-b:examined',
  'comma:, and',
  'word:think that',
  'content-a:main',
  'word:prior to',
  'comma:Meanwhile,',
  'content-b:evaluates',
  'comma:, and',
  'comma:Therefore,',
  'content-a:reviewed',
  'comma:, and',
  'comma:, and',
  'content-b:intends to',
  'comma:, and',
  'content-a:further',
  'content-b:plans to',
  'word:prior to',
  'content-a:reviewing',
  'content-b:examined',
  'word:Prior to',
  'content-a:reviewed',
  'comma:, and',
  'word:said that',
  'content-b:additional',
  'content-a:examines',
  'comma:, and',
  'comma:Currently,',
  'word:in order to',
  'word:ensure that',
  'content-b:assesses',
  'content-a:primary',
  'content-b:significant',
  'word:confirm that',
  'content-a:seeks',
  'content-b:plans to',
  'comma:Finally,',
  ];

  it('keeps all 56 slots and their families unchanged', () => {
    const slots = findSlots(memo);
    expect(slots.map((s) => `${s.family}:${memo.slice(s.start, s.end)}`)).toEqual(DEMO_SLOTS);
  });
});

describe('quotation marks: a quote is someone\'s exact words', () => {
  const m = (t: string): string[] => findSlots(t).map((s) => t.slice(s.start, s.end));

  it('refuses a content swap inside a quote and keeps it outside', () => {
    expect(m('The memo said "the main risk is low" last week.')).toEqual([]);
    expect(m('The memo said the main risk is low last week.')).toEqual(['main']);
    expect(m('The panel said \u201Cthe main risk is low\u201D and left.')).toEqual([]);
  });
});
