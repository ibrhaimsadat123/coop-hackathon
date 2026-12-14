import { type Candidate } from './codeword.js';
import { type CandidateScore, type Score } from './score.js';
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
    };
}
/** Sentences end at . ! or ? (and any closing quote or bracket) followed by white space. */
export declare function countSentences(text: string): number;
export declare function trace(text: string, slots: Slot[], pasted: string, key: Uint8Array, blockVersionId: string, candidates: Candidate[]): TraceResult;
