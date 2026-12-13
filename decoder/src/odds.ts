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

function binom(n: number, k: number): bigint {
  if (k < 0 || k > n) return 0n;
  const kk = Math.min(k, n - k);
  let r = 1n;
  for (let i = 1; i <= kk; i++) r = (r * BigInt(n - kk + i)) / BigInt(i);
  return r;
}

function bigLog(x: bigint): number {
  if (x <= 0n) return -Infinity;
  const bits = x.toString(2).length;
  if (bits <= 1000) return Math.log(Number(x));
  const shift = bits - 64;
  return Math.log(Number(x >> BigInt(shift))) + shift * Math.LN2;
}

function checkObs({ n, ones, zeros }: FamilyObs): void {
  const ok =
    [n, ones, zeros].every((v) => Number.isInteger(v) && v >= 0) && ones + zeros <= n;
  if (!ok) throw new RangeError(`impossible family observation n=${n} ones=${ones} zeros=${zeros}`);
}

/**
 * P(matches = j) = numer[j] / denom, exactly. For each h:
 * P(a ones on observed ones, b ones on observed zeros) = C(o1,a)·C(o0,b)·C(u,h-a-b) / C(n,h),
 * with a + (o0 - b) matches. For odd n, C(n,floor) = C(n,ceil), so the two splits share a denominator.
 */
function exactCounts(f: FamilyObs): { numer: bigint[]; denom: bigint } {
  checkObs(f);
  const { n, ones: o1, zeros: o0 } = f;
  const u = n - o1 - o0;
  const hs = n % 2 === 0 ? [n / 2] : [(n - 1) / 2, (n + 1) / 2];
  const numer: bigint[] = new Array<bigint>(o1 + o0 + 1).fill(0n);
  for (const h of hs) {
    for (let a = 0; a <= o1; a++) {
      const ca = binom(o1, a);
      for (let b = 0; b <= o0; b++) {
        const c = ca * binom(o0, b) * binom(u, h - a - b);
        if (c !== 0n) numer[a + o0 - b]! += c;
      }
    }
  }
  return { numer, denom: BigInt(hs.length) * binom(n, Math.floor(n / 2)) };
}

/** P(innocent matches = j), j = 0..ones+zeros. */
export function familyMatchDist(f: FamilyObs): number[] {
  const { numer, denom } = exactCounts(f);
  const small = denom < 1n << 1000n;
  return numer.map((c) =>
    small ? Number(c) / Number(denom) : Math.exp(bigLog(c) - bigLog(denom)),
  );
}

/** ln P(innocent matches = j), j = 0..ones+zeros. Impossible counts are -Infinity. */
export function logFamilyMatchDist(f: FamilyObs): number[] {
  const { numer, denom } = exactCounts(f);
  const ld = bigLog(denom);
  return numer.map((c) => bigLog(c) - ld);
}

function logSumExp(terms: number[]): number {
  let m = -Infinity;
  for (const t of terms) if (t > m) m = t;
  if (m === -Infinity) return -Infinity;
  let s = 0;
  for (const t of terms) s += Math.exp(t - m);
  return m + Math.log(s);
}

function logConvolve(a: number[], b: number[]): number[] {
  const out: number[] = [];
  for (let k = 0; k < a.length + b.length - 1; k++) {
    const terms: number[] = [];
    for (let i = Math.max(0, k - b.length + 1); i <= Math.min(k, a.length - 1); i++) {
      terms.push(a[i]! + b[k - i]!);
    }
    out.push(logSumExp(terms));
  }
  return out;
}

/** Convolution of log distributions. No families gives [ln 1]. */
export function logCombine(logDists: number[][]): number[] {
  return logDists.reduce((acc, d) => (d.length === 0 ? acc : logConvolve(acc, d)), [0]);
}

/** ln P(matches >= k). k <= 0 gives ln 1 = 0; k past the end gives -Infinity. */
export function logTailAtLeast(logDist: number[], k: number): number {
  if (k <= 0) return 0;
  return Math.min(0, logSumExp(logDist.slice(k)));
}

/** Convolution of independent per-family distributions. */
export function combine(dists: number[][]): number[] {
  return logCombine(dists.map((d) => d.map(Math.log))).map(Math.exp);
}

/** P(matches >= k). */
export function tailAtLeast(dist: number[], k: number): number {
  return Math.exp(logTailAtLeast(dist.map(Math.log), k));
}
