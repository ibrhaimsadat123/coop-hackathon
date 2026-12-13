/**
 * Trace a pasted passage back to a candidate: align the paste to the slots, score it against every
 * candidate's codeword, and fill in the ready-made strings (ADR 0001, point 7). Numbers in the
 * strings come from score.ts (matched text, odds from formatOdds) and nowhere else.
 */
import { align } from './align.js';
import { codeword, usableFamilies, type Candidate, type CandidateId, type Codeword } from './codeword.js';
import { sentencesStillNeeded } from './reach.js';
import { checkSlots, readableFamilies } from './readable.js';
import { score, type CandidateScore, type Score } from './score.js';
import type { Slot } from './types.js';

/** One row of the evidence table: the score, and the name the author sees for that candidate. */
export interface TraceCandidate extends CandidateScore {
  /** The display name, the same one the ready-made strings use. Never an id. */
  name: string;
}

export interface TraceResult extends Score {
  /** Sorted by falseMatch ascending; for a shortlist, only its members. Each row carries its display name. */
  candidates: TraceCandidate[];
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

/** Sentences end at . ! or ? (and any closing quote or bracket) followed by white space. */
export function countSentences(text: string): number {
  return text.split(/(?<=[.!?]["')\]]*)\s+/).filter((s) => s.trim() !== '').length;
}

/** What a sentence says when the author gave a candidate no name, or only invisible characters. */
const NO_NAME = '(no name)';
/** A name longer than this many characters is cut and ends in an ellipsis. */
const MAX_NAME = 80;

/**
 * A name as the author should see it: white space (line breaks included) collapsed to single
 * spaces, bidi controls and zero-width and other invisible format characters removed (they could
 * reorder or hide text in a sentence), cut to 80 characters, and "(no name)" if nothing is left.
 */
function cleanName(raw: string): string {
  const name = raw.replace(/\s+/gu, ' ').replace(/[\p{Cc}\p{Cf}]/gu, '').replace(/\s+/gu, ' ').trim();
  const chars = [...name];
  const cut = chars.length > MAX_NAME ? `${chars.slice(0, MAX_NAME - 1).join('').trimEnd()}…` : name;
  return cut || NO_NAME;
}

/**
 * The words that stand for each candidate in a sentence and in the evidence table. Names are
 * cleaned (cleanName). Candidates that share a name, compared without regard to case or spacing,
 * are numbered in list order: "Alex (1)", "Alex (2)". A number that would equal any candidate's own
 * name ("Alex (1)" typed as a label) is skipped, so no two candidates ever show the same words.
 * The raw id never appears.
 */
function displayNames(candidates: Candidate[]): Map<CandidateId, string> {
  const fold = (x: string): string => x.toLowerCase();
  const base = candidates.map((c) => cleanName(c.name));
  const count = new Map<string, number>();
  for (const b of base) count.set(fold(b), (count.get(fold(b)) ?? 0) + 1);
  const taken = new Set(base.map(fold));
  const last = new Map<string, number>();
  const out = new Map<CandidateId, string>();
  candidates.forEach((c, i) => {
    const b = base[i]!;
    if (count.get(fold(b)) === 1) {
      out.set(c.id, b);
      return;
    }
    let n = last.get(fold(b)) ?? 0;
    let shown: string;
    do shown = `${b} (${++n})`;
    while (taken.has(fold(shown)));
    last.set(fold(b), n);
    taken.add(fold(shown));
    out.set(c.id, shown);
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
  const kept = result.found - result.setAside;
  // How much more of the leak is needed comes from reach.ts, the same function and the same
  // figures as the capacity meter: an empty paste needs exactly the meter's number of sentences.
  const more =
    result.verdict === 'named'
      ? null
      : sentencesStillNeeded(
          readableFamilies(text, slots),
          Math.max(1, countSentences(text)),
          candidates.length,
          kept,
          countSentences(pasted),
        );

  const best = result.candidates[0];
  const runner = result.candidates[1];
  const readNothing = kept === 0;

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
      : !best
        ? `${kept} ${kept === 1 ? 'mark was' : 'marks were'} read from the pasted text, but there are no copies to compare ${kept === 1 ? 'it' : 'them'} with.`
        : `Closest match: ${best.text.matched}, odds of a wrong match ${best.text.odds}. Not enough to name anyone.`;
  }

  // A shortlist lists only its members, so "no runner" can also mean the others are far behind.
  const gap = runner
    ? result.verdict === 'inconclusive'
      ? 'No copy stands out from the others.'
      : `Next closest: ${who(runner.candidateId)}, ${runner.text.matched}, odds of a wrong match ${runner.text.odds}.`
    : candidates.length < 2
      ? 'There is no other candidate to compare with.'
      : 'No other copy comes close.';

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
    candidates: result.candidates.map((c) => ({ ...c, name: who(c.candidateId) })),
    slots: { total: usable, found: result.found, setAside: result.setAside },
    moreSentencesNeeded: more ?? 0,
    text: { verdict, evidence, gap, moreText, disclaimer: 'Evidence, not proof.' },
  };
}
