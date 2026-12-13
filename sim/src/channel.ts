import { codeword, type CandidateId, type Codeword } from '../../decoder/src/codeword.js';
import type { Observation } from '../../decoder/src/score.js';
import { CONTENT_HALVES } from '../../decoder/src/slots.js';
import type { Slot } from '../../decoder/src/types.js';

/**
 * A push towards one mark. It hits every slot of the listed families. `family` is the old
 * single-family form and is kept so old callers work; `families` wins when both are given.
 */
export interface Bias {
  family?: string;
  families?: readonly string[];
  towards: 0 | 1;
  strength: number;
}

export interface ChannelModel {
  flipRate: number;
  bias?: Bias;
}

/**
 * single: the picked family alone, as before the content split (can push content-a alone).
 * real: a content pick pushes both content halves, because any route that changes synonyms hits both.
 */
export type BiasGroups = 'single' | 'real';

/** The families one pick pushes. word and comma are always alone. */
export function biasedFamilies(family: string, groups: BiasGroups): readonly string[] {
  return groups === 'real' && (CONTENT_HALVES as readonly string[]).includes(family) ? CONTENT_HALVES : [family];
}

/**
 * What a bias pick chooses from.
 * families: one of the usable families, so content (two halves) is picked twice as often as word or comma.
 * groups: one of the real channel groups (word, content, comma) with equal chance. Needs real groups.
 */
export type BiasPick = 'families' | 'groups';

/**
 * Draw a bias: a family or group, a direction and a strength. The draws and their order do not depend on
 * `groups` or `pick`, so every mode consumes the same random numbers here.
 */
export function chooseBias(
  usable: readonly string[], strengths: readonly number[], groups: BiasGroups, rng: () => number,
  pick: BiasPick = 'families',
): Bias {
  if (pick === 'groups' && groups !== 'real') throw new Error("Picking by group needs bias groups 'real'");
  const below = (limit: number) => Math.floor(rng() * limit);
  const choices = pick === 'groups'
    ? [...new Map(usable.map((family) => [biasedFamilies(family, groups).join('+'), family])).values()]
    : usable;
  const family = choices[below(choices.length)];
  const towards = below(2) === 0 ? 0 : 1;
  const strength = strengths[below(strengths.length)];
  return { families: biasedFamilies(family, groups), towards, strength };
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
  const pushed = bias ? new Set(bias.families ?? (bias.family === undefined ? [] : [bias.family])) : null;
  return slots.map(({ family }, index) => {
    const flipped = cw[index] ^ Number(rng() < flipRate);
    if (bias && pushed!.has(family) && rng() < bias.strength) return bias.towards;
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
