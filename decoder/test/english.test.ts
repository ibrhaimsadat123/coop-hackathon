import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { capacity, ENGLISH_BAR, englishShare, looksEnglish } from '../src/capacity.js';
import { findSlots } from '../src/slots.js';
import { english, other } from './language-samples.js';

const memo = readFileSync(new URL('../../sim/fixtures/demo-memo.txt', import.meta.url), 'utf8');
const kpi = english['finance KPI text, numbers heavy']!;
const boardPack = `${memo}\n\n${kpi}\n\n${kpi}\n\n${kpi}`;

describe('the English check', () => {
  it('passes every ordinary English sample, with room to spare', () => {
    for (const [name, text] of Object.entries(english)) {
      expect(looksEnglish(text), `${name}: ${englishShare(text).toFixed(3)}`).toBe(true);
    }
    expect(looksEnglish(memo), `demo: ${englishShare(memo).toFixed(3)}`).toBe(true);
  });

  it('passes the demo document with 240 words of KPI text added', () => {
    const added = boardPack.slice(memo.length).split(/\s+/).filter(Boolean).length;
    expect(added).toBeGreaterThanOrEqual(240);
    expect(looksEnglish(boardPack), `board pack: ${englishShare(boardPack).toFixed(3)}`).toBe(true);
    const r = capacity(boardPack, findSlots(boardPack), 5);
    expect(r.english).toBe(true);
    expect(r.refused ?? '').not.toMatch(/English/);
  });

  it('refuses every non-English sample', () => {
    for (const [name, text] of Object.entries(other)) {
      expect(looksEnglish(text), `${name}: ${englishShare(text).toFixed(3)}`).toBe(false);
    }
  });

  it('keeps a clear gap on both sides of the bar', () => {
    const top = Math.max(...Object.values(other).map(englishShare));
    const bottom = Math.min(...[...Object.values(english), memo, boardPack].map(englishShare));
    expect(top).toBeLessThan(ENGLISH_BAR);
    expect(bottom).toBeGreaterThan(ENGLISH_BAR);
    // at least 1.5 points of share between the bar and the nearest sample on either side
    expect(ENGLISH_BAR - top).toBeGreaterThanOrEqual(0.015);
    expect(bottom - ENGLISH_BAR).toBeGreaterThanOrEqual(0.015);
  });

  it('counts lowercased alphabetic words only: numbers, all-caps words and bullet markers are ignored', () => {
    const base = 'The plan is sound and the team will report to the board that the work is on track.';
    expect(englishShare(`${base} 1 2 3 4 5 6 7 8 9 10 $4.2M 18.4% - - - * * *`)).toBeCloseTo(englishShare(base), 10);
    expect(englishShare(`${base} PROJECT HARBOR STATUS UPDATE CONFIDENTIAL`)).toBeCloseTo(englishShare(base), 10);
    expect(englishShare('')).toBe(0);
    expect(englishShare('123 456 %%%')).toBe(0);
  });

  it('says "too short" for a short text, whatever its language', () => {
    const shortEnglish = 'The team met on Monday. They agreed that the plan is sound.';
    const r = capacity(shortEnglish, findSlots(shortEnglish), 5);
    expect(r.refused).toMatch(/too short/i);
    const shortFrench = 'Le comité a examiné la proposition. Il a trouvé que le plan est solide.';
    const f = capacity(shortFrench, [], 5);
    expect(f.refused).toMatch(/too short/i);
    // a four-sentence opening of the demo is "too short", not "not English"
    const opening = memo.split(/(?<=\.) /).slice(0, 4).join(' ');
    expect(capacity(opening, findSlots(opening), 5).refused).toMatch(/too short/i);
  });

  it('refuses long non-English text as "not English", after the length check', () => {
    const long = other.french!.repeat(2);
    const r = capacity(long, findSlots(long), 5);
    expect(r.english).toBe(false);
    expect(r.refused).toMatch(/English/);
  });
});
