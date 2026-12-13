import { tokens, isLocked } from './locked.js';
import { RULES } from './rules.js';
import type { Slot, SwapRule } from './types.js';

const WINDOW = 3;

interface Candidate {
  start: number;
  end: number;
  rule: SwapRule;
  original: 0 | 1;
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

function atSentenceStart(text: string, index: number): boolean {
  return /(^|[.!?]["')\]]*\s+|\n\s*)$/.test(text.slice(0, index));
}

function touchesLocked(text: string, start: number, end: number): boolean {
  const left = tokens(text.slice(0, start)).slice(-WINDOW);
  const right = tokens(text.slice(end)).slice(0, WINDOW);
  return isLocked(left.join(' ')) || isLocked(right.join(' '));
}

export function findSlots(text: string, rules: SwapRule[] = RULES): Slot[] {
  const found: Candidate[] = [];
  for (const rule of rules) {
    for (const original of [0, 1] as const) {
      if (original === 1 && !rule.shortDetectable) continue;
      for (const m of text.matchAll(formRegex(rule.forms[original]))) {
        const start = m.index!;
        const end = start + m[0].length;
        if (rule.family === 'intro-comma' && !atSentenceStart(text, start)) continue;
        if (touchesLocked(text, start, end)) continue;
        found.push({ start, end, rule, original });
      }
    }
  }

  // Longest match wins an overlap; ties go to the earlier start.
  found.sort((a, b) => b.end - b.start - (a.end - a.start) || a.start - b.start);
  const kept: Candidate[] = [];
  for (const c of found) {
    if (!kept.some((k) => c.start < k.end && k.start < c.end)) kept.push(c);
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
