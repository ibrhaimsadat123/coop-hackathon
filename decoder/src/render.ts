import type { Codeword } from './codeword.js';
import type { Slot } from './types.js';

/** Replace each slot span with the form the codeword picks. Nothing else changes. */
export function render(text: string, slots: Slot[], cw: Codeword): string {
  let out = text;
  for (let i = slots.length - 1; i >= 0; i--) {
    const s = slots[i]!;
    let form = s.forms[cw[i] === 1 ? 1 : 0];
    if (s.capitalised) form = form.charAt(0).toUpperCase() + form.slice(1);
    out = out.slice(0, s.start) + form + out.slice(s.end);
  }
  return out;
}
