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
 * Czech and Finnish. Words that are also English words (a, i, in, an, or, so, do, no, he, me, my,
 * us, was, war, die, man, over, for, of, is, at, van, to, on, as, by) are left out, so ordinary
 * English never scores here beyond a few borrowed names and quotes. Counted with ENGLISH_WORDS in
 * looksEnglish: a text is English only when the English words win.
 */
const FOREIGN_WORDS = new Set(
  (
    // French
    'le la les un une des du de au aux et est sont été être avoir avons avez ont ce cet cette ces que qui quoi dont où ' +
    'dans par pour sur avec sans sous chez vers mais ou donc car ni ne pas plus très aussi comme si on nous vous ils elles ' +
    'je tu il elle se son sa ses leur leurs mon ma mes ton ta tes notre nos votre vos y en été fait faire peut pouvoir ' +
    'tout tous toute toutes déjà encore alors ainsi après avant pendant depuis entre contre selon chaque même ' +
    // Spanish
    'el los las una unos unas del al lo que es son fue fueron ser está están hay han hemos como pero porque cuando donde ' +
    'para por con sin sobre entre hasta desde muy más menos ya también todo todos toda todas esta este estos estas ese esa ' +
    'su sus mi tus nuestro nuestra se les nos ello ellos ellas yo tú usted ustedes y o ni sí tiene tienen puede pueden ' +
    // Portuguese
    'os as um uma uns umas dos das do da ao aos nas nos num numa pelo pela pelos pelas não são foi foram ' +
    'está estão têm tem pode podem também já mais menos muito muitos muitas mas porque quando onde com sem sobre ' +
    'até desde isso isto esse essa este esta estes estas seu sua seus suas meu minha nosso nossa eles elas ' +
    'você vocês eu ele ela nós que se à às para ' +
    // Italian
    'il lo gli una uno dei delle della dello degli nel nella nei nelle sul sulla con per tra fra ma anche perché quando ' +
    'dove come più meno molto sono è ha hanno abbiamo questo questa questi queste quello quella suo sua suoi loro ' +
    'noi voi lui lei io tu che cui non si mi ti ci vi ' +
    // German
    'der das den dem des ein eine einen einem einer eines und oder aber denn weil dass daß wenn als wie ' +
    'ist sind wird werden wurde wurden hat haben hatte hatten kann können muss müssen soll sollen ' +
    'ich du er sie es wir ihr mich mir dich dir ihn ihm uns euch ihnen mein dein sein unser eure ' +
    'nicht kein keine auch noch nur schon sehr mehr oder zum zur vom beim im am ans ins aus bei mit nach seit von zu ' +
    'für über unter gegen ohne durch um auf also doch ganz einfach wohl eben mal ' +
    // Dutch
    'het een de van dat die dit deze is zijn was waren wordt worden werd heeft hebben had hadden kan kunnen moet moeten zal zullen ' +
    'ik jij je hij zij ze wij we jullie u mij hem haar ons hun mijn jouw zijn ' +
    'niet geen ook nog maar wel dus omdat want als dan toen naar voor met zonder over tegen tussen door bij uit op aan ' +
    'er hier daar ' +
    // Danish, Norwegian, Swedish
    'og eller men ikke jeg du han hun vi de det den en et som til af fra med for på om ved har havde være blev bliver ' +
    'kan skal vil må der her også nu nok meget mere alle ' +
    'ett och inte som är var har hade jag vi ni ni de det den en av från med för på om vid till ' +
    'att eller men kan ska vill måste här också nu mycket mer alla ' +
    // Polish
    'się nie jest są był była było byli były być jak ale lub albo oraz że który która które którzy tym tego ten ta te ' +
    'na w z ze od do dla po przy przez nad pod bez między o u za ' +
    'ja ty on ona ono my wy oni one mnie ciebie jego jej nas was ich mój twój nasz wasz ' +
    'już jeszcze bardzo tylko też także więc dlatego ponieważ jeśli gdy kiedy tutaj tam wszyscy wszystko ' +
    // Czech
    'je jsou byl byla bylo byli být jak ale nebo a také že který která které kteří tom tomu ten ta to ' +
    'na v ve se si s z ze od do pro po při přes nad pod bez mezi o u za k ke ' +
    'já ty on ona ono my vy oni mne tebe jeho její nás vás jejich můj tvůj náš váš ' +
    'už ještě velmi jen také tak protože pokud když zde tam všichni všechno ' +
    // Finnish
    'ja tai mutta ei ole ovat oli olivat olla että joka jotka mikä kun jos kuin myös vain jo vielä hyvin ' +
    'se he me te minä sinä hän tämä nämä tuo nuo sen heidän meidän teidän ' +
    'on ' +
    'ettei jotta koska niin siitä siinä tässä tästä kanssa ilman ennen jälkeen aikana kaikki'
  ).split(/\s+/),
);
for (const w of ENGLISH_WORDS) FOREIGN_WORDS.delete(w);
// English words that are also foreign function words: never count them as foreign
for (const w of 'a i in an or so do no he me my us was war die man over for of is at van it all one end can son'.split(' ')) FOREIGN_WORDS.delete(w);

/** French and Italian elisions: "l'approche", "d'œuvre", "qu'il", "dell'" count as a foreign word. */
const ELISIONS = new Set(['l', 'd', 'qu', 'jusqu', 'lorsqu', 'puisqu', 'c', 'n', 'j', 'dell', 'all', 'nell', 'un', 'sull', 'quest', 'anch']);

/** The words the language checks look at, in their own case. See englishShare for what is left out; with keepCapitals the all-caps words stay in. */
function wordsOf(text: string, keepCapitals = false): string[] {
  const words: string[] = [];
  for (const m of text.matchAll(/\p{L}+(?:['\u2019]\p{L}+)?/gu)) {
    const w = m[0];
    // letters stuck to a figure ("4.2M", "Q3", "1.4x") are units, not words
    if (/\p{N}/u.test(text[m.index! - 1] ?? '') || /\p{N}/u.test(text[m.index! + w.length] ?? '')) continue;
    if (!keepCapitals && w.length > 1 && w === w.toUpperCase() && w !== w.toLowerCase()) continue;
    words.push(w);
  }
  return words;
}

/**
 * The share of a text's words that are on the English list. Only lowercased alphabetic words are
 * counted: numbers, symbols and bullet markers are not words, and an all-caps word of two letters
 * or more (a heading, an acronym) is left out of both sides, because a heading says little about
 * the language of the text under it. 0 when there is no such word.
 */
export function englishShare(text: string): number {
  return englishShareOf(wordsOf(text));
}

function englishShareOf(words: string[]): number {
  if (words.length === 0) return 0;
  return words.filter((w) => ENGLISH_WORDS.has(w.toLowerCase())).length / words.length;
}

/**
 * The share of a text's words that are common function words of another language (see
 * FOREIGN_WORDS), counted over the same words as englishShare. 0 when there is no such word.
 */
export function foreignShare(text: string): number {
  return foreignShareOf(wordsOf(text));
}

function foreignShareOf(words: string[]): number {
  if (words.length === 0) return 0;
  const foreign = words.filter((word) => {
    const w = word.toLowerCase();
    if (FOREIGN_WORDS.has(w)) return true;
    const parts = w.split(/['\u2019]/u);
    if (parts.length < 2) return false;
    return (ELISIONS.has(parts[0]!) && /^[\p{L}]{2,}$/u.test(parts[1]!)) || FOREIGN_WORDS.has(parts[1]!);
  });
  return foreign.length / words.length;
}

/** The share of English function words at or above which a text can count as English. See the calibration table in the tests. */
export const ENGLISH_BAR = 0.03;

/** Fewer counted words than this is too little to tell a language from; the verdict is "unknown". */
const MIN_JUDGED_WORDS = 30;
/** When more than this share of the words start with a capital (a table of names, headings), they carry no language evidence. */
const CAPITALISED_TEXT = 0.5;

/**
 * "english" when the share of English function words (englishShare) is at least ENGLISH_BAR and
 * beats the share of function words of other languages (foreignShare). "other" when another
 * language wins, or when there are plenty of words and none of them is English. "unknown" when the
 * words cannot show a language: too few of them (fewer than MIN_JUDGED_WORDS), or mostly capitalised
 * ones (a flattened table, a list of names or headings) with no function word of another language.
 * Text with no words, or mostly words in a non-Latin script, is always "other".
 * A text with no lowercase words at all (all capitals) is judged again with the capitals words counted
 * without case, so all-caps English reads as English and all-caps French as French.
 */
function languageVerdict(text: string): 'english' | 'other' | 'unknown' {
  let words = wordsOf(text);
  if (words.length < MIN_JUDGED_WORDS) words = wordsOf(text, true);
  const e = englishShareOf(words);
  const f = foreignShareOf(words);
  if (e >= ENGLISH_BAR && e > f) return 'english';
  if (f > e) return 'other';
  // no words at all, or mostly words with no Latin letter (Arabic, Russian, Chinese): never English
  if (words.length === 0 || words.filter((w) => !/\p{Script=Latin}/u.test(w)).length / words.length > 0.5) return 'other';
  if (words.length < MIN_JUDGED_WORDS) return 'unknown';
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
