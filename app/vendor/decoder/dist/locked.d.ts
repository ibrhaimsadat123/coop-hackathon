export declare function tokens(text: string): string[];
export interface TokenSpan {
    text: string;
    start: number;
    end: number;
}
export declare function tokenSpans(text: string): TokenSpan[];
/** Start of text, or after . ! ? and whitespace, or after a line break. */
export declare function atSentenceStart(text: string, index: number): boolean;
/** A capitalised word that is not the first word of a sentence is treated as a name. */
export declare function isNameAt(text: string, token: TokenSpan): boolean;
export declare function tokenLocked(token: string): boolean;
/** True if the phrase contains any locked word, number, date or amount. */
export declare function isLocked(phrase: string): boolean;
