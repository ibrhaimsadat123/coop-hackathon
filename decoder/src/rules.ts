import type { SwapRule } from './types.js';

const THAT_VERBS = [
  'said', 'believe', 'expect', 'confirm', 'note',
  'agree', 'ensure', 'indicate', 'think', 'know',
];

const INTRO_WORDS = ['However', 'Therefore', 'Additionally', 'Meanwhile', 'Finally', 'Currently'];

// 'whether or not' / 'whether' is left out: the long form contains the locked word "not".
export const RULES: SwapRule[] = [
  { id: 'in-order-to', family: 'in-order-to', forms: ['in order to', 'to'], shortDetectable: false },
  { id: 'prior-to', family: 'prior-to', forms: ['prior to', 'before'], shortDetectable: false },
  ...THAT_VERBS.map((v): SwapRule => ({
    id: `that-${v}`,
    family: 'that',
    forms: [`${v} that`, v],
    shortDetectable: false,
  })),
  { id: 'serial-comma', family: 'serial-comma', forms: [', and', ' and'], shortDetectable: false },
  ...INTRO_WORDS.map((w): SwapRule => ({
    id: `intro-${w.toLowerCase()}`,
    family: 'intro-comma',
    forms: [`${w},`, w],
    shortDetectable: true,
  })),
];
