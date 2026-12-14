import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { RULES } from '../../decoder/src/rules.js';
import { CONTENT_FAMILY, CONTENT_HALVES, findSlots } from '../../decoder/src/slots.js';
import type { Slot } from '../../decoder/src/types.js';

/** A family needs this many slots before the decoder uses it (ADR 0001, point 2). */
export const MIN_FAMILY = 4;
/** Context kept on each side of a slot when checking that align can find it again. */
const CONTEXT = 30;

const WORD = /[A-Za-z0-9]/;

function normalize(text: string): string {
  return text
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

function escape(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function countOccurrences(haystack: string, needle: RegExp): number {
  let n = 0;
  for (let i = 0; i <= haystack.length; ) {
    needle.lastIndex = i;
    const m = needle.exec(haystack);
    if (!m) break;
    n++;
    i = m.index + 1; // overlapping matches count too
  }
  return n;
}

/** Up to CONTEXT characters of context, cut at a word boundary so no half word is kept. */
function leftContext(text: string, start: number): string {
  const from = Math.max(0, start - CONTEXT);
  let ctx = text.slice(from, start);
  if (from > 0 && WORD.test(text[from - 1]!) && WORD.test(ctx[0] ?? ' ')) {
    ctx = ctx.replace(/^[A-Za-z0-9]+/, '');
  }
  return ctx;
}

function rightContext(text: string, end: number): string {
  const to = Math.min(text.length, end + CONTEXT);
  let ctx = text.slice(end, to);
  if (to < text.length && WORD.test(text[to]!) && WORD.test(ctx[ctx.length - 1] ?? ' ')) {
    ctx = ctx.replace(/[A-Za-z0-9]+$/, '');
  }
  return ctx;
}

export interface SlotReading {
  slot: Slot;
  matched: string;
  /** Matched form plus up to 30 characters each side occurs exactly once in the document. */
  readable: boolean;
  /** Stricter: the same context occurs once even with either form of the pair in the slot. */
  readableAnyForm: boolean;
}

/** Approximates align: a mark is readable only if its context points at one place. */
export function readSlots(body: string, slots: Slot[]): SlotReading[] {
  const doc = normalize(body);
  return slots.map((slot) => {
    const left = normalize(leftContext(body, slot.start));
    const matched = body.slice(slot.start, slot.end);
    const right = normalize(rightContext(body, slot.end));
    const exact = new RegExp(escape(left + normalize(matched) + right), 'g');
    const anyForm = new RegExp(
      escape(left) + '(?:' + slot.forms.map((f) => escape(normalize(f))).join('|') + ')' + escape(right),
      'g',
    );
    return {
      slot,
      matched,
      readable: countOccurrences(doc, exact) === 1,
      readableAnyForm: countOccurrences(doc, anyForm) === 1,
    };
  });
}

export function splitMemo(memo: string): { header: string; body: string } {
  const blocks = memo.replace(/\r\n/g, '\n').split(/\n\n/);
  return { header: blocks[0] ?? '', body: blocks.slice(1).join('\n\n').trim() };
}

/** Sentences in the body. A short paragraph with no end punctuation is a heading, not a sentence. */
export function countSentences(body: string): number {
  let total = 0;
  for (const para of body.split(/\n\s*\n/)) {
    const text = para.trim();
    if (!text) continue;
    if (!/[.!?]$/.test(text) && !text.includes('\n') && text.split(/\s+/).length <= 8) continue;
    total += text.split(/[.!?]+(?:\s+|$)/).filter(Boolean).length;
  }
  return total;
}

export interface FamilyCount {
  family: string;
  slots: number;
  readable: number;
  readableAnyForm: number;
}

export interface SlotCount {
  sentences: number;
  readings: SlotReading[];
  families: FamilyCount[];
  usableSlots: number;
  readableUsable: number;
  readableAnyFormUsable: number;
}

export function measureMemo(memo: string): SlotCount {
  const { body } = splitMemo(memo);
  const readings = readSlots(body, findSlots(body));
  // Content slots are split in two families by findSlots, so list the halves in place of `content`.
  const order = [...new Set(RULES.map((r) => r.family))].flatMap((family) =>
    family === CONTENT_FAMILY ? [...CONTENT_HALVES] : [family]);
  const families = order.map((family) => {
    const mine = readings.filter((r) => r.slot.family === family);
    return {
      family,
      slots: mine.length,
      readable: mine.filter((r) => r.readable).length,
      readableAnyForm: mine.filter((r) => r.readableAnyForm).length,
    };
  });
  const sum = (pick: (f: FamilyCount) => number) =>
    families.reduce((n, f) => (pick(f) >= MIN_FAMILY ? n + pick(f) : n), 0);
  return {
    sentences: countSentences(body),
    readings,
    families,
    usableSlots: sum((f) => f.slots),
    readableUsable: sum((f) => f.readable),
    readableAnyFormUsable: sum((f) => f.readableAnyForm),
  };
}

export function report(m: SlotCount): string {
  const per = (n: number) => (n / m.sentences).toFixed(3);
  const lines = [
    `Sentences: ${m.sentences}`,
    'Slots per family (slots / readable / readable with either form):',
    ...m.families.map(
      (f) => `  ${f.family}: ${f.slots} / ${f.readable} / ${f.readableAnyForm}` +
        (f.slots < MIN_FAMILY ? ' (family too small, ignored)' : ''),
    ),
    `Usable slots (families with ${MIN_FAMILY} or more): ${m.usableSlots}`,
    `Usable marks per sentence: ${per(m.usableSlots)}`,
    `Readable usable marks (context is unique, families with ${MIN_FAMILY} or more readable): ${m.readableUsable}`,
    `Readable marks per sentence: ${per(m.readableUsable)}`,
    `Readable with either form (stricter check): ${m.readableAnyFormUsable} (${per(m.readableAnyFormUsable)} per sentence)`,
    '',
    'Slots:',
    ...m.readings.map(
      (r) => `  [${r.slot.family}] ${JSON.stringify(r.matched)} at ${r.slot.start}: ` +
        (r.readable ? 'readable' : 'NOT readable') + (r.readableAnyForm ? '' : ' (repeats with other form)'),
    ),
  ];
  return lines.join('\n') + '\n';
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const memo = readFileSync(new URL('../fixtures/demo-memo.txt', import.meta.url), 'utf8');
  const text = report(measureMemo(memo));
  process.stdout.write(text);
  const out = new URL('../out/', import.meta.url);
  mkdirSync(out, { recursive: true });
  writeFileSync(new URL('slot-count.txt', out), text, 'utf8');
}
