import { createHmac } from 'node:crypto';
import type { Slot } from './types.js';

export type CandidateId = `acct:${string}` | `label:${string}`;
/** Someone shown or issued a copy. `name` is what the author sees; the id is never shown. */
export type Candidate = { id: CandidateId; name: string };
/** One value per slot, 0 or 1. Value v means render slot.forms[v]. */
export type Codeword = Uint8Array;

const MIN_FAMILY = 4;

/** Normalise a free-text label: trim, collapse whitespace, lower case. */
export function candidateIdForLabel(label: string): CandidateId {
  return `label:${label.trim().replace(/\s+/g, ' ').toLowerCase()}`;
}

/** Family name -> slot indices, only families with at least 4 slots. */
export function usableFamilies(slots: Slot[]): Map<string, number[]> {
  const all = new Map<string, number[]>();
  slots.forEach((s, i) => {
    const list = all.get(s.family);
    if (list) list.push(i);
    else all.set(s.family, [i]);
  });
  for (const [family, idx] of all) {
    if (idx.length < MIN_FAMILY) all.delete(family);
  }
  return all;
}

export class Stream {
  private buf = Buffer.alloc(0);
  private pos = 0;
  private counter = 0;

  constructor(
    private key: Uint8Array,
    private seed: string,
  ) {}

  private u32(): number {
    if (this.pos + 4 > this.buf.length) {
      this.buf = createHmac('sha256', this.key).update(`${this.seed}|${this.counter++}`).digest();
      this.pos = 0;
    }
    const v = this.buf.readUInt32BE(this.pos);
    this.pos += 4;
    return v;
  }

  /** Uniform integer in [0, n), by rejection sampling. */
  below(n: number): number {
    const limit = 0x100000000 - (0x100000000 % n);
    let v = this.u32();
    while (v >= limit) v = this.u32();
    return v % n;
  }
}

/**
 * One draw: the original everywhere, then every usable family (in name order) shuffled from the
 * stream to exactly half-and-half. Internal and test-only: the public codeword() calls it and redraws
 * from the same stream if the result is the original text itself.
 */
export function drawCodeword(stream: Stream, slots: Slot[], families: Map<string, number[]>): Codeword {
  const cw = new Uint8Array(slots.length);
  slots.forEach((s, i) => {
    cw[i] = s.original;
  });
  for (const family of [...families.keys()].sort()) {
    const idx = [...families.get(family)!];
    for (let i = idx.length - 1; i > 0; i--) {
      const j = stream.below(i + 1);
      [idx[i], idx[j]] = [idx[j]!, idx[i]!];
    }
    const half = Math.floor(idx.length / 2);
    idx.forEach((slotIndex, k) => {
      cw[slotIndex] = k < half ? 1 : 0;
    });
    if (idx.length % 2 === 1) cw[idx[half]!] = stream.below(2) as 0 | 1;
  }
  return cw;
}

/** Test-only: the stream a candidate's codeword is drawn from. */
export function codewordStream(key: Uint8Array, candidateId: CandidateId, blockVersionId: string): Stream {
  return new Stream(key, `${blockVersionId}|${candidateId}`);
}

/**
 * Redraws allowed when a draw equals the original. Never reached in practice: a family of 4 or more
 * has at least 6 balanced patterns, so one draw equals the original with chance at most 1 in 6, and
 * 64 draws in a row would be 6^-64. The cap only makes sure the loop can never run for ever.
 */
const MAX_REDRAWS = 64;

export function codeword(
  key: Uint8Array,
  candidateId: CandidateId,
  blockVersionId: string,
  slots: Slot[],
): Codeword {
  const families = usableFamilies(slots);
  // With no usable family every copy would be the original text, which can't be traced to anyone.
  // capacity already refuses such a text, so asking for a copy of it is a caller's mistake.
  if (families.size === 0) {
    throw new RangeError('codeword: no family has 4 or more slots, so no copy can be marked (capacity refuses this text)');
  }
  const stream = codewordStream(key, candidateId, blockVersionId);
  const isOriginal = (c: Codeword): boolean => c.every((v, i) => v === slots[i]!.original);
  let cw = drawCodeword(stream, slots, families);
  // A copy identical to the author's original could not be traced to anyone. Draw again from the same
  // stream (so trace rebuilds the same copy from the key alone).
  for (let n = 0; n < MAX_REDRAWS && isOriginal(cw); n++) {
    cw = drawCodeword(stream, slots, families);
  }
  // Unreachable in practice (chance at most 6^-65), but it keeps "never the original" exact.
  if (isOriginal(cw)) throw new Error('codeword: every redraw equalled the original');
  return cw;
}

function popcount32(v: number): number {
  v -= (v >>> 1) & 0x55555555;
  v = (v & 0x33333333) + ((v >>> 2) & 0x33333333);
  v = (v + (v >>> 4)) & 0x0f0f0f0f;
  return Math.imul(v, 0x01010101) >>> 24;
}

/**
 * Pairs of candidates whose copies differ in `within` or fewer slots of the usable families. For a
 * future warning to the author; not used by the app before 21 Dec.
 *
 * Each copy's usable slots are packed into 32-bit words, so two copies are compared with XOR and a
 * bit count, and a pair is dropped as soon as its count passes `within`. The result is exactly that
 * of comparing slot by slot. Throws RangeError if a codeword's length is not the number of slots, or a
 * value is not 0 or 1, or if `within` is not a non-negative integer.
 */
export function nearCopies(
  slots: Slot[],
  codewords: Map<CandidateId, Codeword>,
  within = 2,
): { a: CandidateId; b: CandidateId; differ: number }[] {
  if (!Number.isInteger(within) || within < 0) {
    throw new RangeError(`nearCopies: within must be a non-negative integer, got ${within}`);
  }
  for (const [id, cw] of codewords) {
    if (cw.length !== slots.length) {
      throw new RangeError(`codeword for ${id}: ${cw.length} values, slots: ${slots.length}`);
    }
    for (let i = 0; i < cw.length; i++) {
      if (cw[i] !== 0 && cw[i] !== 1) throw new RangeError(`codeword for ${id}: value ${cw[i]} at slot ${i}, expected 0 or 1`);
    }
  }
  const usable = [...usableFamilies(slots).values()].flat();
  const ids = [...codewords.keys()];
  const words = Math.ceil(usable.length / 32);
  const packed = new Uint32Array(ids.length * words);
  ids.forEach((id, n) => {
    const cw = codewords.get(id)!;
    const base = n * words;
    for (let k = 0; k < usable.length; k++) {
      if (cw[usable[k]!] !== 0) packed[base + (k >>> 5)]! |= 1 << (k & 31);
    }
  });
  const out: { a: CandidateId; b: CandidateId; differ: number }[] = [];
  for (let x = 0; x < ids.length; x++) {
    const xb = x * words;
    for (let y = x + 1; y < ids.length; y++) {
      const yb = y * words;
      let differ = 0;
      for (let w = 0; w < words && differ <= within; w++) {
        differ += popcount32(packed[xb + w]! ^ packed[yb + w]!);
      }
      if (differ <= within) out.push({ a: ids[x]!, b: ids[y]!, differ });
    }
  }
  return out;
}
