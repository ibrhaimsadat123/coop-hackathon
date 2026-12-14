import type { SwapRule } from './types.js';
/**
 * What findSlots tells a guard about the place where a rule matched. A guard says whether BOTH
 * forms of the pair read correctly there. Refuse when unsure: a missing slot is cheap, wrong
 * English is not.
 */
export interface SwapContext {
    /** Which form matched: 0 = forms[0], 1 = forms[1]. */
    form: 0 | 1;
    /** The word right before the match (lower case; the same as beforeWords[0]), or null at a sentence start, after punctuation or a hyphen. */
    before: string | null;
    /** Up to four words right before the match, nearest first (lower case), cut at the first punctuation. */
    beforeWords: string[];
    /** The words before stopped at a comma (not at the start, a full stop or a paragraph break). */
    commaBefore: boolean;
    /** Up to six words right after the match (lower case), cut at the first punctuation. */
    after: string[];
}
export type SwapGuard = (c: SwapContext) => boolean;
export declare const GUARDS: Record<string, SwapGuard>;
export declare const RULES: SwapRule[];
