import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { candidateIdForLabel, codeword, usableFamilies, type Candidate, type CandidateId } from '../src/codeword.js';
import { NAMING_LINE } from '../src/score.js';
import { render } from '../src/render.js';
import { capacity } from '../src/capacity.js';
import { readableFamilies } from '../src/readable.js';
import { findSlots } from '../src/slots.js';
import { countSentences, trace } from '../src/trace.js';
import { leakNeeded, type FamilyReach } from '../src/reach.js';

/**
 * A purpose-built leak for the detailed trace tests (cuts, repeats, reformatting, wording). It is plain prose
 * with many long-form swap phrases and fixed sentences, so each case is easy to reason about. The two-page
 * demo document has its own full-copy test at the end of this file.
 */
const SENTENCES = [
  'The committee reviewed the proposal and found the approach sound.',
  'However, the staff report raised several concerns about delivery.',
  'We believe that the schedule is realistic given current resources.',
  'The crew met daily in order to track progress against the plan.',
  'Additionally, the supplier confirmed that the parts are ready for shipment.',
  'The warehouse holds tools, filters, gaskets, and spare cables.',
  'Prior to shipping, the crew inspects each crate carefully.',
  'Therefore, the inspectors keep a log of every crate.',
  'The inspectors noted that several crates arrived damaged.',
  'Meanwhile, the carrier is repairing its loading dock.',
  'The manager asked for extra staff in order to clear the backlog.',
  'Staff agreed that overtime is acceptable for a short period.',
  'The plant uses presses, lathes, drills, and grinders.',
  'Finally, the director thinks that the new layout helps the crew.',
  'Maintenance is scheduled prior to the next production run.',
  'The foreman reported that the lathe needs fresh oil.',
  'Currently, the crew keeps spare belts, bearings, valves, and seals on site.',
  'The buyers visit suppliers in order to confirm quality standards.',
  'Additionally, the buyers expect that prices stay flat this season.',
  'The auditors reviewed invoices, receipts, contracts, and delivery notes.',
  'However, the auditors know that some records are incomplete.',
  'The clerk files every record prior to the weekly review.',
  'Therefore, the team ensures that each record has a signature.',
  'The drivers plan routes in order to save fuel.',
  'Meanwhile, the dispatcher confirmed that the trucks are fueled.',
  'The depot stores pallets, crates, drums, and barrels.',
  'Finally, the depot lead said that the yard is clean.',
  'The inspector checks the brakes prior to each trip.',
  'Currently, the fleet includes vans, trucks, trailers, and forklifts.',
  'The trainers run drills in order to keep skills sharp.',
  'However, the trainers note that new hires learn quickly.',
  'The office orders paper, toner, pens, and folders.',
  'Additionally, the office manager agreed that the budget is adequate.',
  'The cleaners finish the floors prior to opening.',
  'Therefore, the guards indicate that the doors are locked.',
  'The planners study maps in order to place new stations.',
  'Meanwhile, the engineers believe that the design is sound.',
  'The crew paints walls, doors, frames, and rails.',
  'Finally, the owner thinks that the work looks good.',
  'The painters wash brushes prior to storing them.',
  'Currently, the crew expects that the job ends soon.',
  'The staff updates the board in order to share news.',
  'However, the staff confirmed that the board is satisfied.',
];
const TEXT = SENTENCES.join(' ');
const slots = findSlots(TEXT);
const key = Uint8Array.from({ length: 32 }, (_, i) => (i * 37 + 11) % 256);
const BLOCK = 'block-v1';
const ids: CandidateId[] = ['Board member 1', 'Board member 2', 'Board member 3', 'Board member 4', 'Board member 5'].map(
  candidateIdForLabel,
);
const cands: Candidate[] = ids.map((id, i) => ({ id, name: `Board member ${i + 1}` }));
const copyOf = (id: CandidateId): string => render(TEXT, slots, codeword(key, id, BLOCK, slots));
const run = (pasted: string, candidates: Candidate[] = cands) => trace(TEXT, slots, pasted, key, BLOCK, candidates);

/** Same ideas, reworded by hand: no sentence keeps its swap phrases in place. */
const REWRITE = [
  'Members of the committee studied the proposal and judged the plan reasonable.',
  'The staff report did flag a number of worries over delivery dates.',
  'Our view is the schedule is realistic given the resources on hand.',
  'Crew members gathered every day to follow progress against the plan.',
  'The supplier has confirmed the parts are ready to ship, and the warehouse holds tools plus filters.',
  'Each crate gets a close look from the inspectors before it ships, and a log is kept for all of them.',
  'Some crates came in damaged, so the carrier is fixing its loading dock.',
  'The manager requested extra staff so the backlog gets cleared; staff accepted overtime for a short while.',
].join(' ');

describe('trace test text', () => {
  it('has at least 24 usable slots across at least 2 families (the premise of the naming tests)', () => {
    const fams = usableFamilies(slots);
    const usable = [...fams.values()].reduce((n, idx) => n + idx.length, 0);
    expect(usable).toBeGreaterThanOrEqual(24);
    expect(fams.size).toBeGreaterThanOrEqual(2);
    expect(countSentences(TEXT)).toBe(SENTENCES.length);
  });
});

describe('trace', () => {
  it('names the right candidate from a full copy', () => {
    const r = run(copyOf(ids[2]!));
    expect(r.verdict).toBe('named');
    expect(r.named).toBe(ids[2]);
    expect(r.candidates[0]!.candidateId).toBe(ids[2]);
    expect(r.candidates[0]!.falseMatch).toBeLessThan(NAMING_LINE);
    expect(r.moreSentencesNeeded).toBe(0);
  });

  it('still names from a full copy that is cut a few characters in at either end', () => {
    const c = copyOf(ids[2]!);
    expect(run(c.slice(1)).named).toBe(ids[2]);
    expect(run(c.slice(0, -3)).named).toBe(ids[2]);
    expect(run(c.slice(7, -9)).named).toBe(ids[2]);
  });

  it('counts a slot cut at the very start or end of the paste as missing, not as a mark', () => {
    const c = copyOf(ids[2]!);
    const full = run(c);
    const cut = run(c.slice(c.indexOf(' ') + 1));
    expect(cut.slots.found).toBeLessThanOrEqual(full.slots.found);
    expect(cut.candidates.find((x) => x.candidateId === ids[2])!.matched).toBe(cut.slots.found - cut.setAside);
  });

  it('still reads most marks of a full copy; slots whose short context repeats ("However, the" twice) are missing', () => {
    const r = run(copyOf(ids[2]!));
    // About 35 of 47. This text repeats its sentence openers on purpose, so it loses more than the two-page document.
    expect(r.slots.found).toBeGreaterThanOrEqual(30);
  });

  it('does not name from a copy that repeats a chunk of itself across a sentence edge', () => {
    const c = copyOf(ids[2]!);
    const k = c.indexOf('Prior to shipping') >= 0 ? c.indexOf('Prior to shipping') : c.indexOf('Before shipping');
    expect(k).toBeGreaterThan(0);
    const r = run(`${c.slice(0, 300)} ${c.slice(k)}`);
    expect(r.named === null || r.named === ids[2]).toBe(true);
  });

  it('names each of the five from their own copy', () => {
    for (const id of ids) expect(run(copyOf(id)).named).toBe(id);
  });

  it('does not name anyone from the first 3 sentences', () => {
    const r = run(copyOf(ids[2]!).split(/(?<=\.) /).slice(0, 3).join(' '));
    expect(r.verdict).not.toBe('named');
    expect(r.named).toBeNull();
  });

  it('does not name anyone from a short excerpt of the middle', () => {
    const c = copyOf(ids[2]!);
    const r = run(c.slice(400, 900));
    expect(r.named).toBeNull();
  });

  it('reads reformatted text the same as the clean copy', () => {
    const c = copyOf(ids[2]!);
    let n = 0;
    const mangled = c
      .replace(/ /g, () => (++n % 6 === 0 ? '\n' : '\u00A0'))
      .replace(/,/g, ' ,')
      .replace(/\./g, '\u200B.');
    const clean = run(c);
    const messy = run(mangled);
    expect(messy.named).toBe(ids[2]);
    expect(messy.candidates).toEqual(clean.candidates);
    expect(messy.slots).toEqual(clean.slots);
  });

  it('is inconclusive for a rewrite', () => {
    const r = run(REWRITE);
    expect(r.verdict).toBe('inconclusive');
    expect(r.named).toBeNull();
  });

  it('is inconclusive for an empty paste', () => {
    const r = run('');
    expect(r.verdict).toBe('inconclusive');
    expect(r.named).toBeNull();
    expect(r.slots.found).toBe(0);
    expect(r.candidates).toHaveLength(0);
    expect(r.unjudged).toBe(cands.length);
    expect(r.moreSentencesNeeded).toBeGreaterThan(0);
  });

  it('is inconclusive for unrelated English text', () => {
    const r = run(
      'The quarterly newsletter covers the garden club, the library schedule, and the annual bake sale. ' +
        'Volunteers are welcome, and refreshments are provided.',
    );
    expect(r.verdict).toBe('inconclusive');
    expect(r.named).toBeNull();
  });

  it('does not name a candidate who is not on the list', () => {
    const outsider = candidateIdForLabel('Somebody else');
    const r = run(copyOf(outsider));
    expect(r.named).toBeNull();
  });

  it('is inconclusive when the text carries only the original wording', () => {
    expect(run(TEXT).named).toBeNull();
  });

  it('does not crash with zero candidates', () => {
    const r = run(copyOf(ids[2]!), []);
    expect(r.verdict).toBe('inconclusive');
    expect(r.named).toBeNull();
    expect(r.candidates).toEqual([]);
    expect(r.text.verdict.length).toBeGreaterThan(0);
  });

  it('does not crash with no slots', () => {
    const r = trace('Nothing to swap here.', [], 'Nothing to swap here.', key, BLOCK, cands);
    expect(r.verdict).toBe('inconclusive');
    expect(r.slots).toEqual({ total: 0, found: 0, setAside: 0 });
    expect(r.moreSentencesNeeded).toBe(0);
  });

  it('reports slot counts', () => {
    const r = run(copyOf(ids[2]!));
    const usable = [...usableFamilies(slots).values()].reduce((n, idx) => n + idx.length, 0);
    expect(r.slots.total).toBe(usable);
    expect(r.slots.found).toBe(r.found);
    expect(r.slots.setAside).toBe(r.setAside);
    expect(r.slots.found).toBeLessThanOrEqual(r.slots.total);
  });

  describe('words', () => {
    const pastes = {
      named: copyOf(ids[2]!),
      inconclusive: '',
      rewrite: REWRITE,
      excerpt: copyOf(ids[2]!).slice(400, 900),
      firstThree: copyOf(ids[2]!).split(/(?<=\.) /).slice(0, 3).join(' '),
    };

    it('always carries the disclaimer, exactly', () => {
      for (const p of Object.values(pastes)) expect(run(p).text.disclaimer).toBe('Evidence, not proof.');
      expect(run(pastes.named, []).text.disclaimer).toBe('Evidence, not proof.');
    });

    it('never says guilty', () => {
      for (const p of Object.values(pastes)) {
        const t = run(p).text;
        expect(JSON.stringify(t).toLowerCase()).not.toContain('guilty');
      }
    });

    it('writes a name as the author gave it, even one that says guilty (the decoder adds no such word itself)', () => {
      const bad = candidateIdForLabel('Guilty party');
      const withBad: Candidate[] = [{ id: bad, name: 'Guilty party' }, ...cands];
      const r = trace(TEXT, slots, render(TEXT, slots, codeword(key, bad, BLOCK, slots)), key, BLOCK, withBad);
      expect(r.named).toBe(bad);
      expect(r.text.verdict).toContain('Named: Guilty party.');
    });

    it('takes numbers from the score strings', () => {
      const r = run(pastes.named);
      const best = r.candidates[0]!;
      expect(r.text.evidence).toContain(best.text.matched);
      expect(r.text.evidence).toContain(best.text.odds);
      expect(r.text.verdict).toContain(best.text.odds);
      const second = r.candidates[1]!;
      expect(r.text.gap).toContain(second.text.odds);
    });

    it('says plainly that nothing was named when it is not', () => {
      expect(run(pastes.rewrite).text.verdict).toMatch(/inconclusive/i);
      expect(run(pastes.named).text.verdict).toMatch(/named/i);
    });
  });
});

describe('candidates and names', () => {
  const mixed: Candidate[] = [
    { id: 'acct:712020:9f1c-aaaa', name: 'Dana Reyes' },
    { id: candidateIdForLabel('Law firm, partner 2'), name: 'Law firm, partner 2' },
    { id: 'acct:557058:77de-bbbb', name: 'a viewer whose account can\'t be looked up' },
    { id: candidateIdForLabel('Board member 4'), name: 'Board member 4' },
    { id: 'acct:712020:0042-cccc', name: 'Sam Okafor' },
  ];
  const sentences = copyOf(mixed[0]!.id).split(/(?<=\.) /);
  const copy = (c: Candidate): string => copyOf(c.id);

  /** Every ready-made string in a result, in one list. */
  const strings = (r: ReturnType<typeof run>): string[] => Object.values(r.text).filter((x): x is string => x !== null);

  it('names the candidate by id and writes the name, never the id, in every string', () => {
    const r = run(copy(mixed[2]!), mixed);
    expect(r.verdict).toBe('named');
    expect(r.named).toBe(mixed[2]!.id);
    expect(r.text.verdict).toContain(mixed[2]!.name);
    expect(r.text.evidence).toContain(mixed[2]!.name);
    const runner = mixed.find((m) => m.id === r.candidates[1]!.candidateId)!;
    expect(r.text.gap).toContain(runner.name);
  });

  it('never prints an acct: or label: id, for every verdict', () => {
    const seen = new Set<string>();
    const pastes: [string, Candidate[]][] = [
      [copy(mixed[0]!), mixed],
      [copy(mixed[4]!), mixed],
      ['', mixed],
      [REWRITE, mixed],
      [copy(mixed[0]!), []],
      [TEXT, mixed],
    ];
    // Growing excerpts reach the shortlist band on the way to a full copy.
    for (let k = 1; k <= sentences.length; k++) pastes.push([sentences.slice(0, k).join(' '), mixed]);
    for (let k = 1; k <= sentences.length; k++) pastes.push([sentences.slice(-k).join(' '), mixed]);
    for (const [pasted, who] of pastes) {
      const r = run(pasted, who);
      seen.add(r.verdict);
      for (const str of strings(r)) {
        expect(str).not.toMatch(/acct:|label:/);
        for (const c of mixed) expect(str).not.toContain(c.id);
      }
      // Where a sentence speaks of a candidate, it uses the name.
      if (r.verdict === 'named' || r.verdict === 'shortlist') {
        const shown = mixed.find((m) => m.id === r.candidates[0]!.candidateId)!.name;
        expect(r.text.verdict).toContain(shown);
      }
    }
    expect([...seen].sort()).toEqual(['inconclusive', 'named', 'original', 'shortlist']);
  });

  it('writes every candidate of a shortlist by name', () => {
    for (let k = 1; k <= sentences.length; k++) {
      const r = run(sentences.slice(0, k).join(' '), mixed);
      if (r.verdict !== 'shortlist') continue;
      for (const c of r.candidates) {
        expect(r.text.verdict).toContain(mixed.find((m) => m.id === c.candidateId)!.name);
      }
      return;
    }
    throw new Error('no excerpt reached a shortlist');
  });

  it('refuses a candidate id listed twice, even with different names', () => {
    const twice: Candidate[] = [...cands, { id: cands[1]!.id, name: 'Somebody else' }];
    expect(() => run(copyOf(ids[2]!), twice)).toThrow(RangeError);
    expect(() => run(copyOf(ids[2]!), twice)).toThrow(/listed twice/);
  });

  it('allows an empty name and says "(no name)"', () => {
    const blank: Candidate[] = cands.map((c, i) => (i === 2 ? { ...c, name: '  ' } : c));
    const r = run(copyOf(ids[2]!), blank);
    expect(r.named).toBe(ids[2]);
    expect(r.text.verdict).toContain('(no name)');
    expect(r.text.verdict).not.toContain('label:');
  });

  it('allows two candidates with the same name, and numbers them so a sentence is not unclear', () => {
    const same: Candidate[] = cands.map((c, i) => (i === 2 || i === 3 ? { ...c, name: i === 2 ? 'Alex' : ' alex ' } : c));
    const rowName = (r: ReturnType<typeof run>, id: CandidateId): string => r.candidates.find((c) => c.candidateId === id)!.name;
    const r = run(copyOf(ids[3]!), same);
    expect(r.named).toBe(ids[3]);
    expect(r.text.verdict).toContain('Named: alex (2).');
    expect(rowName(r, ids[2]!)).toBe('Alex (1)');
    expect(rowName(r, ids[3]!)).toBe('alex (2)');
    // names that are not shared are untouched, whatever their rank
    for (const i of [0, 1, 4]) expect(rowName(r, ids[i]!)).toBe(`Board member ${i + 1}`);
    // the runner-up string uses that candidate's own row name, wherever it ranks
    expect(r.text.gap).toContain(`Next closest: ${r.candidates[1]!.name},`);
    const r2 = run(copyOf(ids[2]!), same);
    expect(r2.text.verdict).toContain('Named: Alex (1).');
    expect(rowName(r2, ids[3]!)).toBe('alex (2)');
    expect(r2.text.gap).toContain(`Next closest: ${r2.candidates[1]!.name},`);
  });

  it('matches on id, not on the order of the list or the name', () => {
    const swapped: Candidate[] = cands.map((c, i) => ({ id: c.id, name: `Name ${(i + 3) % 5}` }));
    const r = run(copyOf(ids[2]!), [...swapped].reverse());
    expect(r.named).toBe(ids[2]);
    expect(r.text.verdict).toContain(`Name ${(2 + 3) % 5}`);
  });
});

describe('names are unique, clean and on every row', () => {
  const alex = (names: string[]): Candidate[] => names.map((name, i) => ({ id: `label:x${i}` as CandidateId, name }));
  /** The display names, in the order given: each row is found by its id, never by its place in the ranking. */
  const shown = (names: string[]): string[] => {
    const cs = alex(names);
    const rows = run(copyOf(cs[0]!.id), cs).candidates;
    expect(rows).toHaveLength(cs.length);
    return cs.map((c) => rows.find((row) => row.candidateId === c.id)!.name);
  };
  const fold = (x: string): string => x.toLowerCase().replace(/\s+/g, ' ').trim();

  it('never shows two candidates under one display name, even when a literal name is "Alex (1)"', () => {
    const names = ['Alex', 'alex ', 'Alex (1)'];
    const out = shown(names);
    expect(new Set(out.map(fold)).size).toBe(3);
    // the candidate literally called "Alex (1)" keeps that name
    const cs = alex(names);
    const r = run(copyOf(cs[2]!.id), cs);
    expect(r.candidates.find((c) => c.candidateId === cs[2]!.id)!.name).toBe('Alex (1)');
    expect(r.text.verdict).toBe(`Named: Alex (1). The odds of a wrong match are ${r.candidates[0]!.text.odds}.`);
  });

  it('numbers only the names that are shared, and keeps every display name unique', () => {
    for (const names of [
      ['Sam', 'sam', 'SAM ', 'Sam (2)', 'Sam (3)'],
      ['A', 'a (1)', 'A', 'a (1)', 'a (2)'],
      ['x', 'y', 'x (1)', 'x', 'Y'],
    ]) {
      const out = shown(names);
      expect(new Set(out.map(fold)).size, names.join('|')).toBe(names.length);
    }
    expect(shown(['Dana', 'Eli', 'Dana']).sort()).toEqual(['Dana (1)', 'Dana (2)', 'Eli']);
  });

  it('puts the display name on every candidate row, matching the strings', () => {
    const r = run(copyOf(mixedC[0]!.id), mixedC);
    expect(r.candidates).toHaveLength(mixedC.length);
    for (const c of r.candidates) expect(c.name).toBe(mixedC.find((m) => m.id === c.candidateId)!.name);
    expect(r.text.verdict).toContain(r.candidates[0]!.name);
    expect(r.text.gap).toContain(r.candidates[1]!.name);
    // a shortlist's rows carry names too
    const sentencesC = copyOf(mixedC[0]!.id).split(/(?<=\.) /);
    for (let k = 1; k <= sentencesC.length; k++) {
      const sr = run(sentencesC.slice(0, k).join(' '), mixedC);
      for (const c of sr.candidates) expect(c.name.length).toBeGreaterThan(0);
      if (sr.verdict === 'shortlist') for (const c of sr.candidates) expect(sr.text.verdict).toContain(c.name);
    }
  });

  const mixedC: Candidate[] = [
    { id: 'acct:712020:9f1c-aaaa', name: 'Dana Reyes' },
    { id: candidateIdForLabel('Law firm, partner 2'), name: 'Law firm, partner 2' },
    { id: 'acct:557058:77de-bbbb', name: 'Sam Okafor' },
  ];

  it('strips bidi controls and zero-width characters, collapses space, and caps at 80 characters', () => {
    const [a, b, d] = shown(['Sa\u202Em\u200B  Ok\n\tafor\u2066', '\u200B\u200E\uFEFF', 'x'.repeat(3000)]);
    expect(a).toBe('Sam Ok afor');
    expect(b).toBe('(no name)');
    expect(shown(['x', '  ', 'y'])[1]).toBe('(no name)');
    // two blank names are two candidates with the same words, so they are numbered
    expect(new Set(shown(['\u200B', ' ', 'z'])).size).toBe(3);
    expect([...d!]).toHaveLength(80);
    expect(d!.endsWith('…')).toBe(true);
    const cs = alex(['Sa\u202Em\u200B Ok\u200Bafor', 'z'.repeat(500)]);
    const r = run(copyOf(cs[0]!.id), cs);
    const all = JSON.stringify([r.text, r.candidates.map((x) => x.name)]);
    expect(all).not.toMatch(/[\u202A-\u202E\u2066-\u2069\u200B-\u200F\uFEFF]/);
    expect(r.text.verdict).toContain('Named: Sam Okafor.');
  });

  it('treats two spellings of the same name (composed and decomposed accents) as the same name', () => {
    const [a, b, c] = shown(['Jos\u00e9', 'Jose\u0301', 'Eli']);
    expect(a).toBe('Jos\u00e9 (1)');
    expect(b).toBe('Jos\u00e9 (2)');
    expect(c).toBe('Eli');
    for (const x of [a, b]) expect(x).toBe(x!.normalize('NFC'));
    expect(shown(['Jose\u0301'])[0]).toBe('Jos\u00e9');
  });

  it('treats invisible letters and blanks as empty: Hangul fillers, braille blank, combining joiner', () => {
    for (const blank of ['\u3164', '\u3164\u3164 ', '\u2800', '\u115F\u1160', '\uFFA0', '\u034F', '\u180E', '\u2062\u2063', '\u00AD', '\u3164\u200B\u2800']) {
      expect(shown([blank, 'z'])[0], JSON.stringify(blank)).toBe('(no name)');
    }
    expect(shown(['A\u3164B', 'z'])[0]).toBe('AB');
    expect(shown(['\u3164', '\u2800', 'z'])).toEqual(['(no name) (1)', '(no name) (2)', 'z']);
  });

  it('keeps an emoji whole, and never leaves half of one at the cut', () => {
    const family = '\u{1F469}\u200D\u{1F469}\u200D\u{1F467}\u200D\u{1F466}';
    const heart = '\u2764\uFE0F';
    expect(shown([`Team ${family} ${heart}`, 'z'])[0]).toBe(`Team ${family} ${heart}`);
    // a stray joiner or selector is not kept
    expect(shown(['Sa\u200Dm\uFE0F', 'z'])[0]).toBe('Sam');
    const lone = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;
    const whole = (x: string): boolean => !lone.test(x) && !/\u200D\u2026$|\u200D$|\uFE0F\u2026$/.test(x);
    for (const pad of [63, 70, 72, 74, 75, 76, 77, 78, 79, 80]) {
      const [cut] = shown([`${'x'.repeat(pad)}${family}${family}tail`, 'z']);
      expect(cut!.endsWith('\u2026'), `pad ${pad}`).toBe(true);
      expect([...cut!].length, `pad ${pad}`).toBeLessThanOrEqual(80);
      expect(whole(cut!), `pad ${pad}`).toBe(true);
      // the part before the ellipsis is x's, the start of the tail and whole families only
      expect(cut!.slice(0, -1).replace(new RegExp(family, 'gu'), '').replace(/[xtail]/g, ''), `pad ${pad}`).toBe('');
    }
    const [many] = shown(['\u{1F600}'.repeat(100), 'z']);
    expect(lone.test(many!)).toBe(false);
    expect([...many!].length).toBe(80);
  });

  it('two long names that are the same after the cut are numbered, not merged', () => {
    const out = shown(['q'.repeat(200), 'q'.repeat(300)]);
    expect(out[0]).not.toBe(out[1]);
  });
});

describe('small wording fixes', () => {
  const many: Candidate[] = Array.from({ length: 11 }, (_, i) => ({ id: candidateIdForLabel(`copy ${i}`), name: `Copy ${i}` }));

  it('a shortlist of one does not claim there is no other candidate when others exist', () => {
    const c = copyOf(many[3]!.id).split(/(?<=\.) /);
    let seen = false;
    for (let k = 1; k <= c.length; k++) {
      const r = trace(TEXT, slots, c.slice(0, k).join(' '), key, BLOCK, many);
      if (r.verdict === 'shortlist' && r.candidates.length === 1) {
        seen = true;
        expect(r.text.gap).not.toMatch(/no other candidate/i);
        expect(r.text.gap).toMatch(/No other copy comes close/);
      }
    }
    // with a single candidate the old line is still right
    const solo = trace(TEXT, slots, copyOf(many[3]!.id), key, BLOCK, [many[3]!]);
    expect(solo.text.gap).toMatch(/no other candidate/i);
    if (!seen) expect(solo.candidates).toHaveLength(1);
  });

  it('with no candidates, a paste that was read does not say "No usable marks were read"', () => {
    const r = run(copyOf(ids[2]!), []);
    expect(r.found).toBeGreaterThan(0);
    expect(r.text.evidence).not.toMatch(/No usable marks/);
    expect(r.text.evidence).toMatch(/no copies to compare/i);
    // and an empty paste with no candidates still says nothing was read
    expect(run('', []).text.evidence).toMatch(/No usable marks/);
  });
});

describe('trace and the meter give one answer', () => {
  const memo = readFileSync(new URL('../../sim/fixtures/demo-memo.txt', import.meta.url), 'utf8');
  const memoSlots = findSlots(memo);
  const people = (n: number): Candidate[] =>
    Array.from({ length: n }, (_, i) => ({ id: candidateIdForLabel(`person ${i}`), name: `Person ${i}` }));

  it('on an empty paste, "more sentences" is exactly the meter\'s figure, for the demo and for the test text', () => {
    for (const n of [1, 5, 50, 500]) {
      const x = capacity(memo, memoSlots, n).leakSentencesNeeded;
      expect(x).not.toBeNull();
      expect(trace(memo, memoSlots, '', key, BLOCK, people(n)).moreSentencesNeeded, `demo, ${n}`).toBe(x);
    }
    const x = capacity(TEXT, slots, 5).leakSentencesNeeded;
    if (x !== null) expect(run('').moreSentencesNeeded).toBe(x);
  });

  it('on a partial paste, sentences pasted plus "more" is at least the meter\'s figure', () => {
    const sentences = memo.split(/(?<=[.!?]) +/);
    let checked = 0;
    for (const n of [5, 50]) {
      const cs = people(n);
      const copy = render(memo, memoSlots, codeword(key, cs[2]!.id, BLOCK, memoSlots));
      const parts = copy.split(/(?<=[.!?]["')\]]*)\s+/);
      const x = capacity(memo, memoSlots, n).leakSentencesNeeded!;
      for (const len of [2, 4, 7, 10, 15, 20, 25, 30, 35, 40, 50]) {
        for (let from = 0; from + len <= parts.length; from += 5) {
          const pasted = parts.slice(from, from + len).join(' ');
          const r = trace(memo, memoSlots, pasted, key, BLOCK, cs);
          if (r.verdict === 'named') {
            expect(r.moreSentencesNeeded).toBe(0);
            continue;
          }
          // a part holding only original-form marks cannot be told from the original (see trace-display tests)
          if (r.verdict === 'original') continue;
          checked++;
          expect(countSentences(pasted) + r.moreSentencesNeeded, `${n} candidates, ${len} sentences from ${from}`).toBeGreaterThanOrEqual(x);
        }
      }
    }
    expect(sentences.length).toBeGreaterThan(40);
    expect(checked).toBeGreaterThan(40);
  });
});

describe('more text needed', () => {
  const one = (marks: number): FamilyReach[] => [{ n: marks, readable: marks }];

  it('targets 1 in 100,000: a perfect single family of 21 marks names one of 5, 20 marks do not', () => {
    // 21 is odd, so the extra slot can sit in either state: 5 / (2 * C(21,10)) = 7.1e-6 < 1e-5.
    // 20 marks give 5 / C(20,10) = 2.7e-5, not enough. The old 1 in 1,000 line needed only 15.
    expect(leakNeeded(one(21), 21, 5, 0)).toEqual({ sentences: 21, marks: 21 });
    expect(leakNeeded(one(20), 20, 5, 0)).toBeNull();
  });

  it('needs more sentences for more candidates, and more for a higher flip rate', () => {
    const fams: FamilyReach[] = [{ n: 18, readable: 17 }, { n: 12, readable: 12 }, { n: 11, readable: 11 }, { n: 14, readable: 14 }];
    const at = (n: number, flip?: number) => leakNeeded(fams, 67, n, flip)!.sentences;
    expect(at(5)).toBeLessThanOrEqual(at(50));
    expect(at(50)).toBeLessThan(at(500));
    expect(at(5, 0.1)).toBeGreaterThan(at(5, 0.05));
  });

  it('uses the real families: four families need more marks than one family of the same size', () => {
    const four: FamilyReach[] = [{ n: 14, readable: 14 }, { n: 14, readable: 14 }, { n: 13, readable: 13 }, { n: 13, readable: 13 }];
    const single = leakNeeded(one(54), 54, 5)!;
    const real = leakNeeded(four, 54, 5)!;
    expect(real.marks).toBeGreaterThan(single.marks);
  });

  it('never rounds up what a leak holds: the marks counted are at most the share of the text', () => {
    const fams: FamilyReach[] = [{ n: 18, readable: 17 }, { n: 12, readable: 12 }, { n: 11, readable: 11 }, { n: 14, readable: 14 }];
    const r = leakNeeded(fams, 67, 5)!;
    expect(r.marks).toBeLessThanOrEqual((54 * r.sentences) / 67 + 1e-9);
  });

  it('gives null when the whole text cannot reach the line, or has no marks, or the flip rate is hopeless', () => {
    expect(leakNeeded(one(54), 54, 5, 0.5)).toBeNull();
    expect(leakNeeded([], 10, 5)).toBeNull();
    expect(leakNeeded(one(9), 9, 1, 0)).toBeNull(); // fewer than 10 marks never name anyone
    expect(leakNeeded(one(54), 54, 1e12)).toBeNull();
  });

  it('a trace of an empty paste says the meter\'s number of sentences', () => {
    const fams = readableFamilies(TEXT, slots);
    const need = leakNeeded(fams, SENTENCES.length, cands.length)!;
    expect(run('').moreSentencesNeeded).toBe(need.sentences);
    expect(run('').moreSentencesNeeded).toBeGreaterThan(0);
  });

  it('counts sentences', () => {
    expect(countSentences('One. Two! Three? Four.')).toBe(4);
    expect(countSentences('')).toBe(0);
    expect(countSentences('No full stop')).toBe(1);
    expect(countSentences('He said "stop." Then left.')).toBe(2);
  });
});

describe('the two-page demo document (sim/fixtures/demo-memo.txt)', () => {
  const memo = readFileSync(new URL('../../sim/fixtures/demo-memo.txt', import.meta.url), 'utf8');
  const memoSlots = findSlots(memo);
  const memoCopy = (id: CandidateId): string => render(memo, memoSlots, codeword(key, id, BLOCK, memoSlots));
  const memoRun = (pasted: string) => trace(memo, memoSlots, pasted, key, BLOCK, cands);

  it('has enough usable marks in all four families', () => {
    const fams = usableFamilies(memoSlots);
    expect([...fams.keys()].sort()).toEqual(['comma', 'content-a', 'content-b', 'word']);
    // The content slots (about 23 or 24) are split in halves that differ by at most one.
    const a = fams.get('content-a')!.length;
    const b = fams.get('content-b')!.length;
    expect(a + b).toBeGreaterThanOrEqual(22);
    expect(Math.abs(a - b)).toBeLessThanOrEqual(1);
    expect(a).toBeGreaterThanOrEqual(11);
    expect(b).toBeGreaterThanOrEqual(11);
    const usable = [...fams.values()].reduce((n, idx) => n + idx.length, 0);
    expect(usable).toBeGreaterThanOrEqual(45);
  });

  it('a full copy traced against 5 issued label copies names the right one, below the naming line', () => {
    const r = memoRun(memoCopy(ids[2]!));
    expect(r.verdict).toBe('named');
    expect(r.named).toBe(ids[2]);
    expect(r.candidates[0]!.candidateId).toBe(ids[2]);
    expect(r.candidates[0]!.falseMatch).toBeLessThan(NAMING_LINE);
    expect(r.candidates[0]!.falseMatch).toBeLessThan(1e-5);
    expect(r.moreSentencesNeeded).toBe(0);
  });

  it('names each of the five from their own full copy', () => {
    for (const id of ids) {
      const r = memoRun(memoCopy(id));
      expect(r.named, String(id)).toBe(id);
      expect(r.candidates[0]!.falseMatch, String(id)).toBeLessThan(NAMING_LINE);
    }
  });

  it('does not name anyone from the original, unmarked text', () => {
    expect(memoRun(memo).named).toBeNull();
  });
});
