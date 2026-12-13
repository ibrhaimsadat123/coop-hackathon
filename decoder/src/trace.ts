/**
 * Trace a pasted passage back to a candidate: align the paste to the slots, score it against every
 * candidate's codeword, and fill in the ready-made strings (ADR 0001, point 7). Numbers in the
 * strings come from score.ts (matched text, odds from formatOdds) and nowhere else.
 */
import { align } from './align.js';
import { codeword, usableFamilies, type Candidate, type CandidateId, type Codeword } from './codeword.js';
import { leakNeeded } from './reach.js';
import { checkSlots, readableFamilies } from './readable.js';
import { score, type Score } from './score.js';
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
  // The marks a leak needs come from the real families, readable ones only: the same figure the
  // capacity meter uses. What is still missing is turned into sentences at the text's own density.
  const families = readableFamilies(text, slots);
  const readable = families.reduce((n, f) => n + f.readable, 0);
  const sentenceCount = Math.max(1, countSentences(text));
  const need = leakNeeded(families, sentenceCount, candidates.length);
  const more =
    result.verdict === 'named' || need === null
      ? null
      : Math.ceil(Math.max(0, need.marks - (result.found - result.setAside)) / (readable / sentenceCount));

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
