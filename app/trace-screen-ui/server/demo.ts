/**
 * The local stand-in for the Forge resolver. It runs in Node only (the decoder needs node:crypto)
 * and is loaded by the Vite dev-server middleware in vite.config.ts.
 *
 * Everything here is demo data: a fixed key, the demo memo and twelve synthetic viewers. The
 * decoder itself is the real one, imported from ../../vendor/decoder/src (the copy the app uses).
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  candidateIdForLabel,
  codeword,
  findSlots,
  render,
  trace,
  type Candidate,
  type Slot,
} from '../../vendor/decoder/src/index.js';
import { normalize } from '../../vendor/decoder/src/normalize.js';
import type { DemoScenario, TraceResponse, ViewLogRow } from '../src/types.js';

const MEMO_PATH = fileURLToPath(new URL('../../src/__fixtures__/demo-memo.txt', import.meta.url));

/** A fixed demo key. Never a real secret: it only marks the synthetic demo copies. */
const DEMO_KEY = createHash('sha256').update('leak-tracer demo key, not a secret').digest();
const BLOCK_VERSION = 'demo-memo-v1';

/** Synthetic demo viewers. Labels only: no real people. */
export const DEMO_VIEWERS = [
  'Board member 1',
  'Board member 2',
  'Board member 3',
  'Board member 4',
  'Board member 5',
  'Outside counsel',
  'Deal counterparty A',
  'Deal counterparty B',
  'Auditor',
  'Financial adviser',
  "Lender's counsel",
  'Company secretary',
] as const;

interface DemoWorld {
  memo: string;
  slots: Slot[];
  candidates: Candidate[];
  copies: Map<string, string>;
}

let world: DemoWorld | null = null;

export function demoWorld(): DemoWorld {
  if (world) return world;
  const memo = readFileSync(MEMO_PATH, 'utf8');
  const slots = findSlots(memo);
  const candidates: Candidate[] = DEMO_VIEWERS.map((name) => ({ id: candidateIdForLabel(name), name }));
  const copies = new Map<string, string>();
  for (const c of candidates) {
    copies.set(c.name, render(memo, slots, codeword(DEMO_KEY, c.id, BLOCK_VERSION, slots)));
  }
  world = { memo, slots, candidates, copies };
  return world;
}

/** One viewer's marked copy of the memo, as the real render() writes it. */
export function copyOf(name: string): string {
  const copy = demoWorld().copies.get(name);
  if (copy === undefined) throw new RangeError(`no demo viewer called ${name}`);
  return copy;
}

/** The resolver's one job: trace a paste against every demo copy. */
export function traceDemo(pasted: string): TraceResponse {
  const { memo, slots, candidates } = demoWorld();
  const result = trace(memo, slots, pasted, DEMO_KEY, BLOCK_VERSION, candidates);
  return {
    result,
    copies: candidates.map((c) => c.name),
    pastedCharacters: normalize(pasted).length,
  };
}

/** The paragraphs of a text, split on blank lines. */
function paragraphs(text: string): string[] {
  return text.split(/\n\s*\n/);
}

/**
 * The demo scenario inputs. Each is a real paste built from the real rendered copies; the verdict
 * each one gets is whatever the real decoder says (checked in test/scenarios.test.ts).
 */
export function demoScenarios(): DemoScenario[] {
  const { memo } = demoWorld();
  const named = copyOf('Board member 3');

  // Shortlist: two copies spliced. The first half of the memo from Board member 2's copy, the rest
  // from Outside counsel's. Neither copy fits every mark, so no single copy can be named.
  const a = paragraphs(copyOf('Board member 2'));
  const b = paragraphs(copyOf('Outside counsel'));
  const cut = Math.ceil(a.length / 2);
  const shortlist = [...a.slice(0, cut), ...b.slice(cut)].join('\n\n');

  // Inconclusive: a short excerpt of one copy (its second body paragraph).
  const inconclusive = paragraphs(copyOf('Deal counterparty A'))[4]!;

  // No marks at all: the memo's heading lines carry no slot, so every viewer is unjudged.
  const noMarks = paragraphs(memo).slice(0, 1).join('\n\n');

  // Matches the original so far: a short excerpt of the author's own text.
  const originalSoFar = paragraphs(memo)[4]!;

  return [
    { id: 'named', label: "Board member 3's full copy", text: named },
    { id: 'shortlist', label: 'Two copies spliced together', text: shortlist },
    { id: 'inconclusive', label: 'One short paragraph of a copy', text: inconclusive },
    { id: 'original', label: "The author's original text", text: memo },
    { id: 'unjudged', label: 'Heading lines only (no marks)', text: noMarks },
    { id: 'original-so-far', label: 'One paragraph of the original', text: originalSoFar },
  ];
}

/** Demo view-log rows: account ID, version and time only. Synthetic IDs, no names or emails. */
export function demoViewLog(): ViewLogRow[] {
  const ids = [
    '712020:4f0c9a1e-83b2-4d17-9e65-2b7c3d1a0f58',
    '712020:b81d6e27-5a90-4c3f-8e12-7d4a9f6c2e03',
    '712020:2c9e4b7a-1f63-48d0-a5b9-e0f3c8d71a46',
    '712020:9a3f1c58-6e2d-4b7a-90c4-5d8e2f1b7c39',
    '712020:e6b42d91-0c7f-4a83-b5e1-3f9a6d2c8b70',
    '712020:57d8a0c3-b4e9-4f12-8a6d-c1e7f3b9205a',
  ];
  const times = ['14 Dec 2026, 16:41', '14 Dec 2026, 11:08', '13 Dec 2026, 19:52', '13 Dec 2026, 17:15', '13 Dec 2026, 10:37', '13 Dec 2026, 09:04'];
  return ids.map((accountId, i) => ({ accountId, version: BLOCK_VERSION, time: times[i]! }));
}
