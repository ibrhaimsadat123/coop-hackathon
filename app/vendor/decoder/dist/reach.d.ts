/** Until the real copy tests (Task 10) measure it: 1 mark in 20 changes on the way. */
export declare const DEFAULT_FLIP_RATE = 0.05;
/** Above this many copies the meter just says "more than". */
export declare const MAX_COPIES = 1000000000;
/** One family of 4 or more slots: its size, and how many of them a trace can read back. */
export interface FamilyReach {
    n: number;
    readable: number;
}
export interface LeakNeeded {
    /** Whole sentences of the text a leak must hold. */
    sentences: number;
    /** Marks in a leak of that many sentences. */
    marks: number;
}
/**
 * The shortest leak (in whole sentences of a text with `sentences` sentences) that would reach
 * the naming line against `candidateCount` candidates, or null if even the whole text cannot.
 */
export declare function leakNeeded(families: FamilyReach[], sentences: number, candidateCount: number, flipRate?: number): LeakNeeded | null;
/**
 * The largest number of copies a leak of the whole text still names one of at the naming line.
 * 0 if even one copy cannot be named; MAX_COPIES if it is more than that.
 */
export declare function copiesDistinguishable(families: FamilyReach[], flipRate?: number): number;
/**
 * Sentences of leaked text still to come before a leak would name one candidate, for a paste that
 * is `pastedSentences` long and has given `keptMarks` readable marks. The paste counts for the
 * fewer of its own sentences and the sentences those marks are worth at the text's density, so
 * pasted + still needed is never less than leakNeeded's figure, and an empty paste needs exactly
 * that figure. Null if even the whole text could not reach the line.
 */
export declare function sentencesStillNeeded(families: FamilyReach[], sentences: number, candidateCount: number, keptMarks: number, pastedSentences: number, flipRate?: number): number | null;
