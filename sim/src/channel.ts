import type { Codeword } from '../../decoder/src/codeword.js';
import type { Observation } from '../../decoder/src/score.js';
import type { Slot } from '../../decoder/src/types.js';

export interface ChannelModel {
  flipRate: number;
  bias?: { family: string; towards: 0 | 1; strength: number };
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
