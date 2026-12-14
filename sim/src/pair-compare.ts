import { readFileSync } from 'node:fs';
import { pairSheetEntries } from './pair-sheet.js';

function clean(text: string): string {
  return text
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

const [channel, filename] = process.argv.slice(2);
if (!channel || !filename) {
  console.error('Usage: tsx src/pair-compare.ts <channel> <returned.txt>');
  process.exit(2);
}

// Read numbered entries after cleanup so wrapped lines remain part of their sentence.
const parts = clean(readFileSync(filename, 'utf8')).split(/(?:^| )(\d+)\. /);
const returned = new Map<string, string>();
const duplicates = new Set<string>();
for (let i = 1; i < parts.length; i += 2) {
  const number = parts[i];
  if (returned.has(number)) duplicates.add(number);
  returned.set(number, parts[i + 1].trim());
}

const results = new Map<string, number[]>();
for (const { id, number, sentence } of pairSheetEntries()) {
  const changed = results.get(id) ?? [];
  const key = String(number);
  if (duplicates.has(key) || returned.get(key) !== clean(sentence)) changed.push(number);
  results.set(id, changed);
}

console.log(`Channel: ${channel}`);
for (const [id, changed] of results) {
  console.log(changed.length ? `${id}: FAIL (entries ${changed.join(', ')})` : `${id}: PASS`);
  if (changed.length) process.exitCode = 1;
}
