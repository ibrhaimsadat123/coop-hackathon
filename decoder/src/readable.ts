/**
 * How many marks of a block `align` can read back from a copy. The capacity meter and the "more
 * text needed" line of a trace both use this one count, so they agree.
 */
import { align } from './align.js';
import { usableFamilies } from './codeword.js';
import type { Slot } from './types.js';

/**
 * Slots that carry a mark a trace can use: they belong to a family of at least 4 slots (ADR 0001,
 * point 2), and `align` can read them back, which means their surrounding text points at one
 * place only. Read from the author's own text, which is what a copy is cut from.
 * Works on any subset of the slots findSlots proposed: families come from the stored slots.
 */
export function readableMarks(text: string, slots: Slot[]): number {
  checkSlots(text, slots);
  const usable = new Set([...usableFamilies(slots).values()].flat());
  if (usable.size === 0) return 0;
  return align(text, slots, text).filter((seen, i) => seen !== null && usable.has(i)).length;
}

/**
 * Refuses a slot list that cannot belong to this text: a span outside it, or spans out of order
 * or overlapping. The stored list was made from a text, and handing it a different one would
 * otherwise read garbage (or run for a long time) instead of failing.
 */
export function checkSlots(text: string, slots: Slot[]): void {
  let end = 0;
  for (const s of slots) {
    if (!(s.start >= end && s.end > s.start && s.end <= text.length)) {
      throw new RangeError(`slot ${s.id} (${s.start} to ${s.end}) does not fit this text of ${text.length} characters`);
    }
    end = s.end;
  }
}
