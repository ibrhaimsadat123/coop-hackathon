/**
 * Make text from different copy channels comparable: NFKC, curly quotes to straight, dashes to '-',
 * zero-width characters removed, whitespace collapsed (and trimmed), and no space before , . ; :
 */
export function normalize(s) {
    return s
        .normalize('NFKC')
        .replace(/[\u200B-\u200D\u2060\uFEFF\u00AD]/g, '')
        .replace(/[\u2018\u2019\u201A\u201B\u2032]/g, "'")
        .replace(/[\u201C\u201D\u201E\u201F\u2033\u00AB\u00BB]/g, '"')
        .replace(/[\u2010-\u2015\u2212]/g, '-')
        .replace(/\s+/g, ' ')
        .replace(/ +([,.;:])/g, '$1')
        .trim();
}
