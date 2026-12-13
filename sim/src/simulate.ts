import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { codeword, usableFamilies, type CandidateId } from '../../decoder/src/codeword.js';
import { score } from '../../decoder/src/score.js';
import { findSlots } from '../../decoder/src/slots.js';
import type { Slot } from '../../decoder/src/types.js';
import { applyChannel, excerpt, seededRng, type ChannelModel } from './channel.js';

type Mode = 'random' | 'biased';
type Source = { kind: 'memo' } | { kind: 'synthetic'; marksPerSentence: number; families: number };

const out = new URL('../out/', import.meta.url);
const strengths = [0.8, 0.9, 1.0];

function loadDocument(source: Source): { slots: Slot[]; sentenceStarts: number[] } {
  if (source.kind === 'memo') {
    const memo = readFileSync(new URL('../fixtures/demo-memo.txt', import.meta.url), 'utf8');
    const body = memo.split(/\r?\n\r?\n/).slice(1).join('\n\n').trim();
    const sentenceStarts = [0];
    for (const match of body.matchAll(/[.!?]+\s+/g)) {
      sentenceStarts.push(match.index + match[0].length);
    }
    return { slots: findSlots(body), sentenceStarts };
  }

  const slots: Slot[] = [];
  const sentenceStarts = Array.from({ length: 200 }, (_, sentence) => {
    const start = slots.length * 2;
    const expected = (sentence + 1) * source.marksPerSentence;
    const total = Math.floor(expected + expected * Number.EPSILON);
    while (slots.length < total) {
      const id = slots.length;
      slots.push({
        id, start: id * 2, end: id * 2 + 1, family: `family-${id % source.families}`,
        forms: ['a', 'b'], original: 0, capitalised: false,
      });
    }
    return start;
  });
  return { slots, sentenceStarts };
}

function defaultFlipRate(): number {
  const path = new URL('flip-rates.json', out);
  if (!existsSync(path)) return 0.05;
  const measured = JSON.parse(readFileSync(path, 'utf8')) as Record<string, { overall: number }>;
  const rates = Object.values(measured).map((channel) => channel.overall);
  if (!rates.length || rates.some((rate) => !Number.isFinite(rate) || rate < 0 || rate > 1)) {
    throw new Error('flip-rates.json must contain channel overall rates between 0 and 1');
  }
  return Math.max(...rates);
}

interface RunOptions {
  source: Source;
  mode: Mode;
  trials: number;
  candidates: number;
  flipRate: number;
  seed: number;
}

function simulate(options: RunOptions) {
  const started = performance.now();
  const { source, mode, trials, candidates, flipRate, seed } = options;
  const rng = seededRng(seed);
  const { slots, sentenceStarts } = loadDocument(source);
  const sentenceCount = sentenceStarts.length;
  const lengths = source.kind === 'memo'
    ? [...new Set([5, 10, 15, 20, 25, 30].map((length) => Math.min(length, sentenceCount)))]
    : Array.from({ length: sentenceCount }, (_, index) => index + 1);
  const byLength = lengths.map((sentences) => ({
    sentences, trials: 0, trueLeakerNamed: 0, innocentsNamed: 0,
  }));
  const families = [...usableFamilies(slots).keys()];
  const usableSlots = slots.filter((slot) => families.includes(slot.family)).length;
  const ids = Array.from({ length: candidates }, (_, index): CandidateId => `label:candidate-${index}`);
  const below = (limit: number) => Math.floor(rng() * limit);

  for (let trial = 0; trial < trials; trial++) {
    const row = byLength[trial % byLength.length];
    const key = Buffer.alloc(32);
    for (let offset = 0; offset < key.length; offset += 4) {
      key.writeUInt32LE(below(0x100000000), offset);
    }
    const version = `simulation-${trial}-${below(0x100000000)}`;
    const leaker = ids[below(ids.length)];
    const inExcerpt = excerpt(slots, sentenceStarts, row.sentences, rng);
    const channel: ChannelModel = { flipRate };
    if (mode === 'biased' && families.length > 0) {
      channel.bias = {
        family: families[below(families.length)],
        towards: below(2) === 0 ? 0 : 1,
        strength: strengths[below(strengths.length)],
      };
    }
    const codewords = new Map(ids.map((id) => [id, codeword(key, id, version, slots)]));
    const observations = applyChannel(codewords.get(leaker)!, slots, channel, rng)
      .map((mark, index) => inExcerpt[index] ? mark : null);
    const { named } = score(slots, observations, codewords);
    row.trials++;
    if (named === leaker) row.trueLeakerNamed++;
    else if (named !== null) row.innocentsNamed++;
  }

  const results = byLength.map((row) => ({
    ...row, correctNamingRate: row.trials ? row.trueLeakerNamed / row.trials : null,
  }));
  const sentencesNeeded = results.find((row) => (row.correctNamingRate ?? 0) >= 0.9)?.sentences ?? null;
  return {
    ...options, sentenceCount, usableSlots, sentencesNeeded,
    thresholdResult: sentencesNeeded === null
      ? `not reached within ${lengths[Math.min(trials, lengths.length) - 1]} sentences`
      : `${sentencesNeeded} sentences`,
    innocentsNamed: results.reduce((sum, row) => sum + row.innocentsNamed, 0),
    results, elapsedSeconds: (performance.now() - started) / 1000,
  };
}

function numberOption(flag: string, value: string | undefined, fallback: number, integer = false): number {
  const number = value === undefined ? fallback : value.trim() === '' ? NaN : Number(value);
  if (!Number.isFinite(number) || number < 0 || (integer && !Number.isSafeInteger(number))) {
    throw new Error(`Invalid --${flag}: ${value}`);
  }
  return number;
}

const { values } = parseArgs({
  options: {
    mode: { type: 'string', default: 'random' },
    source: { type: 'string', default: 'memo' },
    trials: { type: 'string' },
    candidates: { type: 'string' },
    flip: { type: 'string' },
    seed: { type: 'string' },
    'marks-per-sentence': { type: 'string' },
    families: { type: 'string' },
    table: { type: 'boolean' },
  },
});

const { mode } = values;
if (mode !== 'random' && mode !== 'biased') throw new Error('Use --mode random or biased');
if (values.source !== 'memo' && values.source !== 'synthetic') {
  throw new Error('Use --source memo or synthetic');
}
const flipRate = values.flip === undefined ? defaultFlipRate() : numberOption('flip', values.flip, 0);
const seed = numberOption('seed', values.seed, 10, true);
const candidates = numberOption('candidates', values.candidates, 5, true);
const trials = numberOption('trials', values.trials, values.table ? 20_000 : 100_000, true);
if (flipRate > 1 || seed > 0xffffffff || candidates < 1 || trials < 1) {
  throw new Error('Use a flip rate in [0, 1], a 32-bit unsigned seed, and positive trial and candidate counts');
}

mkdirSync(out, { recursive: true });
if (values.table) {
  const sources: Source[] = [
    { kind: 'memo' },
    ...[0.29, 0.48, 0.7, 1.0, 1.5].map((marksPerSentence): Source => ({
      kind: 'synthetic', marksPerSentence, families: 2,
    })),
  ];
  const lines = [
    '# Sentences needed to name the true leaker in at least 90% of trials',
    '',
    `${trials.toLocaleString('en-US')} trials per source and mode, ${candidates} candidates, seed ${seed}.`,
    'Trials cycle through the tested excerpt lengths (100 per synthetic length with 20,000 trials).',
    'Synthetic slots are deterministic: the first S sentences contain floor(S * m) slots, placed round-robin across two families.',
    '',
    '| Source | Mode | Flip rate | Sentences needed | Innocents named |',
    '|---|---|---:|---|---:|',
  ];
  for (const source of sources) {
    const label = source.kind === 'memo' ? 'Memo' : `Synthetic ${source.marksPerSentence.toFixed(2)}`;
    for (const mode of ['random', 'biased'] as const) {
      const result = simulate({ source, mode, trials, candidates, flipRate, seed });
      lines.push(`| ${label} | ${mode} | ${flipRate} | ${result.thresholdResult} | ${result.innocentsNamed} |`);
      console.error(`${label} ${mode} completed in ${result.elapsedSeconds.toFixed(2)} s`);
    }
  }
  const markdown = lines.join('\n') + '\n';
  writeFileSync(new URL('sentences-needed.md', out), markdown);
  console.log(markdown);
} else {
  const source: Source = values.source === 'memo' ? { kind: 'memo' } : {
    kind: 'synthetic',
    marksPerSentence: numberOption('marks-per-sentence', values['marks-per-sentence'], 1),
    families: numberOption('families', values.families, 2, true),
  };
  if (source.kind === 'synthetic' && (source.families < 1 || source.marksPerSentence <= 0)) {
    throw new Error('Synthetic marks per sentence and family count must be positive');
  }
  const result = simulate({ source, mode, trials, candidates, flipRate, seed });
  const json = JSON.stringify(result, null, 2) + '\n';
  const prefix = source.kind === 'memo' ? 'sim' : 'sim-synthetic';
  writeFileSync(new URL(`${prefix}-${mode}.json`, out), json);
  console.log(json);
}
