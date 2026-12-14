import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { align } from '../../decoder/src/align.js';
import { usableFamilies, type CandidateId } from '../../decoder/src/codeword.js';
import { CONTENT_HALVES } from '../../decoder/src/slots.js';
import { NAMING_LINE, score, type Score } from '../../decoder/src/score.js';
import { findSlots } from '../../decoder/src/slots.js';
import type { Slot } from '../../decoder/src/types.js';
import type { Observation } from '../../decoder/src/score.js';
import {
  applyChannel, chooseBias, drawTrialCopy, excerpt, seededRng, type BiasGroups, type BiasPick, type ChannelModel,
} from './channel.js';

type Mode = 'random' | 'biased';
type Source = { kind: 'memo' } | { kind: 'synthetic'; marksPerSentence: number; families: number };

const out = new URL('../out/', import.meta.url);
const strengths = [0.8, 0.9, 1.0];

function loadDocument(source: Source): { slots: Slot[]; sentenceStarts: number[]; unreadable: Set<number> } {
  if (source.kind === 'memo') {
    // The whole file, as the decoder sees it: the date line next to "Recommendation" locks the first
    // "requests", so slots found on the body alone would differ from the real document.
    const memo = readFileSync(new URL('../fixtures/demo-memo.txt', import.meta.url), 'utf8');
    const sentenceStarts = [0];
    for (const match of memo.matchAll(/[.!?]+\s+/g)) {
      // The file ends with a full stop and a line break: that is the end, not another sentence.
      if (match.index + match[0].length < memo.trimEnd().length) sentenceStarts.push(match.index + match[0].length);
    }
    const slots = findSlots(memo);
    // A slot the real align cannot read even on a clean copy never gives a mark, so the channel hides it.
    const unreadable = new Set(
      align(memo, slots, memo).flatMap((observation, index) => (observation === null ? [index] : [])),
    );
    return { slots, sentenceStarts, unreadable };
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
  return { slots, sentenceStarts, unreadable: new Set() };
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
  leakerAbsent: boolean;
  groups: BiasGroups;
  pick: BiasPick;
}

/** What one trial looked like, for callers that want to tally it. */
interface TrialInfo {
  leaker: string;
  bias: ChannelModel['bias'];
  observations: Observation[];
  result: Score;
}

function range(first: number, last: number, step = 1): number[] {
  return Array.from({ length: Math.floor((last - first) / step) + 1 }, (_, index) => first + step * index);
}

function createSimulation(options: Omit<RunOptions, 'trials'>) {
  const { source, mode, candidates, flipRate, seed, leakerAbsent, groups, pick } = options;
  const { slots, sentenceStarts, unreadable } = loadDocument(source);
  const sentenceCount = sentenceStarts.length;
  // Up to the whole document: at the 1 in 100,000 line a leak needs about 40 sentences of the two pages.
  const memoLengths = [...new Set([5, 10, 15, 20, 25, 30, 40, 50, 60, sentenceCount].map((length) => Math.min(length, sentenceCount)))];
  const families = [...usableFamilies(slots).keys()];
  const usableSlots = slots.filter((slot) => families.includes(slot.family)).length;
  const ids = Array.from({ length: candidates }, (_, index): CandidateId => `label:candidate-${index}`);
  let trialCount = 0;

  /** namedFalseMatch, if given, collects the falseMatch of the top candidate whenever the true leaker is named. */
  function run(
    lengths: number[], trials: number, rng: () => number, namedFalseMatch?: number[], onTrial?: (info: TrialInfo) => void,
  ) {
    const byLength = lengths.map((sentences) => ({
      sentences, trials: 0, trueLeakerNamed: 0, innocentsNamed: 0,
    }));

    for (let trial = 0; trial < trials; trial++) {
      const row = byLength[trial % byLength.length];
      const { leaker, leakerCodeword, codewords } = drawTrialCopy(ids, slots, leakerAbsent, trialCount++, rng);
      const inExcerpt = excerpt(slots, sentenceStarts, row.sentences, rng);
      const channel: ChannelModel = { flipRate };
      if (mode === 'biased' && families.length > 0) {
        channel.bias = chooseBias(families, strengths, groups, rng, pick);
      }
      const observations = applyChannel(leakerCodeword, slots, channel, rng)
        .map((mark, index) => inExcerpt[index] && !unreadable.has(index) ? mark : null);
      const result = score(slots, observations, codewords);
      const { named, candidates: scored } = result;
      onTrial?.({ leaker, bias: channel.bias, observations, result });
      row.trials++;
      if (named === leaker) {
        row.trueLeakerNamed++;
        namedFalseMatch?.push(scored[0].falseMatch);
      }
      else if (named !== null) row.innocentsNamed++;
    }

    return byLength.map((row) => ({
      ...row, correctNamingRate: row.trials ? row.trueLeakerNamed / row.trials : null,
    }));
  }
  return { run, sentenceCount, usableSlots, memoLengths, unreadableSlots: unreadable.size, rng: seededRng(seed), slots };
}

const memoNote = 'memo cannot name anyone: innocents = 0 by construction';

function simulate(options: RunOptions, minSyntheticLength = 1) {
  const started = performance.now();
  const { run, sentenceCount, usableSlots, memoLengths, rng } = createSimulation(options);
  const lengths = options.source.kind === 'memo' ? memoLengths : range(minSyntheticLength, sentenceCount);
  const results = run(lengths, options.trials, rng);
  const innocentsNamed = results.reduce((sum, row) => sum + row.innocentsNamed, 0);
  return {
    ...options, sentenceCount, usableSlots,
    ...(options.source.kind === 'memo' && usableSlots < 10 ? { note: memoNote } : {}),
    innocentsNamed,
    trialsNamedAnyone: results.reduce((sum, row) => sum + row.trueLeakerNamed, innocentsNamed),
    results, elapsedSeconds: (performance.now() - started) / 1000,
  };
}

// The decoder sets a family aside when it has at least 5 found slots and 9 in 10 are in one state
// (score.ts, COLLAPSE_MIN_FOUND and COLLAPSE_NUM/COLLAPSE_DEN). Mirrored here to explain failures;
// every run is checked against the decoder's own setAside count.
const COLLAPSE_MIN_FOUND = 5;
const COLLAPSE_SHARE = 0.9;

function familyView(marks: Observation[], indices: number[]) {
  const seen = indices.filter((index) => marks[index] !== null);
  const ones = seen.filter((index) => marks[index] === 1).length;
  const found = seen.length;
  const share = found ? Math.max(ones, found - ones) / found : null;
  const collapsed = found >= COLLAPSE_MIN_FOUND && 10 * Math.max(ones, found - ones) >= 9 * found;
  return { found, ones, share, collapsed };
}

const round = (value: number | null) => value === null ? null : Math.round(value * 10_000) / 10_000;

/**
 * Full-document leaks of the memo, through the biased channel unless --mode random is given. The leaker
 * is among the candidates unless --leaker-absent is given. Runs are tallied by the group that was pushed.
 */
function fullDocument(
  runs: number, candidates: number, flipRate: number, seed: number, mode: Mode, leakerAbsent: boolean,
  groups: BiasGroups, pick: BiasPick, listFailures: boolean,
) {
  const started = performance.now();
  const { run, sentenceCount, usableSlots, unreadableSlots, rng, slots } = createSimulation({
    source: { kind: 'memo' }, mode, candidates, flipRate, seed, leakerAbsent, groups, pick,
  });
  const falseMatches: number[] = [];
  const byFamily = new Map<string, number[]>();
  slots.forEach((slot, index) => byFamily.set(slot.family, [...(byFamily.get(slot.family) ?? []), index]));
  const usable = usableFamilies(slots);
  const contentIndices = CONTENT_HALVES.map((half) => byFamily.get(half) ?? []);

  const byGroup: Record<string, { runs: number; leakerNamed: number; innocentsNamed: number }> = {};
  const failedContent: Record<string, unknown>[] = [];
  const contentRunsByStrength: Record<string, number> = {};
  let collapseCheckMismatches = 0;
  const [row] = run([sentenceCount], runs, rng, falseMatches, ({ leaker, bias, observations, result }) => {
    const pushed = bias?.families ?? [];
    const label = !bias ? 'none' : pushed.length > 1 ? 'content' : pushed[0];
    const tally = (byGroup[label] ??= { runs: 0, leakerNamed: 0, innocentsNamed: 0 });
    const named = result.named === leaker;
    tally.runs++;
    if (named) tally.leakerNamed++;
    else if (result.named !== null) tally.innocentsNamed++;

    if (pushed.some((family) => (CONTENT_HALVES as readonly string[]).includes(family))) {
      contentRunsByStrength[bias!.strength] = (contentRunsByStrength[bias!.strength] ?? 0) + 1;
    }

    const setAside = [...usable.values()].reduce((sum, indices) => {
      const view = familyView(observations, indices);
      return sum + (view.collapsed ? view.found : 0);
    }, 0);
    if (setAside !== result.setAside) collapseCheckMismatches++;

    if (named || !pushed.some((family) => (CONTENT_HALVES as readonly string[]).includes(family))) return;
    const halves = contentIndices.map((indices) => familyView(observations, indices));
    const both = familyView(observations, contentIndices.flat());
    failedContent.push({
      group: label, strength: bias!.strength, towards: bias!.towards, verdict: result.verdict,
      namedInnocent: result.named !== null, keptFound: result.found - result.setAside,
      contentFound: both.found, contentShare: round(both.share),
      halves: halves.map((half) => ({ found: half.found, share: round(half.share), collapsed: half.collapsed })),
      halvesCollapsed: halves.filter((half) => half.collapsed).length,
    });
  });
  falseMatches.sort((a, b) => a - b);

  const mean = (values: number[]) => values.length ? round(values.reduce((sum, v) => sum + v, 0) / values.length) : null;
  const count = (predicate: (failure: Record<string, any>) => boolean) => failedContent.filter(predicate).length;
  const failureSummary = {
    failedContentRuns: failedContent.length,
    contentRunsByStrength,
    byStrength: Object.fromEntries(strengths.map((strength) => [strength, count((f) => f.strength === strength)])),
    byHalvesCollapsed: Object.fromEntries([0, 1, 2].map((n) => [n, count((f) => f.halvesCollapsed === n)])),
    byVerdict: Object.fromEntries(['named', 'shortlist', 'inconclusive'].map((v) => [v, count((f) => f.verdict === v)])),
    meanContentFound: mean(failedContent.map((f) => f.contentFound as number)),
    meanContentShare: mean(failedContent.map((f) => f.contentShare as number)),
    meanKeptFound: mean(failedContent.map((f) => f.keptFound as number)),
    shareBelow90: count((f) => (f.contentShare as number) < 0.9),
    shareFrom80To90: count((f) => (f.contentShare as number) >= 0.8 && (f.contentShare as number) < 0.9),
    anyHalfAbove90ButNotCollapsed: count((f) => (f.halves as { share: number; collapsed: boolean }[]).some((h) => h.share >= 0.9 && !h.collapsed)),
  };
  return {
    runs, mode, groups, pick, leakerAbsent, candidates, flipRate, seed, biasStrengths: strengths, sentenceCount, usableSlots, unreadableSlots,
    leakerNamed: row.trueLeakerNamed, innocentsNamed: row.innocentsNamed,
    notNamed: runs - row.trueLeakerNamed - row.innocentsNamed,
    byGroup, failureSummary, collapseCheckMismatches,
    ...(listFailures ? { failedContent } : {}),
    worstFalseMatch: falseMatches.at(-1) ?? null,
    medianFalseMatch: falseMatches[Math.floor(falseMatches.length / 2)] ?? null,
    namingLine: NAMING_LINE,
    elapsedSeconds: (performance.now() - started) / 1000,
  };
}

function wilson95(rate: number, trials: number): [number, number] {
  const z = 1.96;
  const denominator = 1 + z ** 2 / trials;
  const center = (rate + z ** 2 / (2 * trials)) / denominator;
  const halfWidth = z * Math.sqrt(rate * (1 - rate) / trials + z ** 2 / (4 * trials ** 2)) / denominator;
  return [center - halfWidth, center + halfWidth];
}

function estimateThreshold(options: Omit<RunOptions, 'trials'>) {
  const { run, sentenceCount, usableSlots, rng } = createSimulation(options);
  if (options.source.kind === 'memo' && usableSlots < 10) {
    return { summary: memoNote, innocentsNamed: 0 };
  }
  const coarseLengths = [...range(5, sentenceCount - 1, 5), sentenceCount];
  const coarse = run(coarseLengths, coarseLengths.length * 200, rng);
  const crossing = coarse.find((row) => (row.correctNamingRate ?? 0) >= 0.9);
  const fineLengths = crossing
    ? range(Math.max(1, crossing.sentences - 10), Math.min(sentenceCount, crossing.sentences + 10))
    : [];
  const fine = fineLengths.length ? run(fineLengths, fineLengths.length * 2_000, rng) : [];
  const lastFail = fine.reduce((index, row, current) =>
    (row.correctNamingRate ?? 0) < 0.9 ? current : index, -1);
  const threshold = fine[lastFail + 1];
  const innocentsNamed = [...coarse, ...fine].reduce((sum, row) => sum + row.innocentsNamed, 0);
  if (!threshold || threshold.correctNamingRate === null) {
    return {
      summary: crossing
        ? `No sustained crossing through ${fineLengths.at(-1)} sentences in fine scan`
        : `No coarse crossing through ${sentenceCount} sentences`,
      innocentsNamed,
    };
  }
  const rate = threshold.correctNamingRate;
  const [lower, upper] = wilson95(rate, threshold.trials);
  const percent = (fraction: number) => (fraction * 100).toFixed(2) + '%';
  return {
    summary: `${threshold.sentences} (${percent(rate)}, ${percent(lower)} to ${percent(upper)})`,
    innocentsNamed,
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
    mode: { type: 'string' },
    source: { type: 'string', default: 'memo' },
    trials: { type: 'string' },
    candidates: { type: 'string' },
    flip: { type: 'string' },
    seed: { type: 'string' },
    'marks-per-sentence': { type: 'string' },
    families: { type: 'string' },
    table: { type: 'boolean' },
    'table-source': { type: 'string' },
    official: { type: 'boolean' },
    'fulldoc-runs': { type: 'string' },
    'leaker-absent': { type: 'boolean' },
    'bias-groups': { type: 'string' },
    'bias-pick': { type: 'string' },
    failures: { type: 'boolean' },
  },
});

const mode = values.mode ?? (values['fulldoc-runs'] !== undefined ? 'biased' : 'random');
if (mode !== 'random' && mode !== 'biased') throw new Error('Use --mode random or biased');
if (values.source !== 'memo' && values.source !== 'synthetic') {
  throw new Error('Use --source memo or synthetic');
}
const flipRate = values.flip === undefined ? defaultFlipRate() : numberOption('flip', values.flip, 0);
const seed = numberOption('seed', values.seed, 10, true);
const candidates = numberOption('candidates', values.candidates, 5, true);
const trials = numberOption('trials', values.trials, 100_000, true);
if (flipRate > 1 || seed > 0xffffffff || candidates < 1 || trials < 1) {
  throw new Error('Use a flip rate in [0, 1], a 32-bit unsigned seed, and positive trial and candidate counts');
}

// Full-document runs default to real groups. Everything else keeps the single-family channel
// (the numbers in sentences-needed.md and sim-biased.json) unless --bias-groups says otherwise.
const groups = values['bias-groups'] ?? (values['fulldoc-runs'] !== undefined ? 'real' : 'single');
if (groups !== 'single' && groups !== 'real') throw new Error('Use --bias-groups single or real');
// The pick is by real group when the groups are real, unless --bias-pick families keeps the four-way pick.
const pick = values['bias-pick'] ?? (groups === 'real' ? 'groups' : 'families');
if (pick !== 'groups' && pick !== 'families') throw new Error('Use --bias-pick groups or families');
if (pick === 'groups' && groups !== 'real') throw new Error('--bias-pick groups needs --bias-groups real');

mkdirSync(out, { recursive: true });
if (values['fulldoc-runs'] !== undefined) {
  const runs = numberOption('fulldoc-runs', values['fulldoc-runs'], 20, true);
  if (runs < 1) throw new Error('Use --fulldoc-runs with a positive number');
  const leakerAbsent = values['leaker-absent'] ?? false;
  const result = fullDocument(runs, candidates, flipRate, seed, mode, leakerAbsent, groups, pick, values.failures ?? false);
  const suffix = `${mode === 'biased' ? '' : `-${mode}`}${leakerAbsent ? '-absent' : ''}${mode === 'biased' && groups === 'real' ? `-real${pick === 'groups' ? '-groups' : ''}` : ''}`;
  writeFileSync(new URL(`sim-fulldoc-${runs}${suffix}.json`, out), JSON.stringify(result, null, 2) + '\n');
  console.log(JSON.stringify(result, null, 2));
} else if (values.table || values['table-source'] !== undefined) {
  // --table-source memo gives just the memo row (the synthetic rows take a long time).
  const memoOnly = values['table-source'] === 'memo';
  if (values['table-source'] !== undefined && !memoOnly) throw new Error('Use --table-source memo');
  const sources: Source[] = memoOnly ? [{ kind: 'memo' }] : [
    { kind: 'memo' },
    ...[0.48, 0.7, 0.84, 1.0, 1.1, 1.2, 1.5].map((marksPerSentence): Source => ({
      kind: 'synthetic', marksPerSentence, families: 2,
    })),
    ...[0.84, 1.1].map((marksPerSentence): Source => ({
      kind: 'synthetic', marksPerSentence, families: 3,
    })),
  ];
  const lines = [
    '# Sentences needed to name the true leaker in at least 90% of trials',
    '',
    `${candidates} candidates, flip rate ${flipRate}, seed ${seed}.`,
    'The coarse scan uses 200 trials every five sentences. The fine scan uses 2,000 per length within ten sentences of the first coarse crossing, bounded by document length.',
    'Each threshold cell gives the first length whose rate and all later fine-scan rates reach 90%, followed by the rate and its 95% Wilson interval.',
    'Synthetic slots are deterministic. The first S sentences contain floor(S * m) slots, placed round-robin across k families.',
    '',
    '| Source | Random threshold | Biased threshold | Random innocents | Biased innocents |',
    '|---|---|---|---:|---:|',
  ];
  for (const source of sources) {
    const label = source.kind === 'memo' ? 'Memo' : `m = ${source.marksPerSentence}, k = ${source.families}`;
    const [random, biased] = (['random', 'biased'] as const).map((mode) => {
      const started = performance.now();
      const result = estimateThreshold({ source, mode, candidates, flipRate, seed, leakerAbsent: false, groups, pick });
      console.error(`${label} ${mode} completed in ${((performance.now() - started) / 1000).toFixed(2)} s`);
      return result;
    });
    lines.push(`| ${label} | ${random.summary} | ${biased.summary} | ${random.innocentsNamed} | ${biased.innocentsNamed} |`);
  }
  const markdown = lines.join('\n') + '\n';
  writeFileSync(new URL(memoOnly ? 'sentences-needed-memo.md' : 'sentences-needed.md', out), markdown);
  console.log(markdown);
} else if (values.official) {
  const options = { mode, trials: 100_000, candidates: 5, flipRate, seed, groups, pick } as const;
  const synthetic = { kind: 'synthetic', marksPerSentence: 0.84, families: 2 } as const;
  const result = {
    memo: simulate({ ...options, source: { kind: 'memo' }, leakerAbsent: false }),
    synthetic: simulate({ ...options, source: synthetic, leakerAbsent: false }, 10),
    leakerAbsent: simulate({ ...options, source: synthetic, leakerAbsent: true }, 10),
  };
  writeFileSync(new URL(`sim-${mode}.json`, out), JSON.stringify(result, null, 2) + '\n');
  for (const [name, run] of Object.entries(result)) {
    console.log(`${mode} ${name}: ${run.innocentsNamed} innocents, ${run.trialsNamedAnyone} named, ${run.elapsedSeconds.toFixed(2)} s`);
    if (run.note) console.log(run.note);
  }
} else {
  const source: Source = values.source === 'memo' ? { kind: 'memo' } : {
    kind: 'synthetic',
    marksPerSentence: numberOption('marks-per-sentence', values['marks-per-sentence'], 1),
    families: numberOption('families', values.families, 2, true),
  };
  if (source.kind === 'synthetic' && (source.families < 1 || source.marksPerSentence <= 0)) {
    throw new Error('Synthetic marks per sentence and family count must be positive');
  }
  const leakerAbsent = values['leaker-absent'] ?? false;
  const result = simulate({ source, mode, trials, candidates, flipRate, seed, leakerAbsent, groups, pick },
    leakerAbsent ? 10 : 1);
  const json = JSON.stringify(result, null, 2) + '\n';
  const prefix = `sim-${source.kind}${leakerAbsent ? '-absent' : ''}`;
  writeFileSync(new URL(`${prefix}-${mode}.json`, out), json);
  console.log(json);
}
