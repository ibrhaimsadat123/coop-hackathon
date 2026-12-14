import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pairSheetEntries } from './pair-sheet.js';

export type PairEntry = { id: string; number: number; sentence: string };
export type PairResult = {
  id: string;
  status: 'PASS' | 'FLIP' | 'FAIL';
  entries: number[];
  /** Only on the trailing EXTRA result: returned sentences nothing on the sheet explains. */
  leftover?: string[];
};

function clean(text: string): string {
  return text
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

// Numbering noise only, and only at the start of a line: digits with optional bullet/dot/comma/
// bracket decoration ("12.", ".37", "bullet 44", ",62"), alone on the line or before the sentence.
// Numbers inside a sentence are never touched, so an inserted "12" still fails.
const LINE_NUMBER = /^\s*[\u2022\u00b7*\-\u2013\u2014.,;:(\[]*\d+[.):\]]*(?:\s+|$)/;

function returnedSentences(text: string): string[] {
  // Only strip at a sentence boundary: a line that continues a wrapped sentence keeps its
  // leading number ("the\n12 records" must fail).
  const lines: string[] = [];
  let gathered = '';
  for (const raw of text.split(/\r?\n/)) {
    const atBoundary = gathered.trim() === '' || /[.!?]\s*$/.test(gathered);
    const line = atBoundary ? raw.replace(LINE_NUMBER, '') : raw;
    lines.push(line);
    gathered += ' ' + line;
  }
  // The committed slack capture doubles every full stop ("..."), so repeated terminal periods
  // are collapsed; this is punctuation noise, not a word change.
  const stripped = clean(lines.join(' ')).replace(/\.{2,}(?= |$)/g, '.');
  return stripped.split(/(?<=[.!?]) /).filter(Boolean);
}

function count(list: string[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const item of list) m.set(item, (m.get(item) ?? 0) + 1);
  return m;
}

/**
 * Match each sheet sentence by its text, ignoring numbering. The returned text is reduced to
 * whole sentences (so a form that is a substring of its sibling cannot match by inclusion) and
 * compared as a multiset against the sheet's sentences.
 *
 * Every sheet entry first consumes an identical returned sentence. An entry left over is
 * FLIP if the other form of its pair is in the returned text beyond what the sheet itself
 * contains (an unconsumed surplus copy: that form turned up in place of this one), otherwise
 * FAIL (words changed, or the sentence is missing). Each surplus copy explains at most one
 * flip.
 *
 * Any returned sentence still unexplained afterwards (duplicate, extra, stray fragment) is
 * reported in a final EXTRA result with status FAIL.
 *
 * Two forms trading places (5 <-> 6) is PASS by design: numbering is ignored and no words
 * change, so every sheet sentence is still present exactly once.
 */
export function comparePairs(returnedText: string, entries: PairEntry[] = pairSheetEntries()): PairResult[] {
  const returned = count(returnedSentences(returnedText));
  const unmatched: PairEntry[] = [];
  const available = new Map(returned);
  const sheet = new Map<string, number>();
  for (const e of entries) {
    const text = clean(e.sentence);
    sheet.set(text, (sheet.get(text) ?? 0) + 1);
  }
  for (const e of entries) {
    const text = clean(e.sentence);
    const left = available.get(text) ?? 0;
    if (left > 0) available.set(text, left - 1);
    else unmatched.push(e);
  }
  // Surplus = returned copies that no sheet entry consumed.
  const surplus = new Map<string, number>();
  for (const [text, n] of available) if (n > 0) surplus.set(text, n);

  const bad = new Map<number, 'FLIP' | 'FAIL'>();
  for (const e of unmatched) {
    const siblings = entries.filter((o) => o.id === e.id && o.number !== e.number);
    const sibling = siblings.find((o) => (surplus.get(clean(o.sentence)) ?? 0) > 0);
    if (sibling) {
      const key = clean(sibling.sentence);
      surplus.set(key, surplus.get(key)! - 1);
      bad.set(e.number, 'FLIP');
    } else bad.set(e.number, 'FAIL');
  }

  const results = new Map<string, PairResult>();
  for (const e of entries) {
    const r = results.get(e.id) ?? { id: e.id, status: 'PASS' as const, entries: [] };
    const status = bad.get(e.number);
    if (status) {
      r.entries.push(e.number);
      if (status === 'FAIL' || r.status === 'PASS') r.status = status;
    }
    results.set(e.id, r);
  }
  const out = [...results.values()];
  const leftover = [...surplus].flatMap(([text, n]) => Array<string>(n).fill(text));
  if (leftover.length) out.push({ id: 'EXTRA', status: 'FAIL', entries: [], leftover });
  return out;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [channel, filename] = process.argv.slice(2);
  if (!channel || !filename) {
    console.error('Usage: tsx src/pair-compare.ts <channel> <returned.txt>');
    process.exit(2);
  }
  console.log(`Channel: ${channel}`);
  for (const r of comparePairs(readFileSync(filename, 'utf8'))) {
    if (r.leftover) console.log(`EXTRA: FAIL (${r.leftover.length} leftover sentences: ${r.leftover.map((t) => JSON.stringify(t)).join('; ')})`);
    else console.log(r.status === 'PASS' ? `${r.id}: PASS` : `${r.id}: ${r.status} (entries ${r.entries.join(', ')})`);
    if (r.status !== 'PASS') process.exitCode = 1;
  }
}
