/**
 * Read each slot's state (0, 1 or missing) out of a pasted passage.
 *
 * Each slot gets one regex built from its own surroundings in the original text. Anything that
 * cannot be read with certainty is null: a slot cut by the edge of the paste, a context that
 * is not there, or two places in the paste that disagree. Missing is always safe; a wrong
 * state is not.
 */
import { normalize } from './normalize.js';
import type { Observation } from './score.js';
import type { Slot } from './types.js';

/** Characters of context kept on each side of a slot. */
const CONTEXT = 30;
/** Stand-ins for slots while a context window is normalised. */
const MARK_BASE = 0xe000;

const WORD = /[A-Za-z0-9]/;
const isWord = (c: string | undefined): boolean => c !== undefined && WORD.test(c);
const isMark = (c: string): boolean => c >= '\uE000' && c <= '\uE0FF';
const isPunct = (c: string | undefined): boolean =>
  c !== undefined && !isMark(c) && !/[\p{L}\p{N}\s]/u.test(c);

function escape(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Regex source for already-normalised text. A space is optional next to punctuation. */
function pattern(s: string): string {
  let out = '';
  for (let i = 0; i < s.length; i++) {
    const c = s[i]!;
    out += c === ' ' ? (isPunct(s[i - 1]) || isPunct(s[i + 1]) ? '\\s*' : '\\s+') : escape(c);
  }
  return out;
}

/** The context window around slots[k]: [lo, hi) never cuts a word or another slot. */
function contextWindow(text: string, slots: Slot[], k: number): [number, number] {
  const s = slots[k]!;
  let lo = Math.max(0, s.start - CONTEXT);
  while (lo < s.start && isWord(text[lo - 1]) && isWord(text[lo])) lo++;
  let hi = Math.min(text.length, s.end + CONTEXT);
  while (hi > s.end && isWord(text[hi - 1]) && isWord(text[hi])) hi--;
  for (const o of slots) {
    if (o.start < lo && lo < o.end) lo = o.end;
    if (o.start < hi && hi < o.end) hi = o.start;
  }
  return [lo, hi];
}

/** A slot's regex. Group 1 = forms[0], group 2 = forms[1]. */
function slotRegex(text: string, slots: Slot[], k: number): RegExp {
  const [lo, hi] = contextWindow(text, slots, k);
  const inside = slots.map((s, i) => ({ s, i })).filter(({ s }) => s.start >= lo && s.end <= hi);
  let marked = '';
  let at = lo;
  for (const { s, i } of inside) {
    marked += text.slice(at, s.start) + String.fromCharCode(MARK_BASE + (i - inside[0]!.i));
    at = s.end;
  }
  marked += text.slice(at, hi);

  const norm = normalize(marked);
  const sources = new Map<string, string>();
  const startsWord = new Map<string, boolean>();
  const endsWord = new Map<string, boolean>();
  for (const { s, i } of inside) {
    const mark = String.fromCharCode(MARK_BASE + (i - inside[0]!.i));
    const [a, b] = [pattern(s.forms[0]), pattern(s.forms[1])];
    sources.set(mark, i === k ? `(?:(${a})|(${b}))` : `(?:${a}|${b})`);
    startsWord.set(mark, s.forms.every((f) => isWord(f[0])));
    endsWord.set(mark, s.forms.every((f) => isWord(f[f.length - 1])));
  }

  let src = pattern(norm).replace(/[\uE000-\uE0FF]/g, (m) => sources.get(m) ?? '');
  const first = norm[0];
  const last = norm[norm.length - 1];
  if (first !== undefined && (startsWord.get(first) ?? isWord(first))) src = `(?<![A-Za-z0-9])${src}`;
  if (last !== undefined && (endsWord.get(last) ?? isWord(last))) src = `${src}(?![A-Za-z0-9])`;
  return new RegExp(src, 'gi');
}

export function align(text: string, slots: Slot[], pasted: string): Observation[] {
  const haystack = normalize(pasted);
  return slots.map((_, k): Observation => {
    if (haystack === '') return null;
    let seen: 0 | 1 | null = null;
    for (const m of haystack.matchAll(slotRegex(text, slots, k))) {
      const state = m[1] !== undefined ? 0 : 1;
      if (seen !== null && seen !== state) return null;
      seen = state;
    }
    return seen;
  });
}
