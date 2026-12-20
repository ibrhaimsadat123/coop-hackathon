// Words and tokens a swap must never change or sit next to.
const LOCKED_WORDS = new Set([
  'will', 'shall', 'may', 'must', 'should', 'would', 'can', 'cannot',
  'not', 'never', 'only',
  'january', 'february', 'march', 'april', 'june', 'july', 'august',
  'september', 'october', 'november', 'december',
  'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
  'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen',
  'eighteen', 'nineteen', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy',
  'eighty', 'ninety', 'hundred', 'thousand', 'million', 'billion',
  'percent', 'half', 'quarter',
  'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday',
]);

const TOKEN = /[$€£]?\d[\d,.]*%?|[A-Za-z][A-Za-z'’]*/g;

export function tokens(text: string): string[] {
  return text.match(TOKEN) ?? [];
}

export interface TokenSpan {
  text: string;
  start: number;
  end: number;
}

export function tokenSpans(text: string): TokenSpan[] {
  return [...text.matchAll(TOKEN)].map((m) => ({
    text: m[0],
    start: m.index!,
    end: m.index! + m[0].length,
  }));
}

/** Start of text, or after . ! ? and whitespace, or after a line break. */
export function atSentenceStart(text: string, index: number): boolean {
  return /(^|[.!?]["')\]]*\s+|\n\s*)$/.test(text.slice(0, index));
}

/** A capitalised word that is not the first word of a sentence is treated as a name. */
export function isNameAt(text: string, token: TokenSpan): boolean {
  const first = token.text[0]!;
  return first !== first.toLowerCase() && /[A-Za-z]/.test(first) && !atSentenceStart(text, token.start);
}

export function tokenLocked(token: string): boolean {
  if (/\d/.test(token)) return true; // numbers, years, money, percentages
  const w = token.toLowerCase();
  return LOCKED_WORDS.has(w) || /n['’]t$/.test(w);
}

/** True if the phrase contains any locked word, number, date or amount. */
export function isLocked(phrase: string): boolean {
  return tokens(phrase).some(tokenLocked);
}
