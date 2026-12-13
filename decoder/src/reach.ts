/**
 * How much leaked text it takes to name one candidate, and how many copies a whole text can tell
 * apart, worked out from the block's real families with the same exact odds that score.ts uses
 * (ADR 0001, points 4 and 6): logFamilyMatchDist per family, logCombine across families,
 * logTailAtLeast, and the same naming line. The capacity meter and trace's "more text needed" line
 * both come from here, so they cannot disagree.
 *
 * Model of a leak: it holds a share of the text, so it holds the same share of every family's
 * readable marks (rounded down, so the figures never flatter the text), half of them in each state,
 * and `flipRate` of those marks come back changed. The best candidate matches all the rest.
 */
import { logCombine, logFamilyMatchDist, logTailAtLeast } from './odds.js';
import { MIN_KEPT, NAMING_LINE } from './score.js';

/** Until the real copy tests (Task 10) measure it: 1 mark in 20 changes on the way. */
export const DEFAULT_FLIP_RATE = 0.05;
/** Above this many copies the meter just says "more than". */
export const MAX_COPIES = 1e9;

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

/** ln(candidates x chance that an innocent codeword matches this well), when `seen[i]` marks of family i are read. */
function logFalseMatch(families: FamilyReach[], seen: number[], candidates: number, flipRate: number): number | null {
  const total = seen.reduce((a, b) => a + b, 0);
  if (total < MIN_KEPT) return null;
  const dists = families.map((f, i) =>
    seen[i]! > 0 ? logFamilyMatchDist({ n: f.n, ones: Math.ceil(seen[i]! / 2), zeros: Math.floor(seen[i]! / 2) }) : [],
  );
  const flips = Math.ceil(total * flipRate - 1e-9);
  return Math.log(candidates) + logTailAtLeast(logCombine(dists), total - flips);
}

function check(flipRate: number): boolean {
  return flipRate >= 0 && flipRate < 0.5;
}

/**
 * The shortest leak (in whole sentences of a text with `sentences` sentences) that would reach
 * the naming line against `candidateCount` candidates, or null if even the whole text cannot.
 */
export function leakNeeded(
  families: FamilyReach[],
  sentences: number,
  candidateCount: number,
  flipRate: number = DEFAULT_FLIP_RATE,
): LeakNeeded | null {
  const n = Math.max(1, Math.floor(candidateCount));
  if (!check(flipRate) || !(sentences >= 1) || families.length === 0) return null;
  for (let s = 1; s <= sentences; s++) {
    const seen = families.map((f) => Math.floor((f.readable * s) / sentences + 1e-9));
    const log = logFalseMatch(families, seen, n, flipRate);
    if (log !== null && log < Math.log(NAMING_LINE)) return { sentences: s, marks: seen.reduce((a, b) => a + b, 0) };
  }
  return null;
}

/**
 * The largest number of copies a leak of the whole text still names one of at the naming line.
 * 0 if even one copy cannot be named; MAX_COPIES if it is more than that.
 */
export function copiesDistinguishable(families: FamilyReach[], flipRate: number = DEFAULT_FLIP_RATE): number {
  if (!check(flipRate) || families.length === 0) return 0;
  const seen = families.map((f) => f.readable);
  const logOne = logFalseMatch(families, seen, 1, flipRate);
  if (logOne === null) return 0;
  // n copies pass while n x tail < NAMING_LINE.
  const logLimit = Math.log(NAMING_LINE) - logOne;
  if (logLimit >= Math.log(MAX_COPIES)) return MAX_COPIES;
  return Math.max(0, Math.ceil(Math.exp(logLimit) - 1e-9) - 1);
}

/**
 * Sentences of leaked text still to come before a leak would name one candidate, for a paste that
 * is `pastedSentences` long and has given `keptMarks` readable marks. The paste counts for the
 * fewer of its own sentences and the sentences those marks are worth at the text's density, so
 * pasted + still needed is never less than leakNeeded's figure, and an empty paste needs exactly
 * that figure. Null if even the whole text could not reach the line.
 */
export function sentencesStillNeeded(
  families: FamilyReach[],
  sentences: number,
  candidateCount: number,
  keptMarks: number,
  pastedSentences: number,
  flipRate: number = DEFAULT_FLIP_RATE,
): number | null {
  const need = leakNeeded(families, sentences, candidateCount, flipRate);
  if (need === null) return null;
  const density = families.reduce((n, f) => n + f.readable, 0) / sentences;
  const worth = Math.floor(Math.max(0, keptMarks) / density + 1e-9);
  const have = Math.min(Math.max(0, Math.floor(pastedSentences)), worth);
  return Math.max(0, need.sentences - have);
}
