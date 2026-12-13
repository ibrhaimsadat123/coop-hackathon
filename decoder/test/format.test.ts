import { describe, expect, it } from 'vitest';
import { formatOdds } from '../src/format.js';

describe('formatOdds', () => {
  it('rounds 1/p to 2 significant figures with en-US grouping', () => {
    expect(formatOdds(1 / 50_000)).toBe('about 1 in 50,000');
    expect(formatOdds(1 / 1_637)).toBe('about 1 in 1,600');
    expect(formatOdds(5 / 8192)).toBe('about 1 in 1,600'); // the plan's 13 coin matches, 5 candidates
    expect(formatOdds(1 / 123_456_789)).toBe('about 1 in 120,000,000');
    expect(formatOdds(1 / 37)).toBe('about 1 in 37');
    expect(formatOdds(1 / 1_000)).toBe('about 1 in 1,000');
  });

  it('keeps 2 significant figures below 10', () => {
    expect(formatOdds(0.4)).toBe('about 1 in 2.5');
    expect(formatOdds(1 / 3)).toBe('about 1 in 3');
    expect(formatOdds(0.3)).toBe('about 1 in 3.3');
  });

  it('caps very small odds', () => {
    expect(formatOdds(1e-12)).toBe('less than 1 in 1,000,000,000');
    expect(formatOdds(0)).toBe('less than 1 in 1,000,000,000');
    expect(formatOdds(1e-9)).toBe('about 1 in 1,000,000,000');
  });

  it('floors anything >= 0.5, and anything not a number, at about 1 in 2', () => {
    expect(formatOdds(0.6)).toBe('about 1 in 2');
    expect(formatOdds(0.5)).toBe('about 1 in 2');
    expect(formatOdds(1)).toBe('about 1 in 2');
    expect(formatOdds(Number.NaN)).toBe('about 1 in 2');
  });
});
