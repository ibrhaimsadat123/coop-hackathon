import { atSentenceStart, isNameAt, tokenLocked, tokenSpans } from './locked.js';
import type { TokenSpan } from './locked.js';
import { RULES } from './rules.js';
import type { Slot, SwapRule } from './types.js';

const WINDOW = 3;

interface Candidate {
  start: number;
  end: number;
  rule: SwapRule;
  original: 0 | 1;
  rejected: boolean;
}

function escape(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function formRegex(form: string): RegExp {
  const word = /[A-Za-z0-9]/;
  const before = word.test(form[0]!) ? '(?<![A-Za-z0-9])' : '';
  const after = word.test(form[form.length - 1]!) ? '(?![A-Za-z0-9])' : '';
  return new RegExp(`${before}${escape(form)}${after}`, 'gi');
}

function touchesLocked(text: string, spans: TokenSpan[], start: number, end: number): boolean {
  const left = spans.filter((t) => t.end <= start).slice(-WINDOW);
  const right = spans.filter((t) => t.start >= end).slice(0, WINDOW);
  return [...left, ...right].some((t) => tokenLocked(t.text) || isNameAt(text, t));
}

/** A "<verb> that" rule: the long form is the short form plus " that". */
function isThatRule(rule: SwapRule): boolean {
  return rule.forms[0] === `${rule.forms[1]} that`;
}

/** "confirm that that clause" would read as a stutter if the first "that" were dropped. */
function followedByThat(text: string, end: number): boolean {
  return /^\s+that(?![A-Za-z0-9])/i.test(text.slice(end));
}

export function findSlots(text: string, rules: SwapRule[] = RULES): Slot[] {
  const spans = tokenSpans(text);
  const found: Candidate[] = [];
  for (const rule of rules) {
    for (const original of [0, 1] as const) {
      if (original === 1 && !rule.shortDetectable) continue;
      for (const m of text.matchAll(formRegex(rule.forms[original]))) {
        const start = m.index!;
        const end = start + m[0].length;
        if (rule.id.startsWith('intro-') && !atSentenceStart(text, start)) continue;
        // A rejected match still blocks shorter matches inside it.
        const rejected =
          touchesLocked(text, spans, start, end) || (isThatRule(rule) && followedByThat(text, end));
        found.push({ start, end, rule, original, rejected });
      }
    }
  }

  // Longest match wins an overlap; ties go to the earlier start.
  found.sort((a, b) => b.end - b.start - (a.end - a.start) || a.start - b.start);
  const kept: Candidate[] = [];
  for (const c of found) {
    if (!kept.some((k) => c.start < k.end && k.start < c.end)) kept.push(c);
  }
  for (let i = kept.length - 1; i >= 0; i--) {
    if (kept[i]!.rejected) kept.splice(i, 1);
  }
  kept.sort((a, b) => a.start - b.start);

  return kept.map((c, id) => {
    const first = text[c.start]!;
    return {
      id,
      start: c.start,
      end: c.end,
      family: c.rule.family,
      forms: c.rule.forms,
      original: c.original,
      capitalised: first !== first.toLowerCase(),
    };
  });
}
