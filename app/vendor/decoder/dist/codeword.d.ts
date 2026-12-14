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
export declare function codeword(key: Uint8Array, candidateId: CandidateId, blockVersionId: string, slots: Slot[]): Codeword;
