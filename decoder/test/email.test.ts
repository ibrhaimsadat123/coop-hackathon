import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { findSlots } from '../src/slots.js';

describe('a plain 123-word business email (#68)', () => {
  const email = readFileSync(new URL('./fixtures/business-email.txt', import.meta.url), 'utf8');

  it('is 123 words', () => {
    expect(email.trim().split(/\s+/)).toHaveLength(123);
  });

  it('pins the slot count after the sentence-end fix', () => {
    expect(findSlots(email).map((s) => email.slice(s.start, s.end))).toEqual(['think that', 'Finally,', 'In order to', 'note that']);
  });
});
