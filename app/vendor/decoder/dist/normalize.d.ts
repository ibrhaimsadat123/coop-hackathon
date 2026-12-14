/**
 * Make text from different copy channels comparable: NFKC, curly quotes to straight, dashes to '-',
 * zero-width characters removed, whitespace collapsed (and trimmed), and no space before , . ; :
 */
export declare function normalize(s: string): string;
