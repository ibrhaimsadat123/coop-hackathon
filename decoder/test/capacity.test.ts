import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { capacity, looksEnglish, MIN_SENTENCES, MIN_WORDS, ROUGH_GUIDE } from '../src/capacity.js';
import { codeword, usableFamilies } from '../src/codeword.js';
import { align } from '../src/align.js';
import { render } from '../src/render.js';
import { findSlots } from '../src/slots.js';
import { trace } from '../src/trace.js';
import { copiesDistinguishable, leakNeeded, type FamilyReach } from '../src/reach.js';
import { readableFamilies, readableMarks } from '../src/readable.js';
import type { Slot } from '../src/types.js';

const memo = readFileSync(new URL('../../sim/fixtures/demo-memo.txt', import.meta.url), 'utf8');
const memoSlots = findSlots(memo);
const METER = /^\d+ marks, tells apart [\d,]+ copies at 1 in 100,000, a leak needs about \d+ sentences$/;

/** The first `n` slots of each family: a smaller, still balanced-ready list of the same text. */
const firstOfEach = (slots: Slot[], n: number): Slot[] => {
  const taken = new Map<string, number>();
  return slots.filter((s) => {
    const k = taken.get(s.family) ?? 0;
    taken.set(s.family, k + 1);
    return k < n;
  });
};

describe('capacity on the two-page demo document', () => {
  it('is ok for 5 candidates, and the meter line is the ready-made string', () => {
    const r = capacity(memo, memoSlots, 5);
    expect(r.level).toBe('ok');
    expect(r.english).toBe(true);
    expect(r.refused).toBeNull();
    expect(r.text.warning).toBeNull();
    expect(r.text.meter).toMatch(METER);
    expect(r.candidateCount).toBe(5);
    expect(r.sentences).toBe(67);
    expect(r.usableMarks).toBeGreaterThanOrEqual(45);
    expect(r.text.meter.startsWith(`${r.usableMarks} marks, tells apart `)).toBe(true);
    expect(r.text.meter.endsWith(`a leak needs about ${r.leakSentencesNeeded} sentences`)).toBe(true);
    expect(r.leakSentencesNeeded).toBeLessThan(r.sentences);
  });

  it('counts only marks align can read back: a slot with a repeated context does not count', () => {
    const usable = [...new Set(memoSlots.map((s) => s.family))].length;
    expect(usable).toBe(4);
    const raw = memoSlots.length; // every slot findSlots proposes, in families of 4 or more
    const r = capacity(memo, memoSlots, 5);
    expect(r.usableMarks).toBeLessThanOrEqual(raw);
    // the same count align gives on the clean text
    expect(r.usableMarks).toBe(align(memo, memoSlots, memo).filter((x) => x !== null).length);
    // the memo twice over: every context now occurs twice, so nothing can be read back
    const twice = `${memo}\n${memo}`;
    const t = capacity(twice, findSlots(twice), 5);
    expect(t.usableMarks).toBe(0);
    expect(t.level).toBe('refuse');
  });

  it('does not count slots set aside as a tiny family', () => {
    // a family with fewer than 4 slots carries no mark, even though align can read it
    const three = memoSlots.filter((s) => s.family === 'comma').slice(0, 3);
    expect(readableMarks(memo, three)).toBe(0);
    expect(capacity(memo, three, 5).usableMarks).toBe(0);
    // three more word slots under a family of their own are left out of the count
    const base = firstOfEach(memoSlots, 8);
    const ids = new Set(base.map((s) => s.id));
    const extra = memoSlots.filter((s) => s.family === 'word' && !ids.has(s.id)).slice(0, 3).map((s) => s.id);
    const withTiny = memoSlots
      .filter((s) => ids.has(s.id) || extra.includes(s.id))
      .map((s) => (extra.includes(s.id) ? { ...s, family: 'tiny' } : s));
    expect(withTiny.filter((s) => s.family === 'tiny')).toHaveLength(3);
    expect(capacity(memo, withTiny, 5).usableMarks).toBe(capacity(memo, base, 5).usableMarks);
  });

  it('needs more sentences for more candidates', () => {
    const at = (n: number) => capacity(memo, memoSlots, n).leakSentencesNeeded!;
    expect(at(5)).toBeLessThan(at(50));
    expect(at(50)).toBeLessThan(at(500));
    expect(at(1)).toBeLessThanOrEqual(at(5));
  });

  it('turns from ok to warn to refuse as the candidate count grows, and says why', () => {
    expect(capacity(memo, memoSlots, 50).level).toBe('ok');
    const warn = capacity(memo, memoSlots, 500);
    expect(warn.level).toBe('warn');
    expect(warn.refused).toBeNull();
    expect(warn.text.meter).toMatch(METER);
    expect(warn.text.warning).toMatch(/Marginal/);
    expect(warn.text.warning).toMatch(/about 72% of the text \(48 of 67 sentences\)/);
    expect(warn.text.warning).not.toMatch(/almost the whole/);
    const refuse = capacity(memo, memoSlots, 1e9);
    expect(refuse.level).toBe('refuse');
    expect(refuse.refused).toMatch(/Too few marks/);
    expect(refuse.text.warning).toBe(refuse.refused);
    expect(refuse.leakSentencesNeeded).toBeNull();
    expect(refuse.text.meter).toMatch(/^56 marks, tells apart [\d,]+ copies at 1 in 100,000, even a leak of the whole text is not enough$/);
  });

  it('uses the real families and the same odds code as trace', () => {
    const r = capacity(memo, memoSlots, 5);
    const fams = readableFamilies(memo, memoSlots);
    expect(fams).toHaveLength(4);
    expect(fams.reduce((n, f) => n + f.readable, 0)).toBe(r.usableMarks);
    expect(r.leakSentencesNeeded).toBe(leakNeeded(fams, r.sentences, 5)!.sentences);
    expect(r.copiesDistinguishable).toBe(copiesDistinguishable(fams));
    // M copies pass the line with the whole text, and one more copy does not
    const m = r.copiesDistinguishable;
    expect(leakNeeded(fams, r.sentences, m)).not.toBeNull();
    expect(leakNeeded(fams, r.sentences, m + 1)).toBeNull();
    expect(m).toBeLessThan(1e7); // the one-family model said 26 million; four real families allow about 7 million at 56 marks
  });
});

describe('copiesDistinguishable', () => {
  const one = (marks: number): FamilyReach[] => [{ n: marks, readable: marks }];

  it('is 0 below 10 marks, grows with marks, shrinks with the flip rate', () => {
    expect(copiesDistinguishable(one(9))).toBe(0);
    expect(copiesDistinguishable(one(21), 0)).toBeGreaterThanOrEqual(5);
    expect(copiesDistinguishable(one(20), 0)).toBeLessThan(5);
    expect(copiesDistinguishable(one(40))).toBeGreaterThan(copiesDistinguishable(one(30)));
    expect(copiesDistinguishable(one(40), 0.1)).toBeLessThan(copiesDistinguishable(one(40), 0.05));
    expect(copiesDistinguishable(one(40), 0.5)).toBe(0);
    expect(copiesDistinguishable([])).toBe(0);
  });

  it('is capped at a billion', () => {
    expect(copiesDistinguishable(one(200))).toBe(1e9);
  });
});

describe('capacity refuses', () => {
  it('a 2-sentence text, with a reason', () => {
    const text = 'The team met in order to review the plan, and agreed that it is sound. Staff will report back next week.';
    const r = capacity(text, findSlots(text), 5);
    expect(r.level).toBe('refuse');
    expect(r.refused).toMatch(/too short/i);
    expect(r.refused).toContain(`${MIN_SENTENCES} sentences`);
    expect(r.text.warning).toBe(r.refused);
    expect(r.english).toBe(true);
  });

  it('a long enough text with fewer than 5 sentences or 100 words', () => {
    const fewWords = `${Array.from({ length: 12 }, () => 'The team agreed that the plan is sound and the budget is fine.').join(' ')}`;
    expect(fewWords.split(/\s+/).length).toBeGreaterThan(MIN_WORDS);
    const oneSentence = Array.from({ length: 30 }, () => 'the plan and the budget are fine for all of us').join(', ') + '.';
    expect(capacity(oneSentence, [], 5).refused).toMatch(/too short/i);
  });

  it('an empty text', () => {
    const r = capacity('', [], 5);
    expect(r.level).toBe('refuse');
    expect(r.refused).toMatch(/no text/i);
    expect(r.usableMarks).toBe(0);
  });

  const french =
    "Le comité a examiné la proposition et a trouvé que l'approche était solide. Les membres ont demandé plus de détails sur le fournisseur, " +
    "l'entrepôt, le transporteur et le dépôt. Le personnel a dit que le travail se poursuivra pendant le trimestre. Le responsable pense que " +
    "la méthode est bonne et croit que l'équipe peut la livrer à temps. Tout le monde a accepté de se réunir le mois prochain pour vérifier " +
    "les progrès par rapport au plan. Le rapport couvre aussi la formation, le recrutement, le budget et le calendrier pour toute l'année. " +
    "Les auditeurs ont examiné les factures, les reçus, les contrats et les bons de livraison avant la fin du mois dernier.";

  it('French text: not English, refused, and says why', () => {
    expect(french.split(/\s+/).length).toBeGreaterThanOrEqual(MIN_WORDS);
    const r = capacity(french, findSlots(french), 5);
    expect(r.english).toBe(false);
    expect(r.level).toBe('refuse');
    expect(r.refused).toMatch(/English/);
    expect(r.text.warning).toBe(r.refused);
    expect(r.text.meter).toMatch(/not English/);
  });

  it('other languages and scripts', () => {
    const samples = [
      'Der Ausschuss hat den Vorschlag geprüft und festgestellt, dass der Ansatz solide ist. Die Mitglieder baten um mehr Einzelheiten über den Lieferanten und das Lager.',
      'El comité examinó la propuesta y encontró que el enfoque era sólido. Los miembros pidieron más detalles sobre el proveedor, el almacén y el transportista.',
      'Il comitato ha esaminato la proposta e ha ritenuto che l’approccio fosse solido. I membri hanno chiesto maggiori dettagli sul fornitore e sul magazzino.',
      'قامت اللجنة بمراجعة الاقتراح ووجدت أن النهج سليم. وطلب الأعضاء مزيدا من التفاصيل حول المورد والمستودع.',
      'Комитет рассмотрел предложение и счёл подход разумным. Члены попросили больше подробностей о поставщике и складе.',
    ];
    for (const s of samples) expect(looksEnglish(s), s).toBe(false);
  });

  it('plain English passes, including text with names and numbers', () => {
    expect(looksEnglish('The committee reviewed the proposal and found that the approach is sound.')).toBe(true);
    expect(looksEnglish(memo)).toBe(true);
    expect(looksEnglish('')).toBe(false);
    expect(looksEnglish('1234 5678 9012')).toBe(false);
  });

  it('a text with too few marks, with a reason that gives the numbers (refuse), and a marginal one (warn)', () => {
    const few = firstOfEach(memoSlots, 6);
    const r = capacity(memo, few, 5);
    expect(leakNeeded(readableFamilies(memo, few), r.sentences, 5)).toBeNull();
    expect(r.level).toBe('refuse');
    expect(r.refused).toMatch(/Too few marks/);
    expect(r.refused).toContain(`${r.usableMarks} readable marks`);
    const marginal = capacity(memo, firstOfEach(memoSlots, 10), 5);
    const needed = leakNeeded(readableFamilies(memo, firstOfEach(memoSlots, 10)), marginal.sentences, 5)!;
    expect(marginal.usableMarks).toBeGreaterThanOrEqual(needed.marks);
    expect(marginal.usableMarks).toBeLessThan(needed.marks * 1.5);
    expect(marginal.level).toBe('warn');
    expect(marginal.refused).toBeNull();
    expect(marginal.text.warning).toMatch(/Marginal/);
  });

  it('says why when every family is too small to carry a mark', () => {
    const parts = memo.split(/(?<=\.) /);
    // the longest opening in which no family has reached 4 slots yet
    let opening = '';
    for (let n = 5; n <= 12; n++) {
      const candidate = parts.slice(0, n).join(' ');
      if (usableFamilies(findSlots(candidate)).size > 0) break;
      opening = candidate;
    }
    const s = findSlots(opening);
    expect(s.length).toBeGreaterThan(0);
    expect(opening.split(/\s+/).length).toBeGreaterThanOrEqual(MIN_WORDS);
    expect(usableFamilies(s).size).toBe(0);
    const r = capacity(opening, s, 5);
    expect(r.level).toBe('refuse');
    expect(r.refused).toMatch(/fewer than 4 slots/);
    expect(r.refused).not.toMatch(/no readable marks/);
    // slots whose contexts repeat are a different reason
    const twice = `${memo}\n${memo}`;
    expect(capacity(twice, findSlots(twice), 5).refused).toMatch(/no readable marks/);
  });

  it('a text with no slots at all', () => {
    const r = capacity(memo, [], 5);
    expect(r.level).toBe('refuse');
    expect(r.usableMarks).toBe(0);
    expect(r.leakSentencesNeeded).toBeNull();
    expect(r.text.meter).toMatch(/no readable marks/);
  });

  it('a zero candidate count is treated as one copy, and a bad count is refused loudly', () => {
    expect(capacity(memo, memoSlots, 0).candidateCount).toBe(1);
    expect(capacity(memo, memoSlots, 5.9).candidateCount).toBe(5);
    for (const bad of [-1, NaN, Infinity]) expect(() => capacity(memo, memoSlots, bad)).toThrow(RangeError);
  });
});

describe('capacity refusal guidance', () => {
  it('gives the rough guide and the actual and minimum counts for short text', () => {
    const r = capacity('The team has a plan. We will share it.', [], 5);
    expect(r.refused).toContain(ROUGH_GUIDE);
    expect(r.refused).toContain(`2 sentences, 9 words; the minimum checked is ${MIN_SENTENCES} sentences and ${MIN_WORDS} words`);
  });

  it('gives the rough guide and the slot threshold when every family is too small', () => {
    const r = capacity(memo, firstOfEach(memoSlots, 3), 5);
    expect(r.refused).toContain(ROUGH_GUIDE);
    expect(r.refused).toContain('Every family of swaps has fewer than 4 slots');
  });

  it('gives the rough guide when there are no readable marks', () => {
    const twice = `${memo}\n${memo}`;
    const r = capacity(twice, findSlots(twice), 5);
    expect(r.refused).toContain(ROUGH_GUIDE);
    expect(r.refused).toContain('No amount of this text can name one copy: it has no readable marks.');
  });

  it('gives the rough guide and the mark and copy counts when there are too few marks', () => {
    const r = capacity(memo, memoSlots, 1_000_000_000);
    expect(r.refused).toContain(ROUGH_GUIDE);
    expect(r.refused).toContain('56 readable marks cannot name one of 1,000,000,000 copies at 1 in 100,000');
  });
});

describe('slots that do not fit the text', () => {
  it('are refused by capacity and trace, not read as garbage', () => {
    const other = 'A short text.';
    expect(() => capacity(other, memoSlots, 5)).toThrow(RangeError);
    const key = new Uint8Array(32);
    expect(() => trace(other, memoSlots, other, key, 'bv', [])).toThrow(RangeError);
    const [a, b] = [memoSlots[0]!, memoSlots[1]!];
    expect(() => capacity(memo, [b, a], 5)).toThrow(/does not fit/);
  });

  it('an edited text of about the same length is refused too: each span must hold one of its two forms', () => {
    const s = memoSlots[10]!;
    const edited = memo.slice(0, s.start) + 'x'.repeat(s.end - s.start) + memo.slice(s.end);
    expect(edited).toHaveLength(memo.length);
    const key = new Uint8Array(32);
    expect(() => capacity(edited, memoSlots, 5)).toThrow(/does not fit/);
    expect(() => trace(edited, memoSlots, edited, key, 'bv', [])).toThrow(/does not fit/);
    expect(() => render(edited, memoSlots, new Uint8Array(memoSlots.length))).toThrow(/does not fit/);
    // a changed span that is the other stored form is fine
    const f = memoSlots.find((x) => x.forms[1].length > 0)!;
    const alt = memo.slice(0, f.start) + f.forms[1 - f.original] + memo.slice(f.end);
    expect(() => readableFamilies(alt, [{ ...f, end: f.start + f.forms[1 - f.original].length }])).not.toThrow();
  });
});

describe('capacity on unticked slots', () => {
  it('works on any subset, and its mark count is exactly what a render and align of that subset read back', () => {
    const subset = memoSlots.filter((_, i) => i % 5 !== 2);
    const r = capacity(memo, subset, 5);
    expect(r.usableMarks).toBe(readableMarks(memo, subset));
    const usable = new Set([...usableFamilies(subset).values()].flat());
    for (const fill of [1, 2, 3]) {
      const cw = codeword(new Uint8Array(32).fill(fill), `label:x${fill}`, 'bv', subset);
      const read = align(memo, subset, render(memo, subset, cw));
      const readIndexes = read.flatMap((v, i) => (v !== null && usable.has(i) ? [i] : []));
      // the same slots, not just as many: every slot a real copy gives back is one capacity counted
      expect(readIndexes).toHaveLength(r.usableMarks);
      const clean = align(memo, subset, memo).flatMap((v, i) => (v !== null && usable.has(i) ? [i] : []));
      expect(readIndexes).toEqual(clean);
    }
  });

  it('counts fewer marks as more slots are dropped', () => {
    const all = capacity(memo, memoSlots, 5).usableMarks;
    const some = capacity(memo, memoSlots.filter((_, i) => i % 3 !== 0), 5).usableMarks;
    expect(some).toBeLessThan(all);
  });
});
