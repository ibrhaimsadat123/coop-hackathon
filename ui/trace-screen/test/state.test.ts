import { describe, expect, it } from 'vitest';
import { evidenceLines, resultText, stateLabel, stepsFor, survivorsOf, verdictNotes, verdictWords } from '../src/state.js';
import type { TraceResponse, TraceResult } from '../src/types.js';

type Over = Omit<Partial<TraceResult>, 'text'> & { text?: Partial<TraceResult['text']> };

function result(over: Over): TraceResult {
  const base: TraceResult = {
    verdict: 'inconclusive',
    named: null,
    found: 5,
    setAside: 0,
    gapToRunnerUp: null,
    candidates: [],
    unjudged: 0,
    slots: { total: 55, found: 5, setAside: 0 },
    moreSentencesNeeded: 34,
    text: {
      verdict: 'Inconclusive: the pasted text does not point to any one copy.',
      evidence: 'E.',
      gap: 'G.',
      moreText: 'M.',
      disclaimer: 'Evidence, not proof.',
      unjudged: null,
      matchesOriginal: null,
    },
  };
  return { ...base, ...over, text: { ...base.text, ...over.text } } as TraceResult;
}

const cand = (name: string) => ({
  candidateId: `label:${name.toLowerCase()}` as const,
  name,
  matched: 54,
  found: 54,
  falseMatch: 1e-12,
  text: { matched: 'matched 54 of 54 marks', odds: 'less than 1 in 1,000,000,000' },
});

const copies = ['Board member 1', 'Board member 2', 'Board member 3', 'Auditor'];
const wrap = (r: TraceResult): TraceResponse => ({ result: r, copies, pastedCharacters: 5762 });

describe('state labels', () => {
  it('are neutral and one per verdict', () => {
    expect(stateLabel(result({ verdict: 'named' }))).toBe('NAMED');
    expect(stateLabel(result({ verdict: 'shortlist' }))).toBe('SHORTLIST');
    expect(stateLabel(result({ verdict: 'inconclusive' }))).toBe('INCONCLUSIVE');
    expect(stateLabel(result({ verdict: 'original' }))).toBe('ORIGINAL TEXT');
    for (const v of ['named', 'shortlist', 'inconclusive', 'original'] as const) {
      expect(stateLabel(result({ verdict: v }))).not.toMatch(/CONFIRM|MATCH|GUILTY|CAUGHT/);
    }
  });
});

describe('steps', () => {
  it('show plain integers from the result once it is in', () => {
    const r = result({ verdict: 'named', slots: { total: 55, found: 54, setAside: 2 } });
    const steps = stepsFor(wrap(r), 0);
    expect(steps.map((s) => s.n)).toEqual(['01', '02', '03', '04', '05']);
    expect(steps[0]!.outcome).toBe('5762 CHARACTERS');
    expect(steps[1]!.outcome).toBe('54 / 55 READ, 2 SET ASIDE');
    expect(steps[3]!.label).toBe('COMPARE 4 COPIES');
    expect(steps[3]!.active).toBe('COMPARING 4 COPIES');
    expect(steps[3]!.outcome).toBe('4 SCORED');
    expect(steps[4]!.outcome).toBe('MET');
  });

  it('have no outcome before the decoder answers', () => {
    const steps = stepsFor(null, 12);
    expect(steps.every((s) => s.outcome === '')).toBe(true);
    expect(steps[3]!.label).toBe('COMPARE 12 COPIES');
  });

  it('say what happened for the original, unjudged and matches-so-far cases', () => {
    const orig = stepsFor(wrap(result({ verdict: 'original' })), 0);
    expect(orig[2]!.outcome).toBe('ORIGINAL TEXT');
    expect(orig[3]!.outcome).toBe('NOT NEEDED');
    expect(orig[4]!.outcome).toBe('NOT NEEDED');

    const none = stepsFor(wrap(result({ unjudged: 4, slots: { total: 55, found: 0, setAside: 0 } })), 0);
    expect(none[2]!.outcome).toBe('NO MARKS TO CHECK');
    expect(none[3]!.outcome).toBe('4 UNJUDGED');
    expect(none[4]!.outcome).toBe('NOT MET');

    const soFar = stepsFor(wrap(result({ text: { matchesOriginal: 'x' } })), 0);
    expect(soFar[2]!.outcome).toBe('MATCHES SO FAR');
  });
});

describe('subtraction', () => {
  it('keeps only the named copy lit', () => {
    const r = result({ verdict: 'named', candidates: [cand('Board member 3'), cand('Auditor')] });
    expect([...survivorsOf(wrap(r))]).toEqual(['Board member 3']);
  });
  it('keeps the shortlist members, in place', () => {
    const r = result({ verdict: 'shortlist', candidates: [cand('Board member 2'), cand('Auditor')] });
    expect(survivorsOf(wrap(r))).toEqual(new Set(['Board member 2', 'Auditor']));
  });
  it('rules nobody out when inconclusive, and everybody out for the original', () => {
    expect(survivorsOf(wrap(result({ verdict: 'inconclusive' }))).size).toBe(4);
    expect(survivorsOf(wrap(result({ verdict: 'original' }))).size).toBe(0);
  });
});

describe('decoder strings are shown verbatim', () => {
  it('splits the verdict without changing a character and flags the name', () => {
    const sentence = 'Named: Board member 3. The odds of a wrong match are less than 1 in 1,000,000,000.';
    const r = result({ verdict: 'named', candidates: [cand('Board member 3')], text: { verdict: sentence } });
    const words = verdictWords(r);
    expect(words.map((w) => w.text).join(' ')).toBe(sentence);
    expect(words.filter((w) => w.isName).map((w) => w.text)).toEqual(['Board', 'member', '3.']);
    expect(words.filter((w) => w.keep !== null && !w.isName).map((w) => w.text)).toEqual(['1', 'in', '1,000,000,000.']);
    expect(new Set(words.filter((w) => w.isName).map((w) => w.keep)).size).toBe(1);
  });

  it('keeps each shortlist name whole, as its own group, without changing the text', () => {
    const sentence = 'Not enough evidence to name one copy. Possible copies: Board member 2, Outside counsel.';
    const r = result({ verdict: 'shortlist', candidates: [cand('Board member 2'), cand('Outside counsel'), cand('Auditor')], text: { verdict: sentence } });
    const words = verdictWords(r);
    expect(words.map((w) => w.text).join(' ')).toBe(sentence);
    expect(words.some((w) => w.isName)).toBe(false);
    const groups = new Map<number, string[]>();
    for (const w of words) if (w.keep !== null) groups.set(w.keep, [...(groups.get(w.keep) ?? []), w.text]);
    expect([...groups.values()]).toEqual([['Board', 'member', '2,'], ['Outside', 'counsel.']]);
  });

  it('flags nothing when no copy is named', () => {
    const r = result({});
    expect(verdictWords(r).some((w) => w.isName)).toBe(false);
    expect(verdictWords(r).map((w) => w.text).join(' ')).toBe(r.text.verdict);
  });

  it('shows the unjudged and matches-original lines only when the decoder gives them', () => {
    expect(verdictNotes(result({}))).toEqual([]);
    expect(verdictNotes(result({ text: { unjudged: 'U.', matchesOriginal: 'O.' } }))).toEqual(['U.', 'O.']);
  });

  it('copies every decoder string, ending with the disclaimer', () => {
    const r = result({});
    expect(evidenceLines(r)).toEqual(['E.', 'G.', 'M.']);
    expect(resultText(r).split('\n').at(-1)).toBe('Evidence, not proof.');
  });
});
