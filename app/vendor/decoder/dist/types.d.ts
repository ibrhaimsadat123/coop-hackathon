export interface SwapRule {
    id: string;
    family: string;
    /** Both wordings are acceptable; forms[0] is the longer one. */
    forms: [string, string];
    /** Whether a bare occurrence of forms[1] is proposed as a slot. */
    shortDetectable: boolean;
}
export interface Slot {
    id: number;
    start: number;
    end: number;
    family: string;
    forms: [string, string];
    /** Which form the author originally wrote. */
    original: 0 | 1;
    /** The first matched character was upper case. */
    capitalised: boolean;
}
