/**
 * Slot count for the demo document, made only from the decoder's own functions, so it shows what
 * the app's capacity meter shows. The whole file is the document, as the app stores it: the slots
 * are findSlots(memo), the families of 4 or more are usableFamilies, a slot counts as readable when
 * align reads it back from the clean original (the check readableFamilies makes), and the headline
 * marks and sentences come from capacity(). Nothing here has its own slot or readability logic.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { align } from '../../decoder/src/align.js';
import { usableFamilies } from '../../decoder/src/codeword.js';
import { capacity, findSlots } from '../../decoder/src/index.js';
import { RULES } from '../../decoder/src/rules.js';
import { CONTENT_FAMILY, CONTENT_HALVES } from '../../decoder/src/slots.js';
import type { Slot } from '../../decoder/src/types.js';

/** Copies the meter is asked about. usableMarks does not depend on it; it only sets the meter line. */
export const METER_CANDIDATES = 10;

export interface SlotReading {
  slot: Slot;
  matched: string;
  /** align reads this slot back from a clean copy of the original. */
  readable: boolean;
}

export interface FamilyCount {
  family: string;
  slots: number;
  readable: number;
  /** The family has 4 or more slots, so codeword marks it and trace scores it (usableFamilies). */
  usable: boolean;
}

export interface SlotCount {
  /** Sentences, as capacity counts them. */
  sentences: number;
  readings: SlotReading[];
  families: FamilyCount[];
  /** Every slot findSlots proposes: what the app stores for the block. */
  proposedSlots: number;
  /** Slots in usable families: the slots a copy is marked in. */
  usableSlots: number;
  /** capacity().usableMarks: readable slots in usable families. The meter's number. */
  usableMarks: number;
  marksPerSentence: number;
  /** capacity().text.meter, word for word. */
  meter: string;
}

export function measureMemo(memo: string): SlotCount {
  const slots = findSlots(memo);
  const seen = align(memo, slots, memo);
  const readings = slots.map((slot, i) => ({
    slot,
    matched: memo.slice(slot.start, slot.end),
    readable: seen[i] !== null,
  }));
  const usable = usableFamilies(slots);
  // Content slots are split in two families by findSlots, so list the halves in place of `content`.
  const order = [...new Set(RULES.map((r) => r.family))].flatMap((family) =>
    family === CONTENT_FAMILY ? [...CONTENT_HALVES] : [family]);
  const families = order.map((family) => {
    const mine = readings.filter((r) => r.slot.family === family);
    return { family, slots: mine.length, readable: mine.filter((r) => r.readable).length, usable: usable.has(family) };
  });
  const meter = capacity(memo, slots, METER_CANDIDATES);
  return {
    sentences: meter.sentences,
    readings,
    families,
    proposedSlots: slots.length,
    usableSlots: [...usable.values()].reduce((n, idx) => n + idx.length, 0),
    usableMarks: meter.usableMarks,
    marksPerSentence: meter.marksPerSentence,
    meter: meter.text.meter,
  };
}

export function report(m: SlotCount): string {
  const lines = [
    `Sentences: ${m.sentences}`,
    'Slots per family (slots / readable):',
    ...m.families.map(
      (f) => `  ${f.family}: ${f.slots} / ${f.readable}` + (f.usable ? '' : ' (family too small, ignored)'),
    ),
    `Slots proposed: ${m.proposedSlots}`,
    `Slots in usable families (4 or more): ${m.usableSlots}`,
    `Usable marks (capacity meter): ${m.usableMarks}`,
    `Usable marks per sentence: ${m.marksPerSentence.toFixed(3)}`,
    `Meter (${METER_CANDIDATES} copies): ${m.meter}`,
    '',
    'Slots:',
    ...m.readings.map(
      (r) => `  [${r.slot.family}] ${JSON.stringify(r.matched)} at ${r.slot.start}: ` +
        (r.readable ? 'readable' : 'NOT readable'),
    ),
  ];
  return lines.join('\n') + '\n';
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const memo = readFileSync(new URL('../fixtures/demo-memo.txt', import.meta.url), 'utf8');
  const text = report(measureMemo(memo));
  process.stdout.write(text);
  const out = new URL('../out/', import.meta.url);
  mkdirSync(out, { recursive: true });
  writeFileSync(new URL('slot-count.txt', out), text, 'utf8');
}
