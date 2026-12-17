import type { Slot } from './types.js';
export { capacity, type CapacityReport } from './capacity.js';
export { candidateIdForLabel, codeword, nearCopies, type Candidate, type CandidateId, type Codeword } from './codeword.js';
export { render } from './render.js';
export { trace, ORIGINAL_VERDICT, MATCHES_ORIGINAL, type TraceCandidate, type TraceOptions, type TraceResult } from './trace.js';
export type { Slot } from './types.js';
/**
 * Proposes the swap slots in a text, each with its family. Called once per block version; the
 * approved list is then stored and never recomputed. Unlike slots.ts, it takes no rule list: the
 * app must not be able to move slots between families.
 */
export declare function findSlots(text: string): Slot[];
