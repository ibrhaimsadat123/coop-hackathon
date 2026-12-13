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
  /** False when the text does not read as English (see looksEnglish), or has no words at all. */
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
/** Share of words that must be on the English list for a text to count as English. */
const ENGLISH_SHARE = 0.25;

/**
 * Fifty common English words that are rare in French, Spanish, German, Italian and Portuguese
 * (it leaves out look-alikes such as "a", "in", "on", "an", "or", "was", "is", "as", "so", "do", "he").
 */
const ENGLISH_WORDS = new Set(
  (
    'the of and to that it for with this have from not but we they will has their which all would can ' +
    'been were more if our its she you there about also than may had at these those such into other ' +
    'who are be by what when your them'
  ).split(' '),
);

/**
 * A simple, fixed test for English: at least a quarter of the words are on a list of 50 common
 * English words. Ordinary English prose scores 35 to 50 percent. It is a guard against marking a
 * text whose swaps were designed for English and could not be trusted in another language, not a
 * language detector: a mixed text with enough English in it passes.
 */
export function looksEnglish(text: string): boolean {
  const words = text.toLowerCase().match(/[\p{L}']+/gu) ?? [];
  if (words.length === 0) return false;
  return words.filter((w) => ENGLISH_WORDS.has(w)).length / words.length >= ENGLISH_SHARE;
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
  if (!english) {
    return refuse(
      'This text does not look like English. The swaps are English-only, so the app cannot promise its marks would survive in another language.',
      'No capacity figure: the text is not English.',
    );
  }
  if (sentences < MIN_SENTENCES || words < MIN_WORDS) {
    return refuse(
      `This text is too short to mark (${fmt(sentences)} ${plural(sentences, 'sentence', 'sentences')}, ${fmt(words)} ${plural(words, 'word', 'words')}; at least ${MIN_SENTENCES} sentences and ${MIN_WORDS} words are needed). A leak of it could not carry enough marks to name one copy.`,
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
        warning: `Marginal: a leak would have to include almost the whole text (about ${fmt(need.sentences)} of ${fmt(sentences)} sentences) to name one of ${fmt(candidates)} ${plural(candidates, 'copy', 'copies')}. Add swaps or give fewer copies.`,
      },
    };
  }
  return { ...base, refused: null, level: 'ok', text: { meter: numbers(), warning: null } };
}
