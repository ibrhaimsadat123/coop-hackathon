/**
 * The decoder's public surface: the five functions the Forge app calls, from server code only,
 * candidateIdForLabel (how the app builds a `label:` id), and the types they use. This matches "Shared contracts" in PLAN.md.
 *
 * The slot list is stored with the block version and passed back unchanged to capacity, codeword,
 * render and trace; the author may have unticked slots, so each of them accepts any subset of what
 * findSlots proposed and reads each slot's family from the slot itself.
 */
import { findSlots as findSlotsWithRules } from './slots.js';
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
export function findSlots(text: string): Slot[] {
  return findSlotsWithRules(text);
}
