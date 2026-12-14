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
    expect(bad.filter((r) => r.id !== 'EXTRA')).toEqual([{ id: target.id, status: 'FAIL', entries: [target.number] }]);
    expect(bad.map((r) => r.id)).toContain('EXTRA');
  });

  it('does not let a form that is a substring of the other pass by inclusion', () => {
    // "We said the records are complete." is not inside "We said that ..." but a trailing
    // fragment must not satisfy a full sentence either.
    const target = entries[0];
    const lines = entries.map((e) => `${e.number}. ${e === target ? e.sentence.slice(0, -1) + ' today.' : e.sentence}`);
    const bad = comparePairs(lines.join('\n')).filter((r) => r.status !== 'PASS');
    expect(bad.map((r) => r.id)).toEqual([target.id, 'EXTRA']);
  });

  it('normalises smart quotes and whitespace', () => {
    const text = sheetLines().join('\n\n').replace(/'/g, '\u2019');
    expect(comparePairs(text).every((r) => r.status === 'PASS')).toBe(true);
  });

  const nonPass = (text: string) => comparePairs(text).filter((r) => r.status !== 'PASS');

  it('fails a duplicated sentence as EXTRA', () => {
    const r = nonPass([...sheetLines(), `7. ${entries[6].sentence}`].join('\n'));
    expect(r).toEqual([{ id: 'EXTRA', status: 'FAIL', entries: [], leftover: [entries[6].sentence] }]);
  });

  it('fails an extra sentence with changed words', () => {
    const extra = 'The team reviewed the documents last week.';
    const r = nonPass([...sheetLines(), extra].join('\n'));
    expect(r.map((x) => x.id)).toEqual(['EXTRA']);
  });

  it('fails the whole sheet twice', () => {
    expect(nonPass([...sheetLines(), ...sheetLines()].join('\n')).map((x) => x.id)).toEqual(['EXTRA']);
  });

  it('fails a stray full stop', () => {
    expect(nonPass(sheetLines().join('\n') + '\n.\n').map((x) => x.id)).toEqual(['EXTRA']);
  });

  it('a flip hidden by an appended copy is still a failure', () => {
    const t = entries[2];
    const o = entries.find((e) => e.id === t.id && e.number !== t.number)!;
    const lines = [...sheetLines(entries.filter((e) => e !== t)), o.sentence];
    expect(nonPass(lines.join('\n'))).toEqual([{ id: t.id, status: 'FLIP', entries: [t.number] }]);
  });

  it('fails a number inserted mid-sentence', () => {
    const t = entries[0];
    const lines = entries.map((e) => `${e.number}. ${e === t ? e.sentence.replace('records', '12 records') : e.sentence}`);
    expect(nonPass(lines.join('\n')).map((x) => x.id)).toEqual([t.id, 'EXTRA']);
  });

  it('does not eat a comma inside a sentence', () => {
    const t = entries.find((e) => e.id === 'serial-comma' && e.sentence.includes('inventory,'))!;
    const lines = entries.map((e) => (e === t ? `${e.number}. ${e.sentence.replace('inventory,', 'inventory ,3')}` : `${e.number}. ${e.sentence}`));
    expect(nonPass(lines.join('\n')).map((x) => x.id)).toContain('serial-comma');
  });

  for (const id of ['serial-comma', 'intro-however']) {
    it(`reports a flip in ${id}`, () => {
      const t = entries.find((e) => e.id === id)!;
      const o = entries.find((e) => e.id === id && e !== t)!;
      const lines = entries.map((e) => `${e.number}. ${e === t ? o.sentence : e.sentence}`);
      expect(nonPass(lines.join('\n'))).toEqual([{ id, status: 'FLIP', entries: [t.number] }]);
    });
  }

  it('treats two forms trading places as PASS (numbering is ignored, no words change)', () => {
    const [a, b] = entries;
    const lines = entries.map((e) => `${e.number}. ${e === a ? b.sentence : e === b ? a.sentence : e.sentence}`);
    expect(nonPass(lines.join('\n'))).toEqual([]);
  });

  it('does not strip a number that starts a wrapped continuation line', () => {
    const a = entries.find((e) => e.sentence === 'The team reviewed the records last week.')!;
    const t1 = entries.map((e) => (e === a ? `${e.number}. The team reviewed the\n12 records last week.` : `${e.number}. ${e.sentence}`));
    expect(nonPass(t1.join('\n')).map((x) => x.id)).toContain(a.id);
    const b = entries.find((e) => e.id === 'serial-comma' && e.sentence.includes('inventory,'))!;
    const t2 = entries.map((e) => (e === b ? `${e.number}. The files cover payroll, inventory\n,3 and insurance.` : `${e.number}. ${e.sentence}`));
    const r = nonPass(t2.join('\n'));
    expect(r.find((x) => x.id === 'serial-comma')?.status).toBe('FAIL');
  });
});
