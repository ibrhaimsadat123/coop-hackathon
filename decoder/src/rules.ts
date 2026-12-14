import type { SwapRule } from './types.js';

/**
 * What findSlots tells a guard about the place where a rule matched. A guard says whether BOTH
 * forms of the pair read correctly there. Refuse when unsure: a missing slot is cheap, wrong
 * English is not.
 */
export interface SwapContext {
  /** Which form matched: 0 = forms[0], 1 = forms[1]. */
  form: 0 | 1;
  /** The word right before the match (lower case; the same as beforeWords[0]), or null at a sentence start, after punctuation or a hyphen. */
  before: string | null;
  /** Up to four words right before the match, nearest first (lower case), cut at the first punctuation. */
  beforeWords: string[];
  /** The words before stopped at a comma (not at the start, a full stop or a paragraph break). */
  commaBefore: boolean;
  /** Up to six words right after the match (lower case), cut at the first punctuation. */
  after: string[];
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
// are right. Every guard is a whitelist (of the word before or the words after), never a blacklist
// of an open class: when unsure, no slot. Known traps (all covered by tests):
//   requests/seeks    noun "requests" (customer/change requests), "seeks to", "requests that/for"
//   additional/further  verb or gerund "further" (further delays/funding), "Further to", "further
//                     notice", "an additional"/"a further"
//   significant/substantial  "statistically significant", "no significant difference", "significant other"
//   main/primary      "primary school/care/key/election/source", "main street/course/office"
//   plans to/intends to  noun "plans to" (announced plans to, our plans to)
//   reviewed/examined etc.  noun "reviews" (positive/legal reviews), "peer reviewed", passive with a
//                     person ("the witness was examined"), "examined the patient", "assess a tax",
//                     "evaluate an expression", "a reviewed"/"an examined", "the review examined"
//   <verb> that       "I think that price", "I know that works", "that's", "believe that."
const union = (...sets: ReadonlyArray<ReadonlySet<string>>): ReadonlySet<string> =>
  new Set(sets.flatMap((s) => [...s]));

// Words before a match that mark a noun (or a noun phrase), so the matched word is not a verb.
const DETERMINERS = words(
  'the a an this that these those our their its his her my your no any all some many several various each every other another',
);
const PREPOSITIONS = words('of for with by from in on about at per');
const NOUN_MODIFIERS = words(
  'more most less least new annual regular periodic peer customer customers performance user users product ' +
    'quarterly monthly weekly daily internal external independent formal written critical',
);
const NOUN_SIGNAL_BEFORE = union(DETERMINERS, PREPOSITIONS, NOUN_MODIFIERS);

// Subjects that make a following "reviews"/"requests"/"plans" a verb. A whitelist: an adjective or a
// noun modifier before the word ("positive reviews", "change requests") is never listed.
const SUBJECTS = words(
  'he she it we they who management team company board firm group seller buyer lender committee council ' +
    'department school government bank agency ministry university college society counsel treasury finance ' +
    'principal teacher manager director auditor analyst regulator inspector panel court tribunal landlord ' +
    'tenant insurer vendor supplier officer supervisor executive chair charity organisation organization ' +
    'reviewer examiner study report memo',
);
const ADVERBS_BEFORE_VERB = words('also now currently still already then');
const SUBJECT_BEFORE = union(SUBJECTS, ADVERBS_BEFORE_VERB);
const PASSIVE_BEFORE = words('was were been being is are be am get gets got gotten');

/**
 * "was (thoroughly, and carefully) examined": an auxiliary anywhere in the four words before, whatever
 * sits between. Also the reduced passive after a comma ("The student, thoroughly examined on ...").
 */
function passiveBefore(c: SwapContext): boolean {
  return (
    c.beforeWords.some((w) => PASSIVE_BEFORE.has(w)) ||
    (c.commaBefore && c.before !== null && /ly$/.test(c.before))
  );
}

// Nouns shared between the lists below, so a fix reaches every pair.
const RISK_NOUNS = words('risk risks concern concerns issue issues');
const INFO_NOUNS = words('information guidance clarification');

const REQUEST_OBJECTS = union(
  INFO_NOUNS,
  words(
    'approval authority authorisation authorization permission consent funding advice input help support ' +
      'assistance feedback payment access reimbursement compensation',
  ),
);
const REVIEW_OBJECTS = union(
  RISK_NOUNS,
  words(
    'findings records record history files file documents document agreements agreement contracts contract leases lease ' +
      'terms results data accounts statements statement reports report proposals proposal plan plans ' +
      'policy policies budget budgets options option evidence financials ledger covenants ' +
      'arrangements quality condition cost performance progress impact feasibility viability ' +
      'structure overlap concentration backlog inventory inventories forecast forecasts scenarios strategy ' +
      'strategies controls systems claims situation position opportunities opportunity merits implications ' +
      'effectiveness suitability adequacy compliance exposure needs',
  ),
);
const REVIEW_PEOPLE = words(
  'patient patients witness witnesses candidate candidates student students pupil pupils applicant applicants ' +
    'person people child children employee employees staff worker workers body heart eyes throat skin ' +
    'film book movie restaurant hotel animal animals horse horses dog dogs cat cats',
);
// Only words that are never a verb: "further delays/details/questions/funding/training" can be
// "further" as a verb or adverb ("the strike further delays shipments").
const FURTHER_NOUNS = union(
  INFO_NOUNS,
  words('diligence evidence documentation remediation analysis equipment findings capital correspondence'),
);
const SIGNIFICANT_NOUNS = union(
  RISK_NOUNS,
  words(
    'share portion proportion part increase increases decrease decreases reduction reductions growth amount ' +
      'amounts number majority minority investment investments savings improvement improvements gain gains ' +
      'impact progress effort efforts delay delays decline drop rise profit profits loss losses ' +
      'contribution role',
  ),
);
const MAIN_NOUNS = union(
  RISK_NOUNS,
  words(
    'findings reason reasons appeal benefit benefits driver drivers challenge challenges objective objectives goal goals ' +
      'factor factors cause causes advantage advantages difference differences purpose point points aim aims ' +
      'theme themes strength strengths weakness weaknesses obstacle obstacles barrier barriers priority priorities',
  ),
);
const MAIN_MODIFIERS = words(
  'operational financial commercial strategic legal regulatory environmental technical economic practical ' +
    'immediate underlying ongoing',
);
// What can follow "<verb> that" when "that" only links a clause. A noun here could also be "that
// <noun>" (I know that man), so only determiners, pronouns and a few abstract nouns are listed.
const CLAUSE_STARTERS = words(
  'the a an this these those it he she we they you i there our their his her its my your no all some many ' +
    'most each any both every such more nobody everyone everybody someone anyone',
);
const NOUN_AGREEMENT_VERBS = words('is are was were has have had');
const IRREGULAR_PAST = words('drew led took made went saw came gave rose fell met began ran won lost sent set put');
/** A finite verb later in the clause ("School plans to cut jobs sparked protests"): is/are/..., -ed, or a common irregular past. */
const finiteVerb = (w: string): boolean =>
  NOUN_AGREEMENT_VERBS.has(w) || IRREGULAR_PAST.has(w) || (w.length >= 5 && w.endsWith('ed'));
const EVIDENCE_NOUN_FOLLOW = words('of for to in on from about and or is was are were before after by with at as when if because until');
const CLAUSE_SUBJECT_NOUNS = words('retention inflation demand uncertainty volatility liquidity profitability');
// ... and only when a verb or "of/for" follows the noun, not another noun ("that demand curve").
const CLAUSE_SUBJECT_FOLLOW = words('of for is was has had are were fell rose grew remains remained');

const stripPossessive = (w: string): string => w.replace(/['’]s$/, '');
const STEMS = ['revi', 'exam', 'asse', 'eval'];

/** A review/assess verb with a document or abstract object, never a person, a body or a thing reviewed as a product. */
function objectFollows(after: string[]): boolean {
  if (after[0] === 'of') return false; // "reviews of the contract": the noun
  const head = after.slice(0, 3).map(stripPossessive);
  return !head.some((w) => REVIEW_PEOPLE.has(w)) && head.some((w) => REVIEW_OBJECTS.has(w));
}

/** Not a noun phrase before, and not the same word again ("the review examined the evidence"). */
function verbBefore(before: string | null): boolean {
  return (
    before !== null &&
    !NOUN_SIGNAL_BEFORE.has(before) &&
    !/['’]s$/.test(before) &&
    !STEMS.some((s) => before.startsWith(s))
  );
}

/**
 * The shared guard for the review and assess pairs. `passive`: the reviewed/examined pair, refused in a passive
 * ("the witness was thoroughly examined": a person's exam, not a review). assessed/evaluated is fine
 * in the passive for a person, so it does not set this.
 * `pluralNoun`: "reviews" is also a plural noun, so as the author's own word it needs a listed subject
 * before it AND a determiner or a direct object right after ("team reviews improve" is the noun, "the
 * team reviews the records" the verb).
 */
function reviewGuard(opts: { passive?: boolean; pluralNoun?: boolean } = {}): SwapGuard {
  return (c) =>
    verbBefore(c.before) &&
    !(opts.passive && passiveBefore(c)) &&
    !(opts.pluralNoun && c.form === 0 && !(SUBJECT_BEFORE.has(c.before!) && objectStarts(c.after[0]))) &&
    objectFollows(c.after);
}

/** The word after is a determiner or possessive, or directly a listed object ("reviews records"). */
function objectStarts(w: string | undefined): boolean {
  return w !== undefined && (DETERMINERS.has(w) || REVIEW_OBJECTS.has(w));
}

/** One of the first two words after is in the list, the first may be a listed modifier. */
function nounAfter(after: string[], nouns: ReadonlySet<string>, modifiers?: ReadonlySet<string>): boolean {
  const [w1, w2] = after;
  if (w1 === undefined) return false;
  if (nouns.has(w1)) return true;
  return modifiers !== undefined && modifiers.has(w1) && w2 !== undefined && nouns.has(w2);
}

export const GUARDS: Record<string, SwapGuard> = {
  // Only where "requests"/"seeks" both take a plain object ("requests approval", "seeks approval to ...").
  // Not "seeks to" (= tries to), not "requests that/for", not the noun ("customer/change requests").
  'requests-seeks': (c) =>
    c.after[0] !== undefined &&
    REQUEST_OBJECTS.has(c.after[0]) &&
    (c.after[0] !== 'access' || c.after[1] === 'to' || c.after[1] === undefined) && // not "access forms"
    (c.form === 1 || (c.before !== null && SUBJECT_BEFORE.has(c.before))),
  'reviewed-examined': (c) =>
    reviewGuard({ passive: true })(c) && !['well', 'poorly', 'highly'].includes(c.before!),
  'reviews-examines': reviewGuard({ pluralNoun: true }),
  'reviewing-examining': reviewGuard(),
  'assess-evaluate': reviewGuard(),
  'assesses-evaluates': reviewGuard(),
  'assessed-evaluated': reviewGuard(),
  'assessing-evaluating': reviewGuard(),
  // "plans to" is only a verb after a subject. "intends to" is always a verb, so it needs no check.
  // A verb "plans to" has no finite verb (is/are/has/..., -ed, drew/led/...) later in the clause
  // ("School plans to extend the day were announced", "School plans to cut jobs sparked ..." are the noun).
  'plans-intends': (c) =>
    c.form === 1 ||
    (c.before !== null && SUBJECT_BEFORE.has(c.before) && !c.after.slice(1).some(finiteVerb)),
  'main-primary': (c) => nounAfter(c.after, MAIN_NOUNS, MAIN_MODIFIERS),
  // "a further" would become "a additional" and "an additional" "an further".
  // "evidence" is also a verb ("the figures further evidence the trend"): the noun needs a following word
  // from a whitelist, or none.
  'additional-further': (c) =>
    c.before !== 'a' &&
    c.before !== 'an' &&
    nounAfter(c.after, FURTHER_NOUNS) &&
    !(c.after[0] === 'evidence' && c.after[1] !== undefined && !EVIDENCE_NOUN_FOLLOW.has(c.after[1])),
  // Not "statistically significant", not "significant other/figures", not "most significant".
  // "difference" and "change" are left out: "no significant difference" is the statistical sense.
  'significant-substantial': (c) =>
    !(c.before !== null && (/ly$/.test(c.before) || c.before === 'most' || c.before === 'least')) &&
    nounAfter(c.after, SIGNIFICANT_NOUNS),
  // Dropping "that" is only right before a clause: not "believe that.", "know that man", "know that works".
  ...Object.fromEntries(
    THAT_VERBS.map((v): [string, SwapGuard] => [
      `that-${v}`,
      (c) =>
        c.after[0] !== undefined &&
        (CLAUSE_STARTERS.has(c.after[0]) ||
          (CLAUSE_SUBJECT_NOUNS.has(c.after[0]) && CLAUSE_SUBJECT_FOLLOW.has(c.after[1] ?? ''))),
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
