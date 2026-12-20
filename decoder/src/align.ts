/**
 * Read each slot's state (0, 1 or missing) out of a pasted passage.
 *
 * Each slot gets one regex built from its own surroundings in the original text. Anything that
 * cannot be read with certainty is null: a slot cut by the edge of the paste, a context that
 * is not there, a context that is not unique in the original, or two places in the paste that
 * disagree. Missing is always safe; a wrong state is not.
 */
import { normalize } from './normalize.js';
import type { Observation } from './score.js';
import type { Slot } from './types.js';

/** Characters of context kept on each side of a slot. */
const CONTEXT = 30;
/** The second, shorter read that looks for a duplicate with the other form. */
const SHORT_CONTEXT = 12;
/** A slot at the edge of the document needs at least this much context on that side, or none (then it is anchored). */
const MIN_EDGE_CONTEXT = 8;

const WORD = /[A-Za-z0-9]/;
const isWord = (c: string | undefined): boolean => c !== undefined && WORD.test(c);

function escape(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Slots stand in for themselves as one character each while a context window is normalised. The
 * block of 256 Private Use characters is chosen so that none of them occurs in the original text.
 */
function freeMarkBase(text: string): number | null {
  for (let base = 0xe000; base < 0xf800; base += 0x100) {
    let used = false;
    for (let c = base; c < base + 0x100 && !used; c++) used = text.includes(String.fromCharCode(c));
    if (!used) return base;
  }
  return null;
}

/** Regex source for already-normalised text. A space is optional next to punctuation. */
function pattern(s: string, isMark: (c: string) => boolean): string {
  const punct = (c: string | undefined): boolean =>
    c !== undefined && !isMark(c) && !/[\p{L}\p{N}\s]/u.test(c);
  let out = '';
  for (let i = 0; i < s.length; i++) {
    const c = s[i]!;
    out += c === ' ' ? (punct(s[i - 1]) || punct(s[i + 1]) ? '\\s*' : '\\s+') : escape(c);
  }
  return out;
}

/**
 * The context window around slots[k]: [lo, hi). It never cuts a word, and it grows to hold a
 * neighbouring slot whole. With sentenceBound it also stops at the sentence's own edges.
 */
function contextWindow(
  text: string,
  slots: Slot[],
  k: number,
  size: number,
  sentenceBound: boolean,
): [number, number] {
  const s = slots[k]!;
  let lo = Math.max(0, s.start - size);
  while (lo < s.start && isWord(text[lo - 1]) && isWord(text[lo])) lo++;
  let hi = Math.min(text.length, s.end + size);
  while (hi > s.end && isWord(text[hi - 1]) && isWord(text[hi])) hi--;
  if (sentenceBound) {
    const before = [...text.slice(lo, s.start).matchAll(/[.!?]["')\]]*\s+/g)].pop();
    if (before) lo += before.index! + before[0].length;
    const after = /[.!?]["')\]]*(?=\s|$)/.exec(text.slice(s.end, hi));
    if (after) hi = s.end + after.index + after[0].length;
  }
  for (const o of slots) {
    if (o.start < lo && lo < o.end) lo = o.start;
    if (o.start < hi && hi < o.end) hi = o.end;
  }
  return [lo, hi];
}

interface Plan {
  /** Group 1 = forms[0], group 2 = forms[1]. */
  regex: RegExp;
  /**
   * True for a match of the short form that a cut paste would also produce: at the very start of the
   * document "to close" could be what is left of "in order to close", and at the very end "said" could
   * be what is left of "said that". Such a match is not evidence of the short form.
   */
  ambiguous: (m: RegExpExecArray) => boolean;
}

/**
 * A slot's regex, or null if its context cannot be trusted: at the start or end of the document
 * a side with some context but fewer than 8 characters is too weak. A side with no context at all
 * is anchored with ^ or $ instead, so a cut paste cannot match the short form.
 */
function buildPlan(
  text: string,
  slots: Slot[],
  k: number,
  base: number,
  size: number,
  sentenceBound: boolean,
): Plan | null {
  const s = slots[k]!;
  const [lo, hi] = contextWindow(text, slots, k, size, sentenceBound);
  let anchorStart = false;
  let anchorEnd = false;
  if (!sentenceBound) {
    if (lo === 0) {
      const n = normalize(text.slice(0, s.start)).length;
      if (n === 0) anchorStart = true;
      else if (n < MIN_EDGE_CONTEXT) return null;
    }
    if (hi === text.length) {
      const n = normalize(text.slice(s.end)).length;
      if (n === 0) anchorEnd = true;
      else if (n < MIN_EDGE_CONTEXT) return null;
    }
  }

  const isMark = (c: string): boolean => c >= String.fromCharCode(base) && c <= String.fromCharCode(base + 0xff);
  const inside = slots.map((o, i) => ({ o, i })).filter(({ o }) => o.start >= lo && o.end <= hi);
  const markOf = (i: number): string => String.fromCharCode(base + (i - inside[0]!.i));
  let marked = '';
  let at = lo;
  for (const { o, i } of inside) {
    marked += text.slice(at, o.start) + markOf(i);
    at = o.end;
  }
  marked += text.slice(at, hi);

  const norm = normalize(marked);
  const sources = new Map<string, string>();
  const startsWord = new Map<string, boolean>();
  const endsWord = new Map<string, boolean>();
  for (const { o, i } of inside) {
    const mark = markOf(i);
    const [a, b] = [pattern(o.forms[0], isMark), pattern(o.forms[1], isMark)];
    sources.set(mark, i === k ? `(?:(${a})|(${b}))` : `(?:${a}|${b})`);
    startsWord.set(mark, o.forms.every((f) => isWord(f[0])));
    endsWord.set(mark, o.forms.every((f) => isWord(f[f.length - 1])));
  }

  let src = pattern(norm, isMark).replace(/[\uE000-\uF8FF]/g, (m) => sources.get(m) ?? m);
  const first = norm[0];
  const last = norm[norm.length - 1];
  if (anchorStart) src = `^${src}`;
  else if (first !== undefined && (startsWord.get(first) ?? isWord(first))) src = `(?<![A-Za-z0-9])${src}`;
  if (anchorEnd) src = `${src}$`;
  else if (last !== undefined && (endsWord.get(last) ?? isWord(last))) src = `${src}(?![A-Za-z0-9])`;
  const [long, short] = [s.forms[0].toLowerCase(), s.forms[1].toLowerCase()];
  const cutAtStart = anchorStart && long.endsWith(short);
  const cutAtEnd = anchorEnd && long.startsWith(short);
  const ambiguous = (m: RegExpExecArray): boolean => {
    if (m[1] !== undefined) return false;
    if (cutAtEnd) return true;
    // A real short form at a sentence start is capitalised, a cut is not.
    return cutAtStart && !(s.capitalised && m[0][0] !== m[0][0]!.toLowerCase());
  };
  return { regex: new RegExp(src, 'gi'), ambiguous };
}

/**
 * The state at every place the regex matches, overlapping matches included. A place is where a match
 * ends: two matches that end together, in the same state, are one place seen from two starting points
 * (", and" and " and" inside it, when the context starts at a neighbouring ", and" slot).
 */
function statesIn(plan: Plan, haystack: string, checkCut = false, overlapping = true): (0 | 1)[] {
  const { regex } = plan;
  const out: (0 | 1)[] = [];
  const places = new Set<string>();
  const add = (end: number, state: 0 | 1): void => {
    if (!overlapping || !places.has(`${end}:${state}`)) out.push(state);
    places.add(`${end}:${state}`);
  };
  regex.lastIndex = 0;
  for (let m = regex.exec(haystack); m !== null; m = regex.exec(haystack)) {
    const end = m.index + m[0].length;
    // An ambiguous match counts as both states, so the slot reads null.
    if (checkCut && plan.ambiguous(m)) {
      add(end, 0);
      add(end, 1);
    } else add(end, m[1] !== undefined ? 0 : 1);
    // The short context can start inside the long form itself ("in order [to close]"): count that once.
    if (overlapping) regex.lastIndex = m.index + 1;
  }
  return out;
}

/** A "<verb> that" slot: forms[0] ends with " that" and forms[1] is that form without it. */
function isThatSlot(s: Slot): boolean {
  return s.forms[0].endsWith(' that') && s.forms[1] === s.forms[0].slice(0, -' that'.length);
}

export function align(text: string, slots: Slot[], pasted: string): Observation[] {
  const haystack = normalize(pasted);
  const original = normalize(text);
  const base = freeMarkBase(text);
  return slots.map((s, k): Observation => {
    if (haystack === '' || base === null) return null;
    // "believe that that schedule": an editor drops one "that", and the short form would read as true.
    // Found from the slot's own forms (long form = short form + " that"), not from a family name.
    // slots.ts already refuses to propose such a slot; this is the second line of defence.
    if (isThatSlot(s) && /^\s+that(?![A-Za-z0-9])/i.test(text.slice(s.end))) return null;

    const full = buildPlan(text, slots, k, base, CONTEXT, false);
    if (!full) return null;
    // The context must name this slot and no other place in the original, short form included.
    const inOriginal = statesIn(full, original);
    if (inOriginal.length !== 1 || inOriginal[0] !== s.original) return null;

    const seen = new Set(statesIn(full, haystack, true));
    if (seen.size !== 1) return null;

    // A duplicate whose long context was broken by a sentence edge can still show the other form. The
    // short context must name this slot alone in the original, or a duplicate cannot be told apart.
    const short = buildPlan(text, slots, k, base, SHORT_CONTEXT, true);
    if (!short || statesIn(short, original, false, false).length !== 1) return null;
    if (new Set(statesIn(short, haystack, false, false)).size > 1) return null;
    return [...seen][0]!;
  });
}
