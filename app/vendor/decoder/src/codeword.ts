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

class Stream {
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

export function codeword(
  key: Uint8Array,
  candidateId: CandidateId,
  blockVersionId: string,
  slots: Slot[],
): Codeword {
  const cw = new Uint8Array(slots.length);
  slots.forEach((s, i) => {
    cw[i] = s.original;
  });
  const stream = new Stream(key, `${blockVersionId}|${candidateId}`);
  const families = usableFamilies(slots);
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
