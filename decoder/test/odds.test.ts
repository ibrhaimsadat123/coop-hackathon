import { describe, expect, it } from 'vitest';
import {
  combine,
  familyMatchDist,
  logCombine,
  logFamilyMatchDist,
  logTailAtLeast,
  tailAtLeast,
  type FamilyObs,
} from '../src/odds.js';

type Obs = 0 | 1 | null;

const popcount = (x: number) => {
  let c = 0;
  for (let v = x; v; v &= v - 1) c++;
  return c;
};

/** A fixed scattering of positions, so observed slots are not simply the first ones. */
function scatter(n: number): number[] {
  const p = Array.from({ length: n }, (_, i) => i);
  let s = 12345 + n;
  for (let i = n - 1; i > 0; i--) {
    s = (s * 1103515245 + 12345) % 2147483648;
    const j = s % (i + 1);
    [p[i], p[j]] = [p[j]!, p[i]!];
  }
  return p;
}

/** An observation vector over n slots with the given counts, at scattered positions. */
function observation(n: number, ones: number, zeros: number): Obs[] {
  const obs: Obs[] = new Array(n).fill(null);
  const pos = scatter(n);
  pos.slice(0, ones).forEach((i) => (obs[i] = 1));
  pos.slice(ones, ones + zeros).forEach((i) => (obs[i] = 0));
  return obs;
}

/**
 * Every balanced codeword of one family with its probability:
 * h = n/2 ones, or for odd n floor/ceil with probability 1/2 each, placed uniformly.
 */
function balancedCodewords(n: number): { mask: number; p: number }[] {
  const hs = n % 2 === 0 ? [n / 2] : [(n - 1) / 2, (n + 1) / 2];
  const out: { mask: number; p: number }[] = [];
  for (const h of hs) {
    const masks: number[] = [];
    for (let m = 0; m < 1 << n; m++) if (popcount(m) === h) masks.push(m);
    for (const mask of masks) out.push({ mask, p: 1 / hs.length / masks.length });
  }
  return out;
}

function matches(mask: number, obs: Obs[]): number {
  let m = 0;
  obs.forEach((o, i) => {
    if (o !== null && ((mask >> i) & 1) === o) m++;
  });
  return m;
}

function bruteFamily(n: number, obs: Obs[]): number[] {
  const found = obs.filter((o) => o !== null).length;
  const dist = new Array(found + 1).fill(0);
  for (const { mask, p } of balancedCodewords(n)) dist[matches(mask, obs)] += p;
  return dist;
}

const sum = (d: number[]) => d.reduce((a, b) => a + b, 0);

function expectDistClose(actual: number[], expected: number[]) {
  expect(actual.length).toBe(expected.length);
  actual.forEach((v, i) => expect(Math.abs(v - expected[i]!)).toBeLessThan(1e-12));
}

describe('familyMatchDist', () => {
  it('matches the worked example: family of 4, 2 ones and 2 zeros observed', () => {
    expect(familyMatchDist({ n: 4, ones: 2, zeros: 2 })).toEqual(
      [1 / 6, 0, 4 / 6, 0, 1 / 6].map((v) => expect.closeTo(v, 12)),
    );
  });

  it('agrees with brute force for every family shape with n <= 9 under partial observation', () => {
    let shapes = 0;
    for (let n = 1; n <= 9; n++) {
      for (let ones = 0; ones <= n; ones++) {
        for (let zeros = 0; ones + zeros <= n; zeros++) {
          const f: FamilyObs = { n, ones, zeros };
          expectDistClose(familyMatchDist(f), bruteFamily(n, observation(n, ones, zeros)));
          shapes++;
        }
      }
    }
    expect(shapes).toBe(219);
  });

  it('every distribution sums to 1 within 1e-12, including odd families and large ones', () => {
    for (const f of [
      { n: 5, ones: 2, zeros: 1 },
      { n: 5, ones: 0, zeros: 4 },
      { n: 9, ones: 3, zeros: 3 },
      { n: 9, ones: 7, zeros: 0 },
      { n: 9, ones: 0, zeros: 0 },
      { n: 40, ones: 13, zeros: 9 },
      { n: 301, ones: 120, zeros: 100 },
    ]) {
      const d = familyMatchDist(f);
      expect(d.length).toBe(f.ones + f.zeros + 1);
      expect(Math.abs(sum(d) - 1)).toBeLessThan(1e-12);
      d.forEach((v) => expect(v).toBeGreaterThanOrEqual(0));
    }
  });

  it('nothing observed gives certainty of 0 matches', () => {
    expect(familyMatchDist({ n: 6, ones: 0, zeros: 0 })).toEqual([1]);
  });

  it('rejects impossible observations', () => {
    expect(() => familyMatchDist({ n: 4, ones: 3, zeros: 2 })).toThrow();
    expect(() => familyMatchDist({ n: 4, ones: -1, zeros: 0 })).toThrow();
    expect(() => familyMatchDist({ n: 4, ones: 1.5, zeros: 0 })).toThrow();
  });
});

describe('combine', () => {
  it('agrees with brute force over all balanced codewords for families of 6 + 5', () => {
    for (const [o6, z6, o5, z5] of [
      [3, 3, 2, 3],
      [2, 1, 1, 2],
      [4, 0, 0, 3],
      [0, 0, 2, 1],
      [6, 0, 5, 0],
    ] as const) {
      const obs6 = observation(6, o6, z6);
      const obs5 = observation(5, o5, z5);
      const found = o6 + z6 + o5 + z5;
      const brute = new Array(found + 1).fill(0);
      for (const a of balancedCodewords(6)) {
        for (const b of balancedCodewords(5)) {
          brute[matches(a.mask, obs6) + matches(b.mask, obs5)] += a.p * b.p;
        }
      }
      const got = combine([
        familyMatchDist({ n: 6, ones: o6, zeros: z6 }),
        familyMatchDist({ n: 5, ones: o5, zeros: z5 }),
      ]);
      expectDistClose(got, brute);
    }
  });

  it('a balanced code is stricter than the coin model: 13 perfect matches is likelier than 2^-13', () => {
    const d = combine([
      familyMatchDist({ n: 7, ones: 3, zeros: 4 }),
      familyMatchDist({ n: 6, ones: 3, zeros: 3 }),
    ]);
    expect(d.length).toBe(14);
    expect(tailAtLeast(d, 13)).toBeGreaterThan(2 ** -13);
    expect(tailAtLeast(d, 13)).toBeCloseTo((1 / 35 / 2) * (1 / 20), 15);
  });

  it('combine of no families is certainty of 0 matches, and sums stay at 1', () => {
    expect(combine([])).toEqual([1]);
    const many = Array.from({ length: 30 }, (_, i) =>
      familyMatchDist({ n: 5 + (i % 7), ones: 2, zeros: 1 + (i % 3) }),
    );
    expect(Math.abs(sum(combine(many)) - 1)).toBeLessThan(1e-12);
  });
});

describe('tailAtLeast', () => {
  const d = [0.1, 0.2, 0.3, 0.4];
  it('sums the upper tail', () => {
    expect(tailAtLeast(d, 0)).toBeCloseTo(1, 15);
    expect(tailAtLeast(d, 2)).toBeCloseTo(0.7, 15);
    expect(tailAtLeast(d, 3)).toBeCloseTo(0.4, 15);
  });
  it('is 1 below the range and 0 above it, and never throws on an empty distribution', () => {
    expect(tailAtLeast(d, -3)).toBe(1);
    expect(tailAtLeast(d, 4)).toBe(0);
    expect(tailAtLeast([], 0)).toBe(1);
    expect(tailAtLeast([], 1)).toBe(0);
  });
});

describe('log-space path (used by score)', () => {
  const fams: FamilyObs[] = [
    { n: 9, ones: 4, zeros: 3 },
    { n: 6, ones: 2, zeros: 2 },
    { n: 4, ones: 4, zeros: 0 },
    { n: 11, ones: 0, zeros: 5 },
  ];
  it('agrees with the linear distributions and tails', () => {
    const lin = combine(fams.map(familyMatchDist));
    const log = logCombine(fams.map(logFamilyMatchDist));
    expect(log.length).toBe(lin.length);
    log.forEach((v, j) => expect(Math.abs(Math.exp(v) - lin[j]!)).toBeLessThan(1e-14));
    for (let k = -1; k <= lin.length + 1; k++) {
      expect(Math.abs(Math.exp(logTailAtLeast(log, k)) - tailAtLeast(lin, k))).toBeLessThan(1e-14);
    }
  });
  it('does not underflow where the linear tail does', () => {
    const big = Array.from({ length: 140 }, () => logFamilyMatchDist({ n: 10, ones: 5, zeros: 5 }));
    const d = logCombine(big);
    const t = logTailAtLeast(d, 1400);
    expect(t).toBeCloseTo(-140 * Math.log(252), 8);
    expect(Math.exp(t)).toBe(0);
  });
});
