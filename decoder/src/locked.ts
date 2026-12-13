// Words and tokens a swap must never change or sit next to.
const LOCKED_WORDS = new Set([
  'will', 'shall', 'may', 'must', 'should', 'would', 'can', 'cannot',
  'not', 'never', 'only',
  'january', 'february', 'march', 'april', 'june', 'july', 'august',
  'september', 'october', 'november', 'december',
  'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday',
]);

const TOKEN = /[$€£]?\d[\d,.]*%?|[A-Za-z][A-Za-z'’]*/g;

export function tokens(text: string): string[] {
  return text.match(TOKEN) ?? [];
}

function tokenLocked(token: string): boolean {
  if (/\d/.test(token)) return true; // numbers, years, money, percentages
  const w = token.toLowerCase();
  return LOCKED_WORDS.has(w) || /n['’]t$/.test(w);
}

/** True if the phrase contains any locked word, number, date or amount. */
export function isLocked(phrase: string): boolean {
  return tokens(phrase).some(tokenLocked);
}
