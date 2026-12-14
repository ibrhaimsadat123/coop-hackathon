/** At or above this, odds read "about 1 in 2": no evidence worth a finer number. */
const FLOOR_P = 0.5;
/** Below this, odds read "less than 1 in 1,000,000,000". */
const CAP_P = 1e-9;
/**
 * Odds of a wrong match as a ready-made string: 1/p rounded to 2 significant figures,
 * en-US grouping. Anything that is not a number below 0.5 (including NaN) is floored at
 * "about 1 in 2", so a bad input can only ever look like weak evidence.
 */
export function formatOdds(p) {
    if (!(p < FLOOR_P))
        return 'about 1 in 2';
    if (p < CAP_P)
        return 'less than 1 in 1,000,000,000';
    const x = Number((1 / p).toPrecision(2));
    return `about 1 in ${x.toLocaleString('en-US', { maximumFractionDigits: 1 })}`;
}
