/**
 * Pure mapping from the decoder's TraceResult to what the screen shows. No sentence is written
 * here: every sentence comes from result.text or the per-candidate strings. This file only adds
 * neutral state labels, short step outcomes, and plain integers taken straight from the result.
 */
import type { TraceResponse, TraceResult } from './types.js';

export type Tone = 'named' | 'shortlist' | 'inconclusive' | 'original';

export function toneOf(result: TraceResult): Tone {
  return result.verdict;
}

/** The neutral state label. Never claims more than the verdict: no "confirmed", no "match". */
export function stateLabel(result: TraceResult): string {
  switch (result.verdict) {
    case 'named':
      return 'NAMED';
    case 'shortlist':
      return 'SHORTLIST';
    case 'inconclusive':
      return 'INCONCLUSIVE';
    case 'original':
      return 'ORIGINAL TEXT';
  }
}

export interface Step {
  n: string;
  /** What the decoder does at this step, in mono uppercase. */
  label: string;
  /** The same step narrated while it runs. */
  active: string;
  /** The real outcome, shown once the step ticks. */
  outcome: string;
}

/**
 * The five steps, in the order trace() does the work (decoder/src/trace.ts):
 * normalise and align the paste, read the marks, check against the author's original (trace
 * returns early if it is the original), score every copy, then apply the naming line from
 * score.ts (below 1 in 100,000 and at least 100 times ahead of the next copy).
 */
export function stepsFor(response: TraceResponse | null, copyCount: number): Step[] {
  const r = response?.result;
  const copies = response ? response.copies.length : copyCount;
  return [
    {
      n: '01',
      label: 'NORMALISE THE PASTE',
      active: 'NORMALISING THE PASTE',
      outcome: response ? `${response.pastedCharacters} CHARACTERS` : '',
    },
    {
      n: '02',
      label: 'READ THE MARKS',
      active: 'READING THE MARKS',
      outcome: r ? marksOutcome(r) : '',
    },
    {
      n: '03',
      label: 'CHECK AGAINST THE ORIGINAL',
      active: 'CHECKING AGAINST THE ORIGINAL',
      outcome: r ? originalOutcome(r) : '',
    },
    {
      n: '04',
      label: copies > 0 ? `COMPARE ${copies} COPIES` : 'COMPARE THE COPIES',
      active: copies > 0 ? `COMPARING ${copies} COPIES` : 'COMPARING THE COPIES',
      outcome: r ? compareOutcome(r, copies) : '',
    },
    {
      n: '05',
      label: 'CHECK THE NAMING LINE',
      active: 'CHECKING THE NAMING LINE',
      outcome: r ? namingOutcome(r) : '',
    },
  ];
}

function marksOutcome(r: TraceResult): string {
  const read = `${r.slots.found} / ${r.slots.total} READ`;
  return r.slots.setAside > 0 ? `${read}, ${r.slots.setAside} SET ASIDE` : read;
}

function originalOutcome(r: TraceResult): string {
  if (r.verdict === 'original') return 'ORIGINAL TEXT';
  if (r.text.matchesOriginal) return 'MATCHES SO FAR';
  if (r.slots.found - r.slots.setAside === 0) return 'NO MARKS TO CHECK';
  return 'DIFFERS';
}

function compareOutcome(r: TraceResult, copies: number): string {
  if (r.verdict === 'original') return 'NOT NEEDED';
  if (r.unjudged > 0) return `${r.unjudged} UNJUDGED`;
  return `${copies} SCORED`;
}

function namingOutcome(r: TraceResult): string {
  if (r.verdict === 'original') return 'NOT NEEDED';
  return r.verdict === 'named' ? 'MET' : 'NOT MET';
}

/**
 * Which copies stay lit after the subtraction. Named: only the named copy. Shortlist: its members.
 * Inconclusive: nobody is ruled out, so nobody dims. Original: no copy is implicated, so all dim.
 */
export function survivorsOf(response: TraceResponse): Set<string> {
  const r = response.result;
  if (r.verdict === 'named') return new Set(r.candidates.slice(0, 1).map((c) => c.name));
  if (r.verdict === 'shortlist') return new Set(r.candidates.map((c) => c.name));
  if (r.verdict === 'inconclusive') return new Set(response.copies);
  return new Set();
}

export interface Word {
  text: string;
  /** Part of the named copy's name inside the verdict sentence. */
  isName: boolean;
  /**
   * Words that must stay on one line share a group number: each candidate name in the sentence
   * (the named copy or the shortlist) and the "1 in N" odds phrase. Null for any other word.
   */
  keep: number | null;
}

/**
 * The verdict sentence split into words at its spaces, verbatim: joining the words with single
 * spaces gives back the decoder's string. For a named result, the words that hold the named copy's
 * display name (the same words the decoder put in the sentence) are flagged, so they can rise from
 * dim to full contrast.
 */
export function verdictWords(result: TraceResult): Word[] {
  const sentence = result.text.verdict;
  const name = result.verdict === 'named' ? result.candidates[0]?.name : undefined;
  const from = name ? sentence.indexOf(name) : -1;
  const to = from + (name?.length ?? 0);
  // Ranges kept whole: every candidate name the decoder wrote into the sentence (the named copy,
  // or each shortlist member), then the odds phrase ("1 in 1,000,000,000.").
  const ranges: Array<[number, number]> = [];
  const names = [...new Set(result.candidates.map((c) => c.name))].sort((a, b) => b.length - a.length);
  for (const n of names) {
    if (!n) continue;
    for (let at = sentence.indexOf(n); at >= 0; at = sentence.indexOf(n, at + n.length)) {
      const end = at + n.length;
      if (!ranges.some(([a, b]) => at < b && end > a)) ranges.push([at, end]);
    }
  }
  const odds = /1 in [\d,.]*\d\.?/.exec(sentence);
  if (odds) ranges.push([odds.index, odds.index + odds[0].length]);
  const words: Word[] = [];
  let pos = 0;
  for (const text of sentence.split(' ')) {
    const start = pos;
    pos += text.length + 1;
    if (text === '') continue;
    const end = start + text.length;
    const group = ranges.findIndex(([a, b]) => start < b && end > a);
    words.push({
      text,
      isName: from >= 0 && start < to && end > from,
      keep: group >= 0 ? group : null,
    });
  }
  return words;
}

/** The decoder lines shown under the verdict sentence, in order. Nulls are skipped. */
export function verdictNotes(result: TraceResult): string[] {
  return [result.text.unjudged, result.text.matchesOriginal].filter((s): s is string => s !== null);
}

/** The decoder strings behind "How we know", in order. */
export function evidenceLines(result: TraceResult): string[] {
  return [result.text.evidence, result.text.gap, result.text.moreText];
}

/** Every decoder string of a result as plain text, for "Copy result". */
export function resultText(result: TraceResult): string {
  return [result.text.verdict, ...verdictNotes(result), ...evidenceLines(result), result.text.disclaimer].join('\n');
}
