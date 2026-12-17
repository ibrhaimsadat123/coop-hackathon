import type { Slot } from './types.js';
export type CandidateId = `acct:${string}` | `label:${string}`;
/** Someone shown or issued a copy. `name` is what the author sees; the id is never shown. */
export type Candidate = {
    id: CandidateId;
    name: string;
};
/** One value per slot, 0 or 1. Value v means render slot.forms[v]. */
export type Codeword = Uint8Array;
/** Normalise a free-text label: trim, collapse whitespace, lower case. */
export declare function candidateIdForLabel(label: string): CandidateId;
/** Family name -> slot indices, only families with at least 4 slots. */
export declare function usableFamilies(slots: Slot[]): Map<string, number[]>;
export declare class Stream {
    private key;
    private seed;
    private buf;
    private pos;
    private counter;
    constructor(key: Uint8Array, seed: string);
    private u32;
    /** Uniform integer in [0, n), by rejection sampling. */
    below(n: number): number;
}
/**
 * One draw: the original everywhere, then every usable family (in name order) shuffled from the
 * stream to exactly half-and-half. Internal and test-only: the public codeword() calls it and redraws
 * from the same stream if the result is the original text itself.
 */
export declare function drawCodeword(stream: Stream, slots: Slot[], families: Map<string, number[]>): Codeword;
/** Test-only: the stream a candidate's codeword is drawn from. */
export declare function codewordStream(key: Uint8Array, candidateId: CandidateId, blockVersionId: string): Stream;
export declare function codeword(key: Uint8Array, candidateId: CandidateId, blockVersionId: string, slots: Slot[]): Codeword;
/**
 * Pairs of candidates whose copies differ in `within` or fewer slots of the usable families. For a
 * future warning to the author; not used by the app before 21 Dec.
 *
 * Each copy's usable slots are packed into 32-bit words, so two copies are compared with XOR and a
 * bit count, and a pair is dropped as soon as its count passes `within`. The result is exactly that
 * of comparing slot by slot. Throws RangeError if a codeword's length is not the number of slots, or a
 * value is not 0 or 1, or if `within` is not a non-negative integer.
 */
export declare function nearCopies(slots: Slot[], codewords: Map<CandidateId, Codeword>, within?: number): {
    a: CandidateId;
    b: CandidateId;
    differ: number;
}[];
