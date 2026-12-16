import { type Candidate } from './codeword.js';
import { type CandidateScore, type Score } from './score.js';
import type { Slot } from './types.js';
/** One row of the evidence table: the score, and the name the author sees for that candidate. */
export interface TraceCandidate extends CandidateScore {
    /** The display name, the same one the ready-made strings use. Never an id. */
    name: string;
}
/** The sentence the verdict gives when the paste is the author's own original text. */
export declare const ORIGINAL_VERDICT = "This is the original, unmarked text.";
/** Said when every mark read matches the original but there are too few to call the paste the original. */
export declare const MATCHES_ORIGINAL = "The marks read so far match the original text. More text is needed to rule out a viewer's copy.";
export interface TraceResult extends Omit<Score, 'verdict'> {
    /** Score's three verdicts, plus 'original': the paste is the author's own text, so no copy is implicated. */
    verdict: Score['verdict'] | 'original';
    /**
     * Sorted by falseMatch ascending; for a shortlist, only its members. Each row carries its display name.
     * A candidate with no marks read from the paste (0 of 0) is never listed: it is counted in `unjudged`.
     */
    candidates: TraceCandidate[];
    /** How many candidates could not be judged because no marks were read from the paste. Always 0 for 'original'. */
    unjudged: number;
    /** total: slots in usable families (the ones that can carry a mark); found and setAside as in Score. */
    slots: {
        total: number;
        found: number;
        setAside: number;
    };
    /** Whole sentences of leaked text still needed to name one candidate; 0 if named or if more text cannot help. */
    moreSentencesNeeded: number;
    text: {
        verdict: string;
        evidence: string;
        gap: string;
        moreText: string;
        disclaimer: 'Evidence, not proof.';
        /** "N viewers can't be judged from this paste." ("1 viewer ..." for one); null when unjudged is 0. */
        unjudged: string | null;
        /** One line when every mark read matches the original but too few were read to call it the original; else null. */
        matchesOriginal: string | null;
    };
}
/** Sentences end at . ! or ? (and any closing quote or bracket) followed by white space. */
export declare function countSentences(text: string): number;
/** Optional settings for trace. */
export interface TraceOptions {
    /**
     * The candidate count the capacity meter was given (issued copies, or the expected audience if
     * larger). The "more sentences" figure then uses max(candidates.length, candidateCount), so trace
     * and the meter show the same number. Throws RangeError if negative or not finite.
     */
    candidateCount?: number;
}
export declare function trace(text: string, slots: Slot[], pasted: string, key: Uint8Array, blockVersionId: string, candidates: Candidate[], options?: TraceOptions): TraceResult;
