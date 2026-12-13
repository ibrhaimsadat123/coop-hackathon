import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { RULES } from '../../decoder/src/rules.js';

export function pairSheetEntries() {
  return RULES.flatMap(({ id, family, forms }, index) =>
    forms.map((form, variant) => {
      let sentence: string;
      switch (family) {
        case 'in-order-to':
          sentence = `The team reviewed the records ${form} verify the forecast.`;
          break;
        case 'prior-to':
          sentence = `The team reviewed the records ${form} submitting the offer.`;
          break;
        case 'that':
          sentence = `We ${form} the records are complete.`;
          break;
        case 'serial-comma':
          sentence = `The files cover payroll, inventory${form} insurance.`;
          break;
        case 'intro-comma':
          sentence = `${form} the review remains open.`;
          break;
        default:
          throw new Error(`No example sentence for rule ${id}`);
      }
      return { id, number: index * 2 + variant + 1, sentence };
    }),
  );
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const out = new URL('../out/', import.meta.url);
  mkdirSync(out, { recursive: true });
  const lines = pairSheetEntries().map(({ number, sentence }) => `${number}. ${sentence}`);
  writeFileSync(new URL('pair-sheet.txt', out), lines.join('\n') + '\n', 'utf8');
}
