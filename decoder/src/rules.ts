import type { SwapRule } from './types.js';

/**
 * What findSlots tells a guard about the place where a rule matched. A guard says whether BOTH
 * forms of the pair read correctly there. Refuse when unsure: a missing slot is cheap, wrong
 * English is not.
 */
export interface SwapContext {
  /** Which form matched: 0 = forms[0], 1 = forms[1]. */
  form: 0 | 1;
  /** The word right before the match (lower case), or null at a sentence start, after punctuation or a hyphen. */
  before: string | null;
  /** Up to three words right after the match (lower case), cut at the first punctuation. */
  after: string[];
  /** The match is the last thing in the text. */
  atEnd: boolean;
}
export type SwapGuard = (c: SwapContext) => boolean;

const words = (s: string): ReadonlySet<string> => new Set(s.split(/\s+/).filter(Boolean));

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

// ---- Context guards for the content pairs --------------------------------------------------------
// A content word is only swapped where the neighbouring words show the frame in which both forms
// are right. Known traps, one line each (all covered by tests):
//   requests/seeks    noun "requests" (customer requests), "seeks to" / "requests that" (not interchangeable)
//   additional/further  "further reduces" (adverb), "Further to", "further notice", "an additional"/"a further"
//   significant/substantial  "statistically significant", "significant other/figures"
//   main/primary      "primary school/care/key/election/source", "main street/course/office"
//   plans to/intends to  noun "plans to" (announced plans to, our plans to)
//   reviewed/examined etc.  "peer reviewed", noun "reviews", "examined the patient/witness",
//                     "assess a tax", "evaluate an expression", "a reviewed"/"an examined"
const NOUN_SIGNAL_BEFORE = words(
  'the a an this that these those our their its his her my your of for with by from in on about at per ' +
    'no any all some many several various each every other another more most less least new ' +
    'annual regular periodic peer customer customers performance user users product quarterly monthly weekly ' +
    'daily internal external independent formal written critical',
);
const SUBJECT_BEFORE = words(
  'he she it we they who management team company board firm group seller buyer lender committee council ' +
    'department school government bank agency authority ministry university college society ' +
    'also now currently still already then',
);
const REQUEST_OBJECTS = words(
  'approval authority authorisation authorization permission consent funding guidance advice input ' +
    'clarification help support assistance feedback information',
);
const REVIEW_OBJECTS = words(
  'records record history files file documents document agreements agreement contracts contract leases lease ' +
    'terms findings results data accounts statements statement reports report proposals proposal plan plans ' +
    'policy policies budget budgets options option issues issue evidence financials ledger covenants ' +
    'arrangements quality condition cost risk risks performance progress impact feasibility viability ' +
    'structure overlap concentration backlog inventory inventories forecast forecasts scenarios strategy ' +
    'strategies controls systems claims situation position opportunities opportunity merits implications ' +
    'effectiveness suitability adequacy compliance exposure needs',
);
const REVIEW_PEOPLE = words(
  'patient patients witness witnesses candidate candidates student students pupil pupils applicant applicants ' +
    'person people child children employee employees staff worker workers body heart eyes throat skin ' +
    'film book movie restaurant hotel',
);
const FURTHER_NOUNS = words(
  'diligence information details detail evidence documentation clarification guidance remediation analysis ' +
    'discussion discussions investigation investigations questions delays funding capital action actions ' +
    'expenses resources equipment materials material data findings comments training testing research',
);
const SIGNIFICANT_NOUNS = words(
  'share portion proportion part increase increases decrease decreases reduction reductions growth amount ' +
    'amounts number majority minority investment investments savings improvement improvements gain gains ' +
    'impact progress difference differences change changes effort efforts risk risks delay delays decline ' +
    'drop rise profit profits loss losses concern concerns contribution role',
);
const MAIN_NOUNS = words(
  'risk risks reason reasons concern concerns finding findings appeal benefit benefits driver drivers ' +
    'challenge challenges objective objectives goal goals issue issues factor factors cause causes ' +
    'advantage advantages difference differences purpose point points aim aims theme themes strength ' +
    'strengths weakness weaknesses obstacle obstacles barrier barriers priority priorities',
);
const MAIN_MODIFIERS = words(
  'operational financial commercial strategic legal regulatory environmental technical economic practical ' +
    'immediate underlying ongoing key',
);
const THAT_IS_DEMONSTRATIVE = words('is was are were has had does did do have');

const stripPossessive = (w: string): string => w.replace(/['’]s$/, '');

/** A review/assess verb with a document or abstract object, never a person, a body or a thing reviewed as a product. */
function objectFollows(after: string[]): boolean {
  const head = after.slice(0, 3).map(stripPossessive);
  return !head.some((w) => REVIEW_PEOPLE.has(w)) && head.some((w) => REVIEW_OBJECTS.has(w));
}

/** The word before is a likely verb subject or a plain verb context, not a noun signal. */
function verbBefore(before: string | null): boolean {
  return before !== null && !NOUN_SIGNAL_BEFORE.has(before) && !/['’]s$/.test(before);
}

const reviewGuard: SwapGuard = (c) => verbBefore(c.before) && objectFollows(c.after);

/** One of the first two words after is in the list, the first may be a listed modifier. */
function nounAfter(after: string[], nouns: ReadonlySet<string>, modifiers?: ReadonlySet<string>): boolean {
  const [w1, w2] = after;
  if (w1 === undefined) return false;
  if (nouns.has(w1)) return true;
  return modifiers !== undefined && modifiers.has(w1) && w2 !== undefined && nouns.has(w2);
}

export const GUARDS: Record<string, SwapGuard> = {
  // Only where "requests"/"seeks" both take a plain object ("requests approval", "seeks approval to ...").
  // Not "seeks to" (= tries to), not "requests that/for", not the noun ("customer requests are logged").
  'requests-seeks': (c) => verbBefore(c.before) && c.after[0] !== undefined && REQUEST_OBJECTS.has(c.after[0]),
  'reviewed-examined': (c) => reviewGuard(c) && c.before !== 'well' && c.before !== 'poorly' && c.before !== 'highly',
  'reviews-examines': reviewGuard,
  'reviewing-examining': reviewGuard,
  'assess-evaluate': reviewGuard,
  'assesses-evaluates': reviewGuard,
  'assessed-evaluated': reviewGuard,
  'assessing-evaluating': reviewGuard,
  // "plans to" is only a verb after a subject. "intends to" is always a verb, so it needs no check.
  'plans-intends': (c) => c.form === 1 || (c.before !== null && SUBJECT_BEFORE.has(c.before)),
  'main-primary': (c) => nounAfter(c.after, MAIN_NOUNS, MAIN_MODIFIERS),
  // "a further" would become "a additional" and "an additional" "an further".
  'additional-further': (c) => c.before !== 'a' && c.before !== 'an' && nounAfter(c.after, FURTHER_NOUNS),
  // Not "statistically significant", not "significant other/figures", not "most significant".
  'significant-substantial': (c) =>
    !(c.before !== null && (/ly$/.test(c.before) || c.before === 'most' || c.before === 'least')) &&
    nounAfter(c.after, SIGNIFICANT_NOUNS),
  // Dropping "that" is only right before a clause: not "believe that." and not "know that is true".
  ...Object.fromEntries(
    THAT_VERBS.map((v): [string, SwapGuard] => [
      `that-${v}`,
      (c) => (c.after.length > 0 ? !THAT_IS_DEMONSTRATIVE.has(c.after[0]!) : c.atEnd),
    ]),
  ),
};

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
