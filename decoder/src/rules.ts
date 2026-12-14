import type { SwapRule } from './types.js';

// Three rule families: `word` (in order to, prior to, optional that), `content` (synonyms) and
// `comma` (serial and introductory commas). findSlots splits the content slots in two by alternating
// them in document order, so slots carry four families: word, content-a, content-b and comma
// (decided 13 Dec 2026). Each rule keeps its own unique id, because the id is what identifies the pair.
// The codeword and score code group by the slot's family.

const THAT_VERBS = [
  'said', 'believe', 'expect', 'confirm', 'note',
  'agree', 'ensure', 'indicate', 'think', 'know',
];

const INTRO_WORDS = ['However', 'Therefore', 'Additionally', 'Meanwhile', 'Finally', 'Currently'];

// Meaning-preserving synonyms a board paper uses naturally. Both forms are detectable.
// Left out on purpose:
// - pairs an editor pushes toward one form (utilize/use, purchase/buy, obtained/got,
//   retain/keep, ahead of/before) and British/American spelling pairs;
// - bare plan/intend: "plan to" is often a noun phrase, so only "plans to"/"intends to" is paired.
const CONTENT_PAIRS: Array<[id: string, a: string, b: string]> = [
  ['requests-seeks', 'requests', 'seeks'],
  ['reviewed-examined', 'reviewed', 'examined'],
  ['reviews-examines', 'reviews', 'examines'],
  ['reviewing-examining', 'reviewing', 'examining'],
  ['plans-intends', 'plans to', 'intends to'],
  ['assess-evaluate', 'assess', 'evaluate'],
  ['assesses-evaluates', 'assesses', 'evaluates'],
  ['assessed-evaluated', 'assessed', 'evaluated'],
  ['assessing-evaluating', 'assessing', 'evaluating'],
  ['main-primary', 'main', 'primary'],
  ['additional-further', 'additional', 'further'],
  ['significant-substantial', 'significant', 'substantial'],
];

// 'whether or not' / 'whether' is left out: the long form contains the locked word "not".
export const RULES: SwapRule[] = [
  { id: 'in-order-to', family: 'word', forms: ['in order to', 'to'], shortDetectable: false },
  { id: 'prior-to', family: 'word', forms: ['prior to', 'before'], shortDetectable: false },
  ...THAT_VERBS.map((v): SwapRule => ({
    id: `that-${v}`,
    family: 'word',
    forms: [`${v} that`, v],
    shortDetectable: false,
  })),
  ...CONTENT_PAIRS.map(([id, a, b]): SwapRule => ({
    id,
    family: 'content',
    forms: [a, b],
    shortDetectable: true,
  })),
  { id: 'serial-comma', family: 'comma', forms: [', and', ' and'], shortDetectable: false },
  ...INTRO_WORDS.map((w): SwapRule => ({
    id: `intro-${w.toLowerCase()}`,
    family: 'comma',
    forms: [`${w},`, w],
    shortDetectable: true,
  })),
];
