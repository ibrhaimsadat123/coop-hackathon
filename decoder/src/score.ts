/**
 * Score a paste against every candidate and give a verdict (ADR 0001, points 2 to 5).
 *
 * Naming an innocent is the worst failure, so every doubtful path falls to "not named":
 * the gap check is written so that NaN, ties and underflow all fail it.
 */
import { usableFamilies, type CandidateId, type Codeword } from './codeword.js';
import { formatOdds } from './format.js';
import { logCombine, logFamilyMatchDist, logTailAtLeast, type FamilyObs } from './odds.js';
import type { Slot } from './types.js';

/** The mark seen at one slot in the paste, or null when the slot was not found. */
export type Observation = 0 | 1 | null;

export interface CandidateScore {
  candidateId: CandidateId;
  matched: number;
  found: number;
  falseMatch: number;
  text: { matched: string; odds: string };
}

export interface Score {
  verdict: 'named' | 'shortlist' | 'inconclusive';
  named: CandidateId | null;
  /** Found slots in usable families, before any family is set aside. */
  found: number;
  /** Found slots in families set aside because 90% or more came back one way. */
  setAside: number;
  /** Sorted by falseMatch ascending. For a shortlist, only its members (at most 5). */
  candidates: CandidateScore[];
  /** runnerUp.falseMatch / best.falseMatch, or null with fewer than 2 candidates. */
  gapToRunnerUp: number | null;
}

/** A family is set aside only with at least this many found slots... */
const COLLAPSE_MIN_FOUND = 5;
/** ...of which at least 9 in 10 are in one state. */
const COLLAPSE_NUM = 9;
const COLLAPSE_DEN = 10;
/** Fewer kept found slots than this is always inconclusive. */
export const MIN_KEPT = 10;
/** The naming line: 1 in 100,000 (ADR 0001, point 5). The only place it is written. */
export const NAMING_LINE = 1e-5;
const NAME_GAP = 100;
const SHORTLIST_BELOW = 0.05;
const SHORTLIST_MAX = 5;

export function score(
  slots: Slot[],
  obs: Observation[],
  codewords: Map<CandidateId, Codeword>,
): Score {
  if (obs.length !== slots.length) {
    throw new RangeError(`observations: ${obs.length}, slots: ${slots.length}`);
  }
  for (const [id, cw] of codewords) {
    if (cw.length !== slots.length) {
      throw new RangeError(`codeword for ${id}: ${cw.length} values, slots: ${slots.length}`);
    }
  }

  // Keep found slots of usable families, except families that came back one-sided.
  const kept: number[] = [];
  const fams: FamilyObs[] = [];
  let found = 0;
  let setAside = 0;
  for (const idx of usableFamilies(slots).values()) {
    const seen = idx.filter((i) => obs[i] === 0 || obs[i] === 1);
    const ones = seen.filter((i) => obs[i] === 1).length;
    const zeros = seen.length - ones;
    found += seen.length;
    const oneSided =
      seen.length >= COLLAPSE_MIN_FOUND &&
      COLLAPSE_DEN * Math.max(ones, zeros) >= COLLAPSE_NUM * seen.length;
    if (oneSided) {
      setAside += seen.length;
      continue;
    }
    if (seen.length === 0) continue;
    kept.push(...seen);
    fams.push({ n: idx.length, ones, zeros });
  }

  // One combined innocent distribution per call, in log space.
  const logDist = logCombine(fams.map(logFamilyMatchDist));
  const logN = Math.log(codewords.size);

  const scored = [...codewords].map(([candidateId, cw]) => {
    let matched = 0;
    for (const i of kept) if (cw[i] === obs[i]) matched++;
    const logFalse = Math.min(0, logN + logTailAtLeast(logDist, matched));
    const falseMatch = Math.exp(logFalse);
    const cs: CandidateScore = {
      candidateId,
      matched,
      found: kept.length,
      falseMatch,
      text: {
        matched: `matched ${matched} of ${kept.length} ${kept.length === 1 ? 'mark' : 'marks'}`,
        odds: formatOdds(falseMatch),
      },
    };
    return { cs, logFalse };
  });
  scored.sort(
    (a, b) =>
      cmp(a.logFalse, b.logFalse) ||
      b.cs.matched - a.cs.matched ||
      cmp(a.cs.candidateId, b.cs.candidateId),
  );

  const best = scored[0];
  const runner = scored[1];
  // Two candidates at -Infinity (impossible for an innocent) are a tie, so the gap is 1, not NaN.
  const diff = best && runner ? runner.logFalse - best.logFalse : null;
  const gapToRunnerUp = diff === null ? null : Number.isNaN(diff) ? 1 : Math.exp(diff);
  const all = scored.map((s) => s.cs);
  const base = { found, setAside, gapToRunnerUp };

  if (!best || kept.length < MIN_KEPT) {
    return { verdict: 'inconclusive', named: null, ...base, candidates: all };
  }

  // A runner-up must be strictly behind on matches AND at least 100 times worse.
  // Written so that NaN or a tie never passes.
  const gapOk =
    runner === undefined ||
    (best.cs.matched > runner.cs.matched &&
      gapToRunnerUp !== null &&
      gapToRunnerUp >= NAME_GAP);
  if (best.cs.falseMatch < NAMING_LINE && gapOk) {
    return { verdict: 'named', named: best.cs.candidateId, ...base, candidates: all };
  }

  if (best.cs.falseMatch < SHORTLIST_BELOW) {
    const shortlist = all.filter((c) => c.falseMatch < SHORTLIST_BELOW).slice(0, SHORTLIST_MAX);
    return { verdict: 'shortlist', named: null, ...base, candidates: shortlist };
  }

  return { verdict: 'inconclusive', named: null, ...base, candidates: all };
}

function cmp<T extends number | string>(a: T, b: T): number {
  return a < b ? -1 : a > b ? 1 : 0;
}
