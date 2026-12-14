/**
 * Which marks of a block `align` can read back from a copy, per family. The capacity meter and the
 * "more text needed" line of a trace both start from this, so they agree.
 */
import { align } from './align.js';
import { usableFamilies } from './codeword.js';
import type { FamilyReach } from './reach.js';
import type { Slot } from './types.js';

/**
 * The families a trace can use, each with its size and how many of its slots `align` can read back
 * (their surrounding text points at one place only), read from the author's own text, which is
 * what a copy is cut from. Families of fewer than 4 slots are left out (ADR 0001, point 2).
 * Works on any subset of the slots findSlots proposed: families come from the stored slots.
 */
export function readableFamilies(text: string, slots: Slot[]): FamilyReach[] {
  checkSlots(text, slots);
  const families = usableFamilies(slots);
  if (families.size === 0) return [];
  const seen = align(text, slots, text);
  return [...families.keys()].sort().map((family) => {
    const idx = families.get(family)!;
    return { n: idx.length, readable: idx.filter((i) => seen[i] !== null).length };
  });
}

/** Marks a trace can read back: the readable slots of all usable families. */
export function readableMarks(text: string, slots: Slot[]): number {
  return readableFamilies(text, slots).reduce((n, f) => n + f.readable, 0);
}

/**
 * Refuses a slot list that cannot belong to this text: a span outside it, spans out of order or
 * overlapping, or a span that does not hold one of the slot's two stored forms (compared without
 * regard to case, as align reads them). The stored list was made from a text, and handing it a
 * different one would otherwise read garbage, or put a marked copy together out of the wrong
 * pieces, instead of failing.
 */
export function checkSlots(text: string, slots: Slot[]): void {
  let end = 0;
  for (const s of slots) {
    const fits = s.start >= end && s.end > s.start && s.end <= text.length;
    const span = fits ? text.slice(s.start, s.end).toLowerCase() : '';
    if (!fits || (span !== s.forms[0].toLowerCase() && span !== s.forms[1].toLowerCase())) {
      throw new RangeError(`slot ${s.id} (${s.start} to ${s.end}) does not fit this text of ${text.length} characters`);
    }
    end = s.end;
  }
}
