import { atSentenceStart, isNameAt, tokenLocked, tokenSpans } from './locked.js';
import type { TokenSpan } from './locked.js';
import { GUARDS, RULES } from './rules.js';
import type { SwapContext } from './rules.js';
import type { Slot, SwapRule } from './types.js';

const WINDOW = 3;
/** The rules' family for synonym swaps. A slot never carries it: findSlots splits it in two. */
export const CONTENT_FAMILY = 'content';
export const CONTENT_HALVES = ['content-a', 'content-b'] as const;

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

/** The neighbouring words a rule's guard looks at. Words must be joined by whitespace only. */
function swapContext(text: string, spans: TokenSpan[], start: number, end: number, form: 0 | 1): SwapContext {
  const prev = spans.filter((t) => t.end <= start).at(-1);
  const before = prev !== undefined && /^\s+$/.test(text.slice(prev.end, start)) ? prev.text.toLowerCase() : null;
  const after: string[] = [];
  let at = end;
  for (const t of spans.filter((x) => x.start >= end)) {
    if (after.length === 3 || !/^\s+$/.test(text.slice(at, t.start))) break;
    after.push(t.text.toLowerCase());
    at = t.end;
  }
  return { form, before, after, atEnd: text.slice(end).trim() === '' };
}

/** A match glued to a hyphen or an apostrophe is part of another word or contraction: "know that's", "peer-reviewed". */
function glued(text: string, start: number, end: number): boolean {
  return /[-'’]/.test(text[start - 1] ?? '') || /[-'’]/.test(text[end] ?? '');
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
        const guard = GUARDS[rule.id];
        const rejected =
          touchesLocked(text, spans, start, end) ||
          (isThatRule(rule) && followedByThat(text, end)) ||
          glued(text, start, end) ||
          (guard !== undefined && !guard(swapContext(text, spans, start, end, original)));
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

  // Content-word slots alternate between two families in document order (decided 13 Dec 2026), so
  // one biased channel can set aside only half of the content marks. Everything downstream (codewords,
  // odds, align, trace) reads the family from the slot, so this is the only place that splits.
  let contentSlots = 0;
  return kept.map((c, id) => {
    const first = text[c.start]!;
    const family = c.rule.family === CONTENT_FAMILY ? CONTENT_HALVES[contentSlots++ % 2]! : c.rule.family;
    return {
      id,
      start: c.start,
      end: c.end,
      family,
      forms: c.rule.forms,
      original: c.original,
      capitalised: first !== first.toLowerCase(),
    };
  });
}
