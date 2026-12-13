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

  it('has content-word swaps, each detectable in both forms and unlocked', () => {
    const content = RULES.filter((r) => r.family === 'content');
    const ids = content.map((r) => r.id);
    for (const id of ['requests-seeks', 'reviewed-examined', 'plans-intends', 'assess-evaluate', 'main-primary']) {
      expect(ids).toContain(id);
    }
    for (const r of content) {
      expect(r.shortDetectable).toBe(true);
      expect(isLocked(r.forms[0])).toBe(false);
      expect(isLocked(r.forms[1])).toBe(false);
    }
  });

  it('sorts every rule into one of three families and keeps ids unique', () => {
    expect(new Set(RULES.map((r) => r.family))).toEqual(new Set(['word', 'content', 'comma']));
    expect(new Set(RULES.map((r) => r.id)).size).toBe(RULES.length);
  });

  it('puts the that, in-order-to and prior-to rules in word and the commas in comma', () => {
    const family = (id: string) => RULES.find((r) => r.id === id)?.family;
    expect(family('in-order-to')).toBe('word');
    expect(family('prior-to')).toBe('word');
    expect(family('that-said')).toBe('word');
    expect(family('serial-comma')).toBe('comma');
    expect(family('intro-however')).toBe('comma');
  });

  it('has no pair an editor pushes toward', () => {
    const banned = ['utilize', 'utilise', 'use', 'purchase', 'buy', 'obtained', 'got', 'retain', 'keep', 'ahead of'];
    for (const r of RULES.filter((x) => x.family === 'content')) {
      for (const form of r.forms) expect(banned).not.toContain(form);
    }
  });
});
