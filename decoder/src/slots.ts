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

/** Words are joined by whitespace (and quote marks) only, and a blank line (a paragraph break) is not a join. */
const joined = (gap: string): boolean => /^[\s'"\u2018\u2019\u201C\u201D]*$/.test(gap) && /\s/.test(gap) && !/\n[^\S\n]*\n/.test(gap);
/** A word as the guards read it: lower case, without quote marks around it ("'thoroughly'"). */
const bare = (w: string): string => w.toLowerCase().replace(/^['’]+|['’]+$/g, '');

/** The neighbouring words a rule's guard looks at. */
function swapContext(text: string, spans: TokenSpan[], start: number, end: number, form: 0 | 1): SwapContext {
  const earlier = spans.filter((t) => t.end <= start);
  const beforeWords: string[] = [];
  let to = start;
  let commaBefore = false;
  for (let i = earlier.length - 1; i >= 0 && beforeWords.length < 4; i--) {
    const t = earlier[i]!;
    const gap = text.slice(t.end, to);
    if (!joined(gap)) {
      commaBefore = gap.includes(',');
      break;
    }
    beforeWords.push(bare(t.text));
    to = t.start;
  }
  const after: string[] = [];
  let at = end;
  for (const t of spans.filter((x) => x.start >= end)) {
    if (after.length === 6 || !joined(text.slice(at, t.start))) break;
    after.push(bare(t.text));
    at = t.end;
  }
  return { form, before: beforeWords[0] ?? null, beforeWords, commaBefore, after };
}

/** A match glued to a hyphen or an apostrophe is part of another word or contraction: "know that's", "peer-reviewed". */
function glued(text: string, start: number, end: number): boolean {
  return /[-'’]/.test(text[start - 1] ?? '') || /[-'’]/.test(text[end] ?? '');
}

/**
 * Propose slots in the AUTHOR'S text. Run it on the author's original only, never on a rendered copy:
 * several guards depend on which form the author wrote ("reviews" needs a subject before it, "plans to"
 * does too, "examines" does not), so a copy can give a different slot list than the original.
 * align, trace and render all take the slot list found in the original.
 */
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
