import type { Slot } from './types.js';
export interface CapacityReport {
    /** Whether the text reads as English (see looksEnglish). Only checked in earnest on texts long enough to refuse on: a refusal for length comes first. */
    english: boolean;
    /** Why the text is refused, or null. Equals text.warning when level is "refuse". */
    refused: string | null;
    level: 'ok' | 'warn' | 'refuse';
    sentences: number;
    /** Marks a trace can read back: slots whose surrounding text is unique, in families of 4 or more. */
    usableMarks: number;
    marksPerSentence: number;
    /** The candidate count this report was made for. */
    candidateCount: number;
    /** The most copies a leak of the whole text tells apart at 1 in 100,000 (capped at 1,000,000,000). */
    copiesDistinguishable: number;
    /** Sentences of leaked text needed to name one of candidateCount copies; null when even the whole text is not enough. */
    leakSentencesNeeded: number | null;
    text: {
        /** "N marks, tells apart M copies at 1 in 100,000, a leak needs about X sentences". */
        meter: string;
        /** The reason for a refusal or the warning for "warn"; null when ok. */
        warning: string | null;
    };
}
/** A text shorter than this is refused: a leak of it could not carry enough marks. */
export declare const MIN_SENTENCES = 5;
export declare const MIN_WORDS = 100;
/** Added to every refusal a short page can hit, so a reader knows roughly how much text is needed (#75). The meter gives the exact figure per text. */
export declare const ROUGH_GUIDE = "As a rough guide, a section needs about 40 sentences of ordinary prose before a leak of it can be traced.";
/**
 * The share of a text's words that are on the English list. Only alphabetic words are counted:
 * numbers, symbols, bullet markers and address parts are not words, and an all-caps word of two
 * letters or more (a heading, an acronym) is left out of both sides, because a heading says little
 * about the language of the text under it. 0 when there is no such word.
 */
export declare function englishShare(text: string): number;
/**
 * The share of a text's words that are lowercase common function words of another language (see
 * FOREIGN_WORDS) or have a letter English does not use (hasForeignLetter: "udělá", "hyväksytty",
 * "estão"), counted over the same words as englishShare. Capitalised words never count (names such
 * as "De La Torre", "São Paulo"), nor does the part after an apostrophe ("it's", "Dana's", "I've"); only
 * a French or Italian elision before it ("l'approche", "d'œuvre") counts. 0 when there is no word.
 */
export declare function foreignShare(text: string): number;
/** The share of English function words at or above which a text can count as English. See the calibration table in the tests. */
export declare const ENGLISH_BAR = 0.03;
/**
 * A simple, fixed test: false only when the text positively reads as another language (see
 * languageVerdict). It guards against marking a text whose swaps were designed for English and could
 * not be trusted in another language; it is not a language detector, and it is only used on texts
 * long enough for the shares to mean something (capacity checks the length first). A text whose
 * language cannot be told (all capitals with no evidence, a table, a list) is not refused here; the
 * slot checks that follow give the real reason. Short words that several languages share
 * ("on", "as", "to", "by") score for English, but a French, Polish or Finnish text is full of its own
 * function words and of letters English does not use, and wins the comparison.
 */
export declare function looksEnglish(text: string): boolean;
/**
 * Figures for this text, these slots and this many candidates. Pass every copy issued so far for
 * the block version as `candidateCount`: a trace runs against all of them, and more copies need
 * more leaked text. `slots` is the author's approved list (any subset of what findSlots proposed).
 */
export declare function capacity(text: string, slots: Slot[], candidateCount: number): CapacityReport;
