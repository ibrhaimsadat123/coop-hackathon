import type { FamilyReach } from './reach.js';
import type { Slot } from './types.js';
/**
 * The families a trace can use, each with its size and how many of its slots `align` can read back
 * (their surrounding text points at one place only), read from the author's own text, which is
 * what a copy is cut from. Families of fewer than 4 slots are left out (ADR 0001, point 2).
 * Works on any subset of the slots findSlots proposed: families come from the stored slots.
 */
export declare function readableFamilies(text: string, slots: Slot[]): FamilyReach[];
/** Marks a trace can read back: the readable slots of all usable families. */
export declare function readableMarks(text: string, slots: Slot[]): number;
/**
 * Refuses a slot list that cannot belong to this text: a span outside it, spans out of order or
 * overlapping, or a span that does not hold one of the slot's two stored forms (compared without
 * regard to case, as align reads them). The stored list was made from a text, and handing it a
 * different one would otherwise read garbage, or put a marked copy together out of the wrong
 * pieces, instead of failing.
 */
export declare function checkSlots(text: string, slots: Slot[]): void;
