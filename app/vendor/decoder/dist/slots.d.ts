import type { Slot, SwapRule } from './types.js';
/** The rules' family for synonym swaps. A slot never carries it: findSlots splits it in two. */
export declare const CONTENT_FAMILY = "content";
export declare const CONTENT_HALVES: readonly ['content-a', 'content-b'];
/**
 * The stretches of text inside quotation marks, as [start, end) with the marks included. A quote is
 * someone's exact words, so no swap may touch it (decided 13 Dec 2026). A quote never spans a blank
 * line: one that is not closed runs to the next blank line or the end of the text (the safe side).
 * Straight single quotes are also apostrophes, so one opens a quote only after the start, whitespace
 * or an opening bracket and before a letter, and closes at the next one before whitespace, punctuation
 * or the end. Curly single quotes close the same way, since the closing mark is also an apostrophe.
 */
export declare function quotedRanges(text: string): Array<[number, number]>;
/**
 * Propose slots in the AUTHOR'S text. Run it on the author's original only, never on a rendered copy:
 * several guards depend on which form the author wrote ("reviews" needs a subject before it, "plans to"
 * does too, "examines" does not), so a copy can give a different slot list than the original.
 * align, trace and render all take the slot list found in the original.
 */
export declare function findSlots(text: string, rules?: SwapRule[]): Slot[];
