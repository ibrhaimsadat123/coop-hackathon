import type { Codeword } from './codeword.js';
import type { Slot } from './types.js';

/**
 * Replace each slot span with the form the codeword picks. Nothing else changes.
 * An unflipped slot keeps the author's exact text, so the original codeword
 * reproduces the input for any casing.
 */
export function render(text: string, slots: Slot[], cw: Codeword): string {
  let out = text;
  for (let i = slots.length - 1; i >= 0; i--) {
    const s = slots[i]!;
    const v = cw[i] === 1 ? 1 : 0;
    const orig = text.slice(s.start, s.end);
    let form: string;
    if (v === s.original) {
      form = orig;
    } else {
      form = s.forms[v];
      const allCaps = /\p{L}/u.test(orig) && orig === orig.toUpperCase() && orig !== orig.toLowerCase();
      if (allCaps) form = form.toUpperCase();
      else if (s.capitalised) form = form.charAt(0).toUpperCase() + form.slice(1);
    }
    out = out.slice(0, s.start) + form + out.slice(s.end);
  }
  return out;
}
