/**
 * Exact odds that an innocent balanced codeword matches the observed marks (ADR 0001, point 4).
 *
 * An innocent codeword puts h ones uniformly across a family's n slots, with h = n/2, or for odd n
 * floor(n/2) or ceil(n/2) with probability 1/2 each. Counts are exact integers (BigInt). The
 * combined distribution is kept in log space so that tiny tails never underflow to 0 when two
 * candidates are compared.
 */
/** n = family size, ones/zeros = how many of its slots were observed in each state. */
export interface FamilyObs {
    n: number;
    ones: number;
    zeros: number;
}
/** P(innocent matches = j), j = 0..ones+zeros. */
export declare function familyMatchDist(f: FamilyObs): number[];
/** ln P(innocent matches = j), j = 0..ones+zeros. Impossible counts are -Infinity. */
export declare function logFamilyMatchDist(f: FamilyObs): number[];
/** Convolution of log distributions. No families gives [ln 1]. */
export declare function logCombine(logDists: number[][]): number[];
/** ln P(matches >= k). k <= 0 gives ln 1 = 0; k past the end gives -Infinity. */
export declare function logTailAtLeast(logDist: number[], k: number): number;
/** Convolution of independent per-family distributions. */
export declare function combine(dists: number[][]): number[];
/** P(matches >= k). */
export declare function tailAtLeast(dist: number[], k: number): number;
