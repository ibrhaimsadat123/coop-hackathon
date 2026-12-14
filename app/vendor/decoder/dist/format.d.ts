/**
 * Odds of a wrong match as a ready-made string: 1/p rounded to 2 significant figures,
 * en-US grouping. Anything that is not a number below 0.5 (including NaN) is floored at
 * "about 1 in 2", so a bad input can only ever look like weak evidence.
 */
export declare function formatOdds(p: number): string;
