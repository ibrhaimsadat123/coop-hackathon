/**
 * Trace a pasted passage back to a candidate: align the paste to the slots, score it against every
 * candidate's codeword, and fill in the ready-made strings (ADR 0001, point 7). Numbers in the
 * strings come from score.ts (matched text, odds from formatOdds) and nowhere else.
 */
import { align } from './align.js';
import { codeword, usableFamilies, type Candidate, type CandidateId, type Codeword } from './codeword.js';
import { logFamilyMatchDist, logTailAtLeast } from './odds.js';
import { checkSlots, readableMarks } from './readable.js';
import { NAMING_LINE, score, type Score } from './score.js';
import type { Slot } from './types.js';

export interface TraceResult extends Score {
  /** total: slots in usable families (the ones that can carry a mark); found and setAside as in Score. */
  slots: { total: number; found: number; setAside: number };
  /** Whole sentences of leaked text still needed to name one candidate; 0 if named or if more text cannot help. */
  moreSentencesNeeded: number;
  text: {
    verdict: string;
    evidence: string;
    gap: string;
    moreText: string;
    disclaimer: 'Evidence, not proof.';
  };
}

/** Until the real copy tests (Task 10) measure it: 1 mark in 20 changes on the way. */
export const DEFAULT_FLIP_RATE = 0.05;
/** score.ts never names anyone with fewer kept marks than this. */
const MIN_MARKS = 10;
const MAX_MARKS = 200;

const marksCache = new Map<string, number | null>();

/**
 * The smallest number of marks for which a leak that flips `flipRate` of them would reach the
 * 1 in 100,000 line with this many candidates, using the same exact balanced odds as score.ts.
 * Null if even MAX_MARKS marks cannot get there. Pure, so capacity can reuse it.
 */
export function marksNeeded(candidateCount: number, flipRate: number = DEFAULT_FLIP_RATE): number | null {
  const n = Math.max(1, Math.floor(candidateCount));
  if (!(flipRate >= 0 && flipRate < 0.5)) return null;
  const cacheKey = `${n}|${flipRate}`;
  if (marksCache.has(cacheKey)) return marksCache.get(cacheKey)!;
  let result: number | null = null;
  for (let m = MIN_MARKS; m <= MAX_MARKS; m++) {
    const flips = Math.ceil(m * flipRate - 1e-9);
    const dist = logFamilyMatchDist({ n: m, ones: Math.ceil(m / 2), zeros: Math.floor(m / 2) });
    const logFalse = Math.log(n) + logTailAtLeast(dist, m - flips);
    if (logFalse < Math.log(NAMING_LINE)) {
      result = m;
      break;
    }
  }
  marksCache.set(cacheKey, result);
  return result;
}

/**
 * Whole sentences still needed, given the marks already read and how many marks a sentence carries.
 * Null when more text cannot help (no marks per sentence) or the line cannot be reached.
 */
export function moreSentencesNeeded(
  marksHave: number,
  marksPerSentence: number,
  candidateCount: number,
  flipRate: number = DEFAULT_FLIP_RATE,
): number | null {
  if (!(marksPerSentence > 0) || !Number.isFinite(marksPerSentence)) return null;
  const need = marksNeeded(candidateCount, flipRate);
  if (need === null) return null;
  return Math.ceil(Math.max(0, need - marksHave) / marksPerSentence);
}

/** Above this many copies the meter just says "more than". */
export const MAX_COPIES = 1e9;

/**
 * The largest number of copies a text with this many readable marks can tell apart at the naming
 * line, when a full leak of it has `flipRate` of its marks changed on the way. The inverse of
 * marksNeeded, from the same exact odds. 0 if the marks are too few to name anyone at all (fewer
 * than MIN_MARKS); MAX_COPIES if it is more than that.
 */
export function copiesDistinguishable(marks: number, flipRate: number = DEFAULT_FLIP_RATE): number {
  const m = Math.min(Math.floor(marks), MAX_MARKS);
  if (!(flipRate >= 0 && flipRate < 0.5) || !(m >= MIN_MARKS)) return 0;
  const flips = Math.ceil(m * flipRate - 1e-9);
  const dist = logFamilyMatchDist({ n: m, ones: Math.ceil(m / 2), zeros: Math.floor(m / 2) });
  // n copies pass while n * tail < NAMING_LINE.
  const logLimit = Math.log(NAMING_LINE) - logTailAtLeast(dist, m - flips);
  if (logLimit >= Math.log(MAX_COPIES)) return MAX_COPIES;
  return Math.max(0, Math.ceil(Math.exp(logLimit) - 1e-9) - 1);
}

/** Sentences end at . ! or ? (and any closing quote or bracket) followed by white space. */
export function countSentences(text: string): number {
  return text.split(/(?<=[.!?]["')\]]*)\s+/).filter((s) => s.trim() !== '').length;
}

/** What a sentence says when the author gave a candidate no name. */
const NO_NAME = '(no name)';

/**
 * The words that stand for each candidate in a sentence: the name as given. A blank name reads
 * "(no name)". If several candidates share a name (compared without regard to case or spacing),
 * each gets its number in the list, "Alex (1)", "Alex (2)", so a sentence never leaves it unclear
 * which one it means. The raw id never appears.
 */
function displayNames(candidates: Candidate[]): Map<CandidateId, string> {
  const shown = candidates.map((c) => c.name.trim().replace(/\s+/g, ' ') || NO_NAME);
  const folded = shown.map((n) => n.toLowerCase());
  const seen = new Map<string, number>();
  const out = new Map<CandidateId, string>();
  candidates.forEach((c, i) => {
    const same = folded.filter((f) => f === folded[i]).length;
    const nth = (seen.get(folded[i]!) ?? 0) + 1;
    seen.set(folded[i]!, nth);
    out.set(c.id, same > 1 ? `${shown[i]} (${nth})` : shown[i]!);
  });
  return out;
}

export function trace(
  text: string,
  slots: Slot[],
  pasted: string,
  key: Uint8Array,
  blockVersionId: string,
  candidates: Candidate[],
): TraceResult {
  checkSlots(text, slots);
  const ids = candidates.map((c) => c.id);
  const dup = ids.find((id, i) => ids.indexOf(id) !== i);
  if (dup !== undefined) throw new RangeError(`trace: candidate id listed twice: ${dup}`);
  const names = displayNames(candidates);
  const who = (id: CandidateId): string => names.get(id) ?? NO_NAME;
  const codewords = new Map<CandidateId, Codeword>(
    ids.map((id) => [id, codeword(key, id, blockVersionId, slots)]),
  );
  const result = score(slots, align(text, slots, pasted), codewords);

  const usable = [...usableFamilies(slots).values()].reduce((n, idx) => n + idx.length, 0);
  // Marks per sentence counts only marks align can read, the same count the capacity meter uses.
  const marksPerSentence = readableMarks(text, slots) / Math.max(1, countSentences(text));
  const more =
    result.verdict === 'named'
      ? 0
      : moreSentencesNeeded(result.found - result.setAside, marksPerSentence, candidates.length);

  const best = result.candidates[0];
  const runner = result.candidates[1];
  const readNothing = !best || best.found === 0;

  let verdict: string;
  let evidence: string;
  if (result.verdict === 'named' && result.named && best) {
    verdict = `Named: ${who(result.named)}. The odds of a wrong match are ${best.text.odds}.`;
    evidence = `${who(best.candidateId)}: ${best.text.matched}, odds of a wrong match ${best.text.odds}.`;
  } else if (result.verdict === 'shortlist') {
    verdict = `Not enough evidence to name one copy. Possible copies: ${result.candidates.map((c) => who(c.candidateId)).join(', ')}.`;
    evidence = `Best match: ${best!.text.matched}, odds of a wrong match ${best!.text.odds}. Not enough to name one copy.`;
  } else {
    verdict =
      candidates.length === 0
        ? 'Inconclusive: there are no candidates to compare with.'
        : readNothing
          ? 'Inconclusive: no marks could be read from the pasted text.'
          : 'Inconclusive: the pasted text does not point to any one copy.';
    evidence = readNothing
      ? 'No usable marks were read from the pasted text.'
      : `Closest match: ${best.text.matched}, odds of a wrong match ${best.text.odds}. Not enough to name anyone.`;
  }

  const gap =
    result.verdict === 'inconclusive' || !runner
      ? runner
        ? 'No copy stands out from the others.'
        : 'There is no other candidate to compare with.'
      : `Next closest: ${who(runner.candidateId)}, ${runner.text.matched}, odds of a wrong match ${runner.text.odds}.`;

  const moreText =
    result.verdict === 'named'
      ? 'No more text is needed.'
      : more === null
        ? 'This text has too few marks for more leaked text to help.'
        : more === 0
          ? 'The marks read so far are about enough, but this passage does not point to one copy.'
          : `About ${more} more ${more === 1 ? 'sentence' : 'sentences'} of the leak would be needed to name one copy.`;

  return {
    ...result,
    slots: { total: usable, found: result.found, setAside: result.setAside },
    moreSentencesNeeded: more ?? 0,
    text: { verdict, evidence, gap, moreText, disclaimer: 'Evidence, not proof.' },
  };
}
