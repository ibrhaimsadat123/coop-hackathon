import { codeword, type CandidateId, type Codeword } from '../../decoder/src/codeword.js';
import type { Observation } from '../../decoder/src/score.js';
import type { Slot } from '../../decoder/src/types.js';

export interface ChannelModel {
  flipRate: number;
  bias?: { family: string; towards: 0 | 1; strength: number };
}

export function drawTrialCopy(
  ids: readonly CandidateId[], slots: Slot[], leakerAbsent: boolean, trial: number, rng: () => number,
) {
  const below = (limit: number) => Math.floor(rng() * limit);
  const key = Buffer.alloc(32);
  for (let attempt = 0; attempt < 100; attempt++) {
    for (let offset = 0; offset < key.length; offset += 4) {
      key.writeUInt32LE(below(0x100000000), offset);
    }
    const version = `simulation-${trial}-${below(0x100000000)}`;
    const leaker = leakerAbsent ? 'label:absent-leaker' : ids[below(ids.length)];
    const codewords = new Map(ids.map((id) => [id, codeword(key, id, version, slots)]));
    if (!leakerAbsent) return { leaker, leakerCodeword: codewords.get(leaker)!, codewords };

    const leakerCodeword = codeword(key, leaker, version, slots);
    // A different id can yield identical marks on a small document. Redraw the trial.
    if ([...codewords.values()].every((word) => !word.every((mark, index) => mark === leakerCodeword[index]))) {
      return { leaker, leakerCodeword, codewords };
    }
  }
  throw new Error('Could not draw a distinct absent leaker codeword after 100 attempts');
}

/** Mulberry32, returning a number in [0, 1). */
export function seededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 0x100000000;
  };
}

export function applyChannel(
  cw: Codeword, slots: Slot[], { flipRate, bias }: ChannelModel, rng: () => number,
): Observation[] {
  return slots.map(({ family }, index) => {
    const flipped = cw[index] ^ Number(rng() < flipRate);
    if (bias && family === bias.family && rng() < bias.strength) return bias.towards;
    return flipped as 0 | 1;
  });
}

/** Draw a contiguous excerpt uniformly from the valid sentence starts. */
export function excerpt(
  slots: Slot[], sentenceStarts: number[], sentences: number, rng: () => number,
): boolean[] {
  const length = Math.min(sentences, sentenceStarts.length);
  if (length <= 0) return slots.map(() => false);
  const first = Math.floor(rng() * (sentenceStarts.length - length + 1));
  const start = sentenceStarts[first];
  const end = sentenceStarts[first + length] ?? Infinity;
  return slots.map((slot) => slot.start >= start && slot.start < end);
}
