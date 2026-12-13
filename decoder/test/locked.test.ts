import { describe, expect, it } from 'vitest';
import { isLocked } from '../src/locked.js';
import { RULES } from '../src/rules.js';

describe('isLocked', () => {
  it('does not lock an ordinary phrase', () => {
    expect(isLocked('in order to')).toBe(false);
  });

  it('locks modals, negations, money, years, months and only', () => {
    for (const p of ['will', 'not', '$5', '2027', 'March', 'only', 'shall']) {
      expect(isLocked(p)).toBe(true);
    }
  });

  it('locks spelled-out numbers', () => {
    for (const p of ['seven', 'twenty', 'hundred', 'million', 'percent', 'half', 'quarter']) {
      expect(isLocked(p)).toBe(true);
    }
  });

  it('locks a phrase when any word in it is locked', () => {
    expect(isLocked('we must go')).toBe(true);
    expect(isLocked("don't")).toBe(true);
  });

  it('never locks either form of a swap rule', () => {
    for (const r of RULES) {
      expect(isLocked(r.forms[0])).toBe(false);
      expect(isLocked(r.forms[1])).toBe(false);
    }
  });
});
