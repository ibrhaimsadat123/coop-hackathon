/**
 * The capacity meter: how much a block can do, as figures and ready-made strings (ADR 0001, point 6).
 * It works from the block's real families with the same exact odds as trace (reach.ts), so the
 * meter and a real trace never disagree about what 1 in 100,000 takes.
 */
import { copiesDistinguishable, leakNeeded, MAX_COPIES } from './reach.js';
import { readableFamilies } from './readable.js';
import { countSentences } from './trace.js';
import type { Slot } from './types.js';

export interface CapacityReport {
  /** Whether the text reads as English (see looksEnglish). Only checked in earnest on texts long enough to refuse on: a refusal for length comes first. */
  english: boolean;
  /** Why the text is refused, or null. Equals text.warning when level is "refuse". */
  refused: string | null;
  level: 'ok' | 'warn' | 'refuse';
  sentences: number;
  /** Marks a trace can read back: slots whose surrounding text is unique, in families of 4 or more. */
  usableMarks: number;
  marksPerSentence: number;
  /** The candidate count this report was made for. */
  candidateCount: number;
  /** The most copies a leak of the whole text tells apart at 1 in 100,000 (capped at 1,000,000,000). */
  copiesDistinguishable: number;
  /** Sentences of leaked text needed to name one of candidateCount copies; null when even the whole text is not enough. */
  leakSentencesNeeded: number | null;
  text: {
    /** "N marks, tells apart M copies at 1 in 100,000, a leak needs about X sentences". */
    meter: string;
    /** The reason for a refusal or the warning for "warn"; null when ok. */
    warning: string | null;
  };
}

/** A text shorter than this is refused: a leak of it could not carry enough marks. */
export const MIN_SENTENCES = 5;
export const MIN_WORDS = 100;
/** A full text under this many times the marks a leak needs is "warn". */
const WARN_BELOW = 1.5;
/**
 * English function words: articles, pronouns, prepositions, conjunctions and auxiliaries. Words
 * that are also common in French, Spanish, German, Italian, Danish or Dutch are left out, so a
 * foreign text scores close to 0: "a", "i", "in", "an", "or", "so", "do", "no", "he", "me", "my",
 * "us", "was", "had", "of", "is", "for", "at", "over", "under", "man". Ordinary English scores
 * 8% to 46% (the lowest are numbers-heavy KPI text and all-caps headings); the foreign samples
 * score 0%. The bar sits between, see test/english.test.ts for the calibration.
 */
const ENGLISH_WORDS = new Set(
  (
    'the and to that this these those with from not but we they will would can could should must may might ' +
    'has have been being were are be by their there which who whom whose what when where while why how ' +
    'our your its his she you them then than also into about after before between through during against ' +
    'within without such other another each every any some more most many much both only very if because ' +
    'since until although though whether however therefore shall does did done it him up out again too yet ' +
    'still even now here own same upon off as on'
  ).split(' '),
);

/**
 * Common function words of the languages a block is most likely to be written in, other than
 * English: French, Spanish, Portuguese, Italian, German, Dutch, Danish/Norwegian/Swedish, Polish,
 * Czech and Finnish. Only words that are clearly foreign are listed: nothing a person could meet in
 * an English document (no word that is also an English word, a name, an abbreviation, a file or web
 * address part, or a single letter), at the cost of leaving out some real foreign words ("on", "as",
 * "to", "by", "met", "her", "men", "come", "door", "hat" and so on stay English). A foreign text is
 * full of the words that are listed, so it still wins. Only lowercase words count (see foreignShare),
 * so names like "Da Silva" or "De La Torre" never do. Counted with ENGLISH_WORDS in looksEnglish.
 */
const FOREIGN_WORDS = new Set(
  [
    // French
    'les des une aux dans pour avec sur chez mais donc ne pas que qui quoi dont sont été être avoir avons avez ont cette ces',
    'nous vous ils elles je sa ses leur leurs notre nos votre vos peut pouvoir tous toute toutes déjà encore alors ainsi après',
    'avant pendant depuis entre contre selon chaque même très aussi comme est il elle le la du de où à',
    // Spanish
    'los las unos unas del fue fueron ser está están hemos como pero porque cuando donde para por sobre hasta desde muy más menos',
    'también todas esta este estos estas ese esa sus nuestro nuestra ellos ellas usted ustedes tiene tienen puede pueden',
    // Portuguese
    'dos das num numa pelo pela pelos pelas não são foi foram estão têm tem pode podem também já mais muito muitos muitas porque',
    'quando onde isso isto esse essa estes seu sua seus suas meu minha nosso nossa eles você vocês ele nós uma umas ao aos às',
    // Italian
    'il gli dei delle della dello degli nel nella nei nelle sul sulla tra anche perché dove più meno molto sono è hanno abbiamo',
    'questo questa questi queste quello quella suo sua suoi loro noi voi lui lei uno cui',
    // German
    'der das dem des ein eine einen einem einer eines und oder aber denn weil dass daß wenn wie ist sind wird werden wurde wurden',
    'haben hatte hatten kann können muss müssen soll sollen ich wir ihr mich mir dich dir ihn ihm uns euch ihnen mein dein sein',
    'unser nicht kein keine auch noch nur schon sehr mehr zum zur vom beim aus nach seit von zu für über unter gegen ohne durch',
    'auf doch ganz einfach wohl eben sie',
    // Dutch
    'het een de dat dit deze zijn wordt worden werd heeft hebben hadden kunnen moet moeten zal zullen ik jij je hij wij jullie mij',
    'hem haar mijn jouw niet geen ook nog maar wel dus omdat want toen naar voor zonder tegen tussen bij uit aan hier daar',
    // Danish, Norwegian, Swedish
    'og eller ikke jeg som af på ved har havde være blev bliver skal der også ett och inte är hade jag ni från för vid att ska',
    'vill måste här mycket mer',
    // Polish
    'się nie jest są był była było byli były być ale lub albo oraz że który która które którzy tym tego przy przez bez między',
    'oni mnie ciebie jego jej mój twój nasz wasz już jeszcze bardzo tylko też także więc dlatego ponieważ jeśli gdy kiedy',
    'tutaj wszyscy wszystko jako może będzie mają tych tej',
    // Romanian, Hungarian, Indonesian
    'și este sunt pentru sau din că dar și az egy hogy nem volt már még csak vagy ezt azt yang dan dari untuk dengan ini itu pada',
    'adalah akan tidak sudah juga bahwa kami kita anda mereka',
    // Czech
    'jsou byl byla bylo byli být nebo také který která které kteří tom tomu při přes mezi mne tebe jeho její nás vás jejich můj',
    'tvůj náš váš už ještě velmi jen protože pokud když zde všichni všechno jako však tedy proto pouze může mohou bude budou jsme',
    'jste byly mají má této tato tyto všech tento podle před své děkuji prosím žádné stále',
    // Finnish
    'ja tai mutta ei ole ovat oli olivat olla että joka jotka mikä kun jos kuin myös vain vielä hyvin minä sinä hän tämä nämä tuo',
    'nuo heidän meidän teidän ettei jotta koska niin siitä siinä tässä tästä kanssa ilman ennen jälkeen aikana kaikki',
  ]
    .join(' ')
    .split(/\s+/),
);
for (const w of ENGLISH_WORDS) FOREIGN_WORDS.delete(w);

/** French and Italian elisions: "l'approche", "d'œuvre", "qu'il", "dell'acqua" count as one foreign word. */
const ELISIONS = new Set(['l', 'd', 'qu', 'jusqu', 'lorsqu', 'puisqu', 'dell', 'nell', 'sull', 'quest', 'anch']);

/**
 * The words the language checks look at, in their own case. Left out: numbers and symbols (not
 * words), letters stuck to a figure ("4.2M", "Q3", "1.4x": units), parts of a web or email address
 * ("example.com", "name@firm.co.uk") and, unless keepCapitals, every all-caps word of two letters or
 * more (a heading, an acronym).
 */
function wordsOf(text: string, keepCapitals = false): string[] {
  const words: string[] = [];
  for (const m of text.matchAll(/\p{L}+(?:['\u2019]\p{L}+)?/gu)) {
    const w = m[0];
    const before = text[m.index! - 1] ?? '';
    const after = text[m.index! + w.length] ?? '';
    if (/\p{N}/u.test(before) || /\p{N}/u.test(after)) continue;
    // a dot or slash joined to a letter on either side, or an @: part of an address, not a word
    if (/[@/]/.test(before) || /[@/]/.test(after)) continue;
    if ((before === '.' && /\p{L}/u.test(text[m.index! - 2] ?? '')) || (after === '.' && /\p{L}/u.test(text[m.index! + w.length + 1] ?? ''))) {
      // "U.S." and "e.g." are initials, but "example.com" is an address; initials are single letters
      if (w.length > 1) continue;
    }
    if (!keepCapitals && w.length > 1 && w === w.toUpperCase() && w !== w.toLowerCase()) continue;
    words.push(w);
  }
  return words;
}

/**
 * The share of a text's words that are on the English list. Only alphabetic words are counted:
 * numbers, symbols, bullet markers and address parts are not words, and an all-caps word of two
 * letters or more (a heading, an acronym) is left out of both sides, because a heading says little
 * about the language of the text under it. 0 when there is no such word.
 */
export function englishShare(text: string): number {
  return englishShareOf(wordsOf(text));
}

function englishShareOf(words: string[]): number {
  if (words.length === 0) return 0;
  return words.filter((w) => ENGLISH_WORDS.has(w.toLowerCase())).length / words.length;
}

/**
 * The share of a text's words that are lowercase common function words of another language (see
 * FOREIGN_WORDS), counted over the same words as englishShare. Capitalised words never count (names
 * such as "De La Torre"), nor does the part after an apostrophe ("it's", "Dana's", "I've"); only
 * a French or Italian elision before it ("l'approche", "d'œuvre") counts. 0 when there is no word.
 */
export function foreignShare(text: string): number {
  return foreignShareOf(wordsOf(text), false);
}

/** With ignoreCase, capitals count too: used for a text that is all capitals. */
function foreignShareOf(words: string[], ignoreCase: boolean): number {
  return foreignWordsIn(words, ignoreCase).length / Math.max(1, words.length);
}

function foreignWordsIn(words: string[], ignoreCase: boolean): string[] {
  return words.filter((w) => {
    if (!ignoreCase && w[0] !== w[0]!.toLowerCase()) return false;
    const lower = w.toLowerCase();
    if (FOREIGN_WORDS.has(lower)) return true;
    const [head, rest] = lower.split(/['\u2019]/u);
    return rest !== undefined && ELISIONS.has(head!) && rest.length >= 2;
  });
}

/** The share of English function words at or above which a text can count as English. See the calibration table in the tests. */
export const ENGLISH_BAR = 0.03;

/** Fewer counted words than this is too little to tell a language from; the verdict is "unknown". */
const MIN_JUDGED_WORDS = 30;
/** When more than this share of the words start with a capital (a table of names, headings), they carry no language evidence. */
const CAPITALISED_TEXT = 0.5;
/** A text with more figures than this share of its word count (a price list, a table of figures) is too thin on words to judge. */
const FIGURES_TEXT = 0.25;

/** Foreign function words must make up at least this share of the words before they alone say "other" on a text too thin or too capitalised to judge. */
const FOREIGN_BAR = 0.05;

/**
 * "english" when the share of English function words (englishShare) is at least ENGLISH_BAR and
 * beats the share of function words of other languages (foreignShare). "other" when another
 * language clearly wins (foreign share at least FOREIGN_BAR and above the English share), when
 * the English share is under the bar and the text has plenty of lowercase words, when it has no
 * words at all, or when most of its words are in a non-Latin script. "unknown" when the words cannot
 * show a language: fewer than MIN_JUDGED_WORDS of them, more figures than FIGURES_TEXT times the words
 * (a price list), or mostly capitalised ones (a flattened
 * table, a list of names or headings), with no clear foreign signal. Capitalised words never
 * count as foreign evidence there (names such as "De La Torre"), so a Title Case text in another
 * language is "unknown" and gets the slot-based reason, not "not English".
 * A text with fewer than MIN_JUDGED_WORDS lowercase words (all capitals) is judged again with the
 * capitals words counted without case, so all-caps English reads as English and all-caps French
 * as French.
 */
/** How many figures (runs of digits) the text has. */
function figures(text: string): number {
  return text.match(/\p{N}+/gu)?.length ?? 0;
}

function languageVerdict(text: string): 'english' | 'other' | 'unknown' {
  let words = wordsOf(text);
  let allCaps = false;
  if (words.length < MIN_JUDGED_WORDS) {
    words = wordsOf(text, true);
    allCaps = true;
  }
  const e = englishShareOf(words);
  const f = foreignShareOf(words, allCaps);
  if (e >= ENGLISH_BAR && e > f) return 'english';
  if (f > e && f >= FOREIGN_BAR) return 'other';
  // no words at all, or mostly words with no Latin letter (Arabic, Russian, Chinese): never English
  if (words.length === 0 || words.filter((w) => !/\p{Script=Latin}/u.test(w)).length / words.length > 0.5) return 'other';
  if (words.length < MIN_JUDGED_WORDS || figures(text) > FIGURES_TEXT * words.length) return 'unknown';
  const capitalised = words.filter((w) => w !== w.toLowerCase() && w[0] === w[0]!.toUpperCase()).length / words.length;
  return capitalised > CAPITALISED_TEXT ? 'unknown' : 'other';
}

/**
 * A simple, fixed test: false only when the text positively reads as another language (see
 * languageVerdict). It guards against marking a text whose swaps were designed for English and could
 * not be trusted in another language; it is not a language detector, and it is only used on texts
 * long enough for the shares to mean something (capacity checks the length first). A text whose
 * language cannot be told (all capitals with no evidence, a table, a list of names) is not refused
 * here; the slot checks that follow give the real reason. Short words that several languages share
 * ("on", "as", "to", "by") score for English, but a French, Polish or Finnish text is full of its own
 * function words and wins the comparison.
 */
export function looksEnglish(text: string): boolean {
  return languageVerdict(text) !== 'other';
}

const plural = (n: number, one: string, many: string): string => (n === 1 ? one : many);
const fmt = (n: number): string => n.toLocaleString('en-US');

/**
 * Figures for this text, these slots and this many candidates. Pass every copy issued so far for
 * the block version as `candidateCount`: a trace runs against all of them, and more copies need
 * more leaked text. `slots` is the author's approved list (any subset of what findSlots proposed).
 */
export function capacity(text: string, slots: Slot[], candidateCount: number): CapacityReport {
  if (!Number.isFinite(candidateCount) || candidateCount < 0) {
    throw new RangeError(`capacity: candidateCount must be a number of 0 or more, got ${candidateCount}`);
  }
  const candidates = Math.max(1, Math.floor(candidateCount));
  const words = text.match(/[\p{L}\p{N}']+/gu)?.length ?? 0;
  const english = looksEnglish(text);
  const sentences = countSentences(text);
  const families = readableFamilies(text, slots);
  const usableMarks = families.reduce((n, f) => n + f.readable, 0);
  const marksPerSentence = usableMarks / Math.max(1, sentences);
  const copies = copiesDistinguishable(families);
  const need = leakNeeded(families, sentences, candidates);
  const leak = need === null ? null : need.sentences;

  const base = { english, sentences, usableMarks, marksPerSentence, candidateCount: candidates, copiesDistinguishable: copies, leakSentencesNeeded: leak };
  const refuse = (reason: string, meter?: string): CapacityReport => ({
    ...base,
    refused: reason,
    level: 'refuse',
    text: { meter: meter ?? numbers(), warning: reason },
  });
  function numbers(): string {
    const marks = `${fmt(usableMarks)} ${plural(usableMarks, 'mark', 'marks')}`;
    const apart = `tells apart ${copies >= MAX_COPIES ? 'more than ' : ''}${fmt(copies)} ${plural(copies, 'copy', 'copies')} at 1 in 100,000`;
    const leakText = leak === null ? 'even a leak of the whole text is not enough' : `a leak needs about ${fmt(leak)} ${plural(leak, 'sentence', 'sentences')}`;
    return `${marks}, ${apart}, ${leakText}`;
  }

  if (words === 0) return refuse('There is no text to mark.', 'No capacity figure: there is no text.');
  if (sentences < MIN_SENTENCES || words < MIN_WORDS) {
    return refuse(
      `This text is too short to mark (${fmt(sentences)} ${plural(sentences, 'sentence', 'sentences')}, ${fmt(words)} ${plural(words, 'word', 'words')}; at least ${MIN_SENTENCES} sentences and ${MIN_WORDS} words are needed). A leak of it could not carry enough marks to name one copy.`,
    );
  }
  if (!english) {
    return refuse(
      'This text does not look like English. The swaps are English-only, so the app cannot promise its marks would survive in another language.',
      'No capacity figure: the text is not English.',
    );
  }
  if (usableMarks === 0 && slots.length > 0 && families.length === 0) {
    return refuse(
      `Every family of swaps has fewer than 4 slots in this text, so none of them can carry a mark. Add swaps or tick more of the proposed ones.`,
      'No capacity figure: every family has fewer than 4 slots.',
    );
  }
  if (usableMarks === 0) {
    return refuse('No amount of this text can name one copy: it has no readable marks.', 'No capacity figure: the text has no readable marks.');
  }
  if (need === null) {
    return refuse(
      `Too few marks: this text has ${fmt(usableMarks)} readable ${plural(usableMarks, 'mark', 'marks')}, which cannot name one of ${fmt(candidates)} ${plural(candidates, 'copy', 'copies')} at 1 in 100,000, even from a leak of the whole text. Add swaps or give fewer copies.`,
    );
  }
  if (usableMarks < need.marks * WARN_BELOW) {
    return {
      ...base,
      refused: null,
      level: 'warn',
      text: {
        meter: numbers(),
        warning: `Marginal: a leak would have to include about ${Math.round((100 * need.sentences) / sentences)}% of the text (${fmt(need.sentences)} of ${fmt(sentences)} sentences) to name one of ${fmt(candidates)} ${plural(candidates, 'copy', 'copies')}. Add swaps or give fewer copies.`,
      },
    };
  }
  return { ...base, refused: null, level: 'ok', text: { meter: numbers(), warning: null } };
}
