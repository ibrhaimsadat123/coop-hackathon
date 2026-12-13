import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { RULES } from '../../decoder/src/rules.js';

// One plain sentence per content rule, so the channel test sees each pair in a natural place.
const CONTENT_SENTENCES: Record<string, (form: string) => string> = {
  'requests-seeks': (form) => `Management ${form} approval to submit the offer.`,
  'reviewed-examined': (form) => `The team ${form} the records last week.`,
  'reviews-examines': (form) => `Counsel ${form} the records each week.`,
  'reviewing-examining': (form) => `The team is ${form} the records this week.`,
  'plans-intends': (form) => `The deal team ${form} review the escrow terms.`,
  'assess-evaluate': (form) => `The team reviewed the records to ${form} the forecast.`,
  'assesses-evaluates': (form) => `The engineer ${form} the condition of the presses.`,
  'assessed-evaluated': (form) => `The engineer ${form} the condition of the presses.`,
  'assessing-evaluating': (form) => `The engineer is ${form} the condition of the presses.`,
  'main-primary': (form) => `The ${form} risk is the loss of a customer.`,
  'additional-further': (form) => `The plan includes ${form} diligence on receivables.`,
  'significant-substantial': (form) => `A ${form} share of the output depends on a few contracts.`,
};

function exampleSentence(id: string, form: string): string {
  const content = CONTENT_SENTENCES[id];
  if (content) return content(form);
  if (id === 'in-order-to') return `The team reviewed the records ${form} verify the forecast.`;
  if (id === 'prior-to') return `The team reviewed the records ${form} submitting the offer.`;
  if (id.startsWith('that-')) return `We ${form} the records are complete.`;
  if (id === 'serial-comma') return `The files cover payroll, inventory${form} insurance.`;
  if (id.startsWith('intro-')) return `${form} the review remains open.`;
  throw new Error(`No example sentence for rule ${id}`);
}

export function pairSheetEntries() {
  return RULES.flatMap(({ id, forms }, index) =>
    forms.map((form, variant) => ({
      id,
      number: index * 2 + variant + 1,
      sentence: exampleSentence(id, form),
    })),
  );
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const out = new URL('../out/', import.meta.url);
  mkdirSync(out, { recursive: true });
  const lines = pairSheetEntries().map(({ number, sentence }) => `${number}. ${sentence}`);
  writeFileSync(new URL('pair-sheet.txt', out), lines.join('\n') + '\n', 'utf8');
}
