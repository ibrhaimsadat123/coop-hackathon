/**
 * Score a paste against every candidate and give a verdict (ADR 0001, points 2 to 5).
 *
 * Naming an innocent is the worst failure, so every doubtful path falls to "not named":
 * the gap check is written so that NaN, ties and underflow all fail it.
 */
import { type CandidateId, type Codeword } from './codeword.js';
import type { Slot } from './types.js';
/** The mark seen at one slot in the paste, or null when the slot was not found. */
export type Observation = 0 | 1 | null;
export interface CandidateScore {
    candidateId: CandidateId;
    matched: number;
    found: number;
    falseMatch: number;
    text: {
        matched: string;
        odds: string;
    };
}
export interface Score {
    verdict: 'named' | 'shortlist' | 'inconclusive';
    named: CandidateId | null;
    /** Found slots in usable families, before any family is set aside. */
    found: number;
    /** Found slots in families set aside because 90% or more came back one way. */
    setAside: number;
    /** Sorted by falseMatch ascending. For a shortlist, only its members (at most 5). */
    candidates: CandidateScore[];
    /** runnerUp.falseMatch / best.falseMatch, or null with fewer than 2 candidates. */
    gapToRunnerUp: number | null;
}
/** Fewer kept found slots than this is always inconclusive. */
export declare const MIN_KEPT = 10;
/** The naming line: 1 in 100,000 (ADR 0001, point 5). The only place it is written. */
export declare const NAMING_LINE = 0.00001;
export declare function score(slots: Slot[], obs: Observation[], codewords: Map<CandidateId, Codeword>): Score;
