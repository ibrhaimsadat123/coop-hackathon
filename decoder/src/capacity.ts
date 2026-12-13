/**
 * The capacity meter: how much a block can do, as figures and ready-made strings (ADR 0001, point 6).
 * It works from the block's real families with the same exact odds as trace (reach.ts), so the
 * meter and a real trace never disagree about what 1 in 100,000 takes.
 */
import { copiesDistinguishable, leakNeeded, MAX_COPIES } from './reach.js';
import { readableFamilies } from './readable.js';
import { countSentences } from './trace.js';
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
export const MIN_SENTENCES = 5;
export const MIN_WORDS = 100;
/** A full text under this many times the marks a leak needs is "warn". */
const WARN_BELOW = 1.5;
/**
 * English function words: articles, pronouns, prepositions, conjunctions and auxiliaries. Words
 * that are also common in French, Spanish, German, Italian, Danish or Dutch are left out, so a
 * foreign text scores close to 0: "a", "i", "in", "an", "or", "so", "do", "no", "he", "me", "my",
 * "us", "was", "had", "of", "is", "for", "at", "over", "under", "man". Ordinary English scores
 * 8% to 46% (the lowest are numbers-heavy KPI text and all-caps headings); the foreign samples
 * score 0%. The bar sits between, see test/english.test.ts for the calibration.
 */
const ENGLISH_WORDS = new Set(
  (
    'the and to that this these those with from not but we they will would can could should must may might ' +
    'has have been being were are be by their there which who whom whose what when where while why how ' +
    'our your its his she you them then than also into about after before between through during against ' +
    'within without such other another each every any some more most many much both only very if because ' +
    'since until although though whether however therefore shall does did done it him up out again too yet ' +
    'still even now here own same upon off as on'
  ).split(' '),
);

/**
 * The share of a text's words that are on the English list. Only lowercased alphabetic words are
 * counted: numbers, symbols and bullet markers are not words, and an all-caps word of two letters
 * or more (a heading, an acronym) is left out of both sides, because a heading says little about
 * the language of the text under it. 0 when there is no such word.
 */
export function englishShare(text: string): number {
  const words: string[] = [];
  for (const m of text.matchAll(/\p{L}+(?:'\p{L}+)?/gu)) {
    const w = m[0];
    // letters stuck to a figure ("4.2M", "Q3", "1.4x") are units, not words
    if (/\p{N}/u.test(text[m.index! - 1] ?? '') || /\p{N}/u.test(text[m.index! + w.length] ?? '')) continue;
    if (w.length > 1 && w === w.toUpperCase() && w !== w.toLowerCase()) continue;
    words.push(w.toLowerCase());
  }
  if (words.length === 0) return 0;
  return words.filter((w) => ENGLISH_WORDS.has(w)).length / words.length;
}

/** The share of English function words at or above which a text counts as English. See the calibration table in the tests. */
export const ENGLISH_BAR = 0.03;

/**
 * A simple, fixed test for English: the share of function words (englishShare) is at least
 * ENGLISH_BAR. It guards against marking a text whose swaps were designed for English and could not
 * be trusted in another language; it is not a language detector, and it is only used on texts long
 * enough for the share to mean something (capacity checks the length first).
 */
export function looksEnglish(text: string): boolean {
  return englishShare(text) >= ENGLISH_BAR;
}

const plural = (n: number, one: string, many: string): string => (n === 1 ? one : many);
const fmt = (n: number): string => n.toLocaleString('en-US');

/**
 * Figures for this text, these slots and this many candidates. Pass every copy issued so far for
 * the block version as `candidateCount`: a trace runs against all of them, and more copies need
 * more leaked text. `slots` is the author's approved list (any subset of what findSlots proposed).
 */
export function capacity(text: string, slots: Slot[], candidateCount: number): CapacityReport {
  if (!Number.isFinite(candidateCount) || candidateCount < 0) {
    throw new RangeError(`capacity: candidateCount must be a number of 0 or more, got ${candidateCount}`);
  }
  const candidates = Math.max(1, Math.floor(candidateCount));
  const words = text.match(/[\p{L}\p{N}']+/gu)?.length ?? 0;
  const english = looksEnglish(text);
  const sentences = countSentences(text);
  const families = readableFamilies(text, slots);
  const usableMarks = families.reduce((n, f) => n + f.readable, 0);
  const marksPerSentence = usableMarks / Math.max(1, sentences);
  const copies = copiesDistinguishable(families);
  const need = leakNeeded(families, sentences, candidates);
  const leak = need === null ? null : need.sentences;

  const base = { english, sentences, usableMarks, marksPerSentence, candidateCount: candidates, copiesDistinguishable: copies, leakSentencesNeeded: leak };
  const refuse = (reason: string, meter?: string): CapacityReport => ({
    ...base,
    refused: reason,
    level: 'refuse',
    text: { meter: meter ?? numbers(), warning: reason },
  });
  function numbers(): string {
    const marks = `${fmt(usableMarks)} ${plural(usableMarks, 'mark', 'marks')}`;
    const apart = `tells apart ${copies >= MAX_COPIES ? 'more than ' : ''}${fmt(copies)} ${plural(copies, 'copy', 'copies')} at 1 in 100,000`;
    const leakText = leak === null ? 'even a leak of the whole text is not enough' : `a leak needs about ${fmt(leak)} ${plural(leak, 'sentence', 'sentences')}`;
    return `${marks}, ${apart}, ${leakText}`;
  }

  if (words === 0) return refuse('There is no text to mark.', 'No capacity figure: there is no text.');
  if (sentences < MIN_SENTENCES || words < MIN_WORDS) {
    return refuse(
      `This text is too short to mark (${fmt(sentences)} ${plural(sentences, 'sentence', 'sentences')}, ${fmt(words)} ${plural(words, 'word', 'words')}; at least ${MIN_SENTENCES} sentences and ${MIN_WORDS} words are needed). A leak of it could not carry enough marks to name one copy.`,
    );
  }
  if (!english) {
    return refuse(
      'This text does not look like English. The swaps are English-only, so the app cannot promise its marks would survive in another language.',
      'No capacity figure: the text is not English.',
    );
  }
  if (usableMarks === 0 && slots.length > 0 && families.length === 0) {
    return refuse(
      `Every family of swaps has fewer than 4 slots in this text, so none of them can carry a mark. Add swaps or tick more of the proposed ones.`,
      'No capacity figure: every family has fewer than 4 slots.',
    );
  }
  if (usableMarks === 0) {
    return refuse('No amount of this text can name one copy: it has no readable marks.', 'No capacity figure: the text has no readable marks.');
  }
  if (need === null) {
    return refuse(
      `Too few marks: this text has ${fmt(usableMarks)} readable ${plural(usableMarks, 'mark', 'marks')}, which cannot name one of ${fmt(candidates)} ${plural(candidates, 'copy', 'copies')} at 1 in 100,000, even from a leak of the whole text. Add swaps or give fewer copies.`,
    );
  }
  if (usableMarks < need.marks * WARN_BELOW) {
    return {
      ...base,
      refused: null,
      level: 'warn',
      text: {
        meter: numbers(),
        warning: `Marginal: a leak would have to include about ${Math.round((100 * need.sentences) / sentences)}% of the text (${fmt(need.sentences)} of ${fmt(sentences)} sentences) to name one of ${fmt(candidates)} ${plural(candidates, 'copy', 'copies')}. Add swaps or give fewer copies.`,
      },
    };
  }
  return { ...base, refused: null, level: 'ok', text: { meter: numbers(), warning: null } };
}
