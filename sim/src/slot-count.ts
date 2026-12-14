import { readFileSync } from 'node:fs';
import { RULES } from '../../decoder/src/rules.js';
import { findSlots } from '../../decoder/src/slots.js';

const memo = readFileSync(new URL('../fixtures/demo-memo.txt', import.meta.url), 'utf8');
// The first block is the memo header. Count sentences in the body.
const body = memo.split(/\r?\n\r?\n/).slice(1).join('\n\n').trim();
const sentences = body.split(/[.!?]+\s+/).filter(Boolean).length;
const counts = new Map(RULES.map(({ family }) => [family, 0]));
for (const { family } of findSlots(body)) {
  counts.set(family, (counts.get(family) ?? 0) + 1);
}

let usable = 0;
console.log(`Sentences: ${sentences}`);
console.log('Slots per family:');
for (const [family, count] of counts) {
  console.log(`  ${family}: ${count}`);
  if (count >= 4) usable += count;
}
console.log(`Usable slots (families with 4 or more): ${usable}`);
console.log(`Usable marks per sentence: ${(usable / sentences).toFixed(3)}`);
