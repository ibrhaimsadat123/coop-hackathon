import type { Codeword } from './codeword.js';
import type { Slot } from './types.js';
/**
 * Replace each slot span with the form the codeword picks. Nothing else changes.
 * An unflipped slot keeps the author's exact text, so the original codeword
 * reproduces the input for any casing. Throws RangeError if the slots do not fit the text or the
 * codeword is not one value per slot, because a copy made from the wrong pieces must never go out.
 */
export declare function render(text: string, slots: Slot[], cw: Codeword): string;
