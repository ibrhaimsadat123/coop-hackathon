import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { comparePairs } from '../src/pair-compare.js';
import { pairSheetEntries } from '../src/pair-sheet.js';

const entries = pairSheetEntries();
const sheetLines = (list = entries) => list.map((e) => `${e.number}. ${e.sentence}`);
const fixture = (name: string) =>
  readFileSync(new URL(`../fixtures/pairs/${name}.txt`, import.meta.url), 'utf8');
const pairCount = new Set(entries.map((e) => e.id)).size;

describe('comparePairs on real channel files', () => {
  for (const channel of ['phone', 'slack', 'gmail', 'gdocs']) {
    it(`${channel}: all pairs PASS`, () => {
      const results = comparePairs(fixture(channel));
      expect(results).toHaveLength(pairCount);
      expect(pairCount).toBe(31);
      expect(results.filter((r) => r.status !== 'PASS')).toEqual([]);
    });
  }
});

describe('comparePairs on constructed files', () => {
  it('passes the untouched sheet', () => {
    expect(comparePairs(sheetLines().join('\n')).every((r) => r.status === 'PASS')).toBe(true);
  });

  it('ignores numbering noise and numbers on their own line', () => {
    const noisy = entries.map((e, i) =>
      [`${e.number}. `, `.${e.number}\n`, `•${e.number} `, `${e.number}\n`][i % 4] + e.sentence,
    );
    expect(comparePairs(noisy.join('\n')).every((r) => r.status === 'PASS')).toBe(true);
  });

  it('reports a swapped sentence as FLIP for that pair only', () => {
    const target = entries[2]; // first form of its pair
    const other = entries.find((e) => e.id === target.id && e.number !== target.number)!;
    const lines = entries.map((e) => `${e.number}. ${e === target ? other.sentence : e.sentence}`);
    const results = comparePairs(lines.join('\n'));
    const flips = results.filter((r) => r.status !== 'PASS');
    expect(flips).toEqual([{ id: target.id, status: 'FLIP', entries: [target.number] }]);
  });

  it('reports a deleted sentence as FAIL', () => {
    const target = entries[10];
    const lines = sheetLines(entries.filter((e) => e !== target));
    const bad = comparePairs(lines.join('\n')).filter((r) => r.status !== 'PASS');
    expect(bad).toEqual([{ id: target.id, status: 'FAIL', entries: [target.number] }]);
  });

  it('reports one changed word as FAIL', () => {
    const target = entries[20];
    const lines = entries.map(
      (e) => `${e.number}. ${e === target ? e.sentence.replace('records', 'documents').replace('team', 'group') : e.sentence}`,
    );
    const bad = comparePairs(lines.join('\n')).filter((r) => r.status !== 'PASS');
    expect(bad).toEqual([{ id: target.id, status: 'FAIL', entries: [target.number] }]);
  });

  it('does not let a form that is a substring of the other pass by inclusion', () => {
    // "We said the records are complete." is not inside "We said that ..." but a trailing
    // fragment must not satisfy a full sentence either.
    const target = entries[0];
    const lines = entries.map((e) => `${e.number}. ${e === target ? e.sentence.slice(0, -1) + ' today.' : e.sentence}`);
    const bad = comparePairs(lines.join('\n')).filter((r) => r.status !== 'PASS');
    expect(bad.map((r) => r.status)).toEqual(['FAIL']);
  });

  it('normalises smart quotes and whitespace', () => {
    const text = sheetLines().join('\n\n').replace(/'/g, '\u2019');
    expect(comparePairs(text).every((r) => r.status === 'PASS')).toBe(true);
  });
});
