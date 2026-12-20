import { atSentenceStart, isNameAt, tokenLocked, tokenSpans } from './locked.js';
import { GUARDS, RULES } from './rules.js';
const WINDOW = 3;
/** The rules' family for synonym swaps. A slot never carries it: findSlots splits it in two. */
export const CONTENT_FAMILY = 'content';
export const CONTENT_HALVES = ['content-a', 'content-b'];
function escape(s) {
    return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
function formRegex(form) {
    const word = /[A-Za-z0-9]/;
    const before = word.test(form[0]) ? '(?<![A-Za-z0-9])' : '';
    const after = word.test(form[form.length - 1]) ? '(?![A-Za-z0-9])' : '';
    return new RegExp(`${before}${escape(form)}${after}`, 'gi');
}
/** Words that end in a full stop without ending the sentence ("Rs. 40", "Dr. Khan"). Single letters ("e.g.", "J. Smith") count too. */
const ABBREVIATIONS = new Set([
    'rs', 'dr', 'mr', 'mrs', 'ms', 'prof', 'sr', 'jr', 'st', 'mt', 'no', 'nos', 'vs', 'etc', 'inc', 'ltd', 'co', 'corp',
    'approx', 'ca', 'cf', 'est', 'dept', 'fig', 'ref', 'vol', 'pp', 'ext', 'tel', 'gov', 'sen', 'rep', 'hon', 'eg', 'ie',
    'gen', 'col', 'capt', 'maj', 'brig', 'lt', 'sgt', 'cpl', 'rev', 'fr', 'engr', 'mohd', 'muhd', 'govt', 'pvt', 'messrs',
    'supt', 'insp', 'asst', 'mgr', 'dir', 'adv', 'sh', 'esq', 'bros', 'dist', 'ch', 'art', 'sec', 'para', 'sq', 'ave', 'rd',
    'pty', 'amb', 'atty', 'pres', 'adm', 'cmdr', 'mgmt', 'llc',
    'jan', 'feb', 'mar', 'apr', 'jun', 'jul', 'aug', 'sep', 'sept', 'oct', 'nov', 'dec',
]);
/**
 * A word whose full stop may be an abbreviation's: one in the list or, as the fallback for abbreviations
 * nobody listed, any word of 4 letters or fewer ("Amb", "e", "J") or in all capitals ("NADRA"). Numbers never are.
 */
function maybeAbbreviation(word) {
    return ABBREVIATIONS.has(word.toLowerCase()) || /^(?:[A-Za-z]{1,4}|[A-Z]+)$/.test(word);
}
/** A list marker at a line start: a bullet, "1." or "1)", or a lower-case "a.", "a)" or "(a)". "A. " is an initial. */
const LIST_MARKER = /^[^\S\n]*(?:[-*\u2022]|\(?\d+[.)]|\(?[a-z]\)|[a-z]\.)\s/;
/**
 * True if a sentence ends between the word `prev` and the text at `nextStart`: a blank line, a line break after
 * . ! ? : and before a capital, a line break before a list marker, or . ! ? (and closing quotes) then a space and a capital letter. A full stop
 * after a possible abbreviation, or before a lower-case word or a digit, is not an end: a false end would
 * unlock a slot next to a real figure or name, so when unsure it is not an end.
 */
function sentenceEndBetween(text, prev, nextStart) {
    const abbreviation = maybeAbbreviation(prev.text);
    const between = text.slice(prev.end, nextStart);
    const nl = between.indexOf('\n');
    if (nl >= 0) {
        // A blank line always ends the sentence. A single line break does so before a list marker, or after
        // . ! ? : when the next line starts with a capital: a hard-wrapped line must not unlock a slot next to
        // the figure or name it wraps around.
        if (/\n[^\S\n]*\n/.test(between))
            return true;
        const nextLine = text.slice(prev.end + nl + 1, nextStart + 8);
        if (LIST_MARKER.test(nextLine))
            return true;
        const c = text[nextStart] ?? '';
        if (c === c.toLowerCase())
            return false; // a lower-case word or a digit carries the sentence on
        const line = text.slice(prev.start, prev.end + nl).trimEnd();
        return /[.!?:]["')\]\u2019\u201D]*$/.test(line) && !(abbreviation && /\.$/.test(line));
    }
    if (!/[.!?]["')\]\u2019\u201D]*\s+$/.test(text.slice(prev.start, nextStart)))
        return false;
    if (abbreviation)
        return false;
    const c = text[nextStart] ?? '';
    return c !== c.toLowerCase();
}
/** The tokens within WINDOW words of a match, not reaching past the end of the match's own sentence in either direction. */
function windowTokens(text, spans, start, end) {
    const out = [];
    let at = start;
    for (let i = spans.filter((t) => t.end <= start).length - 1, n = 0; i >= 0 && n < WINDOW; i--, n++) {
        const t = spans[i];
        if (sentenceEndBetween(text, t, at))
            break;
        out.push(t);
        at = t.start;
    }
    let prev = spans.filter((t) => t.end <= end).at(-1);
    for (const t of spans.filter((x) => x.start >= end).slice(0, WINDOW)) {
        if (prev && sentenceEndBetween(text, prev, t.start))
            break;
        out.push(t);
        prev = t;
    }
    return out;
}
function touchesLocked(text, spans, start, end) {
    return windowTokens(text, spans, start, end).some((t) => tokenLocked(t.text) || isNameAt(text, t));
}
/** Words are joined by whitespace (and quote marks) only, and a blank line (a paragraph break) is not a join. */
const joined = (gap) => /^[\s'"\u2018\u2019\u201C\u201D]*$/.test(gap) && /\s/.test(gap) && !/\n[^\S\n]*\n/.test(gap);
/** A word as the guards read it: lower case, without quote marks around it ("'thoroughly'"). */
const bare = (w) => w.toLowerCase().replace(/^['’]+|['’]+$/g, '');
/** The neighbouring words a rule's guard looks at. */
function swapContext(text, spans, start, end, form) {
    const earlier = spans.filter((t) => t.end <= start);
    const beforeWords = [];
    let to = start;
    let commaBefore = false;
    for (let i = earlier.length - 1; i >= 0 && beforeWords.length < 4; i--) {
        const t = earlier[i];
        const gap = text.slice(t.end, to);
        if (!joined(gap)) {
            commaBefore = gap.includes(',');
            break;
        }
        beforeWords.push(bare(t.text));
        to = t.start;
    }
    const after = [];
    let at = end;
    for (const t of spans.filter((x) => x.start >= end)) {
        if (after.length === 6 || !joined(text.slice(at, t.start)))
            break;
        after.push(bare(t.text));
        at = t.end;
    }
    return { form, before: beforeWords[0] ?? null, beforeWords, commaBefore, after };
}
/** A match glued to a hyphen or an apostrophe is part of another word or contraction: "know that's", "peer-reviewed". */
function glued(text, start, end) {
    return /[-'’]/.test(text[start - 1] ?? '') || /[-'’]/.test(text[end] ?? '');
}
/**
 * The stretches of text inside quotation marks, as [start, end) with the marks included. A quote is
 * someone's exact words, so no swap may touch it (decided 13 Dec 2026). A quote never spans a blank
 * line: one that is not closed runs to the next blank line or the end of the text (the safe side).
 * Straight single quotes are also apostrophes, so one opens a quote only after the start, whitespace
 * or an opening bracket and before a letter, and closes at the next one before whitespace, punctuation
 * or the end. Curly single quotes close the same way, since the closing mark is also an apostrophe.
 */
export function quotedRanges(text) {
    const ranges = [];
    // A quote never spans a blank line (the same rule the context window uses). So a quote whose closing
    // mark sits after a blank line is NOT closed: the unclosed quote is refused up to the blank line, and
    // the stray closing mark then opens a new "quote" on its own side of the break. Both are decided by the
    // spec, not by the quote marks' pairing.
    // The paragraph end is looked up only for a character that can open a quote, and a found end is reused
    // while it is still ahead of us, so a long paragraph is scanned once (linear time).
    let cachedEnd = -1;
    const paragraphEnd = (from) => {
        if (from <= cachedEnd)
            return cachedEnd;
        const m = /\n[^\S\n]*\n/g;
        m.lastIndex = from;
        const hit = m.exec(text);
        cachedEnd = hit ? hit.index : text.length;
        return cachedEnd;
    };
    const isLetter = (c) => /\p{L}/u.test(c ?? '');
    const isAlnum = (c) => /[\p{L}\p{N}]/u.test(c ?? '');
    /** Words that start with an apostrophe and are not quotes: 'til, 'cause, 'em, 'tis. */
    const ELIDED = new Set(['til', 'till', 'cause', 'em', 'tis', 'twas', 'twere', 'round', 'bout', 'kay', 'sup']);
    const elidedAt = (i) => ELIDED.has(/^\p{L}+/u.exec(text.slice(i + 1, i + 9))?.[0].toLowerCase() ?? '');
    // Known rare gap: a straight-quoted quote that starts with an elided word ('cause we ...') is missed.
    const opensStraightSingle = (i) => text[i] === "'" && /^[\s(\[{]?$/.test(text.slice(Math.max(0, i - 1), i)) && isLetter(text[i + 1]) && !elidedAt(i);
    let i = 0;
    while (i < text.length) {
        const ch = text[i];
        let end = -1;
        if (ch === '"' && /\d/.test(text[i - 1] ?? '')) {
            // An inch or ditto mark (5"), not a quote.
        }
        else if (ch === '"' || ch === '\u201C') {
            const limit = paragraphEnd(i);
            const closer = ch === '"' ? '"' : '\u201D';
            const at = text.indexOf(closer, i + 1);
            end = at !== -1 && at < limit ? at + 1 : limit;
        }
        else if (ch === "'" && text[i + 1] === "'" && /^[\s(\[{]?$/.test(text.slice(Math.max(0, i - 1), i))) {
            // Two straight single quotes are one double quote mark.
            const limit = paragraphEnd(i);
            const at = text.indexOf("''", i + 2);
            end = at !== -1 && at < limit ? at + 2 : limit;
        }
        else if (opensStraightSingle(i) || (ch === '\u2018' && !elidedAt(i))) {
            const limit = paragraphEnd(i);
            // A mark right after an "s" and before whitespace ("the patients' records") might close the
            // quote or might be a plural possessive. We cannot tell, so we keep scanning and close at the
            // last such mark before the next single-quote opener or the paragraph end (safe side). Any other
            // mark not followed by a letter or digit ("risk'," "risk'.") closes at once.
            let lastAmbiguous = -1;
            end = limit;
            for (let j = i + 1; j < limit; j++) {
                const c = text[j];
                if ((c === '\u2018' && !elidedAt(j)) || (c === "'" && opensStraightSingle(j))) {
                    if (lastAmbiguous !== -1) {
                        end = lastAmbiguous + 1;
                        break;
                    }
                }
                else if ((c === "'" || c === '\u2019') && !isAlnum(text[j + 1])) {
                    if (/[sS]/.test(text[j - 1] ?? '') && /\s/.test(text[j + 1] ?? '')) {
                        lastAmbiguous = j;
                    }
                    else {
                        end = j + 1;
                        lastAmbiguous = -1;
                        break;
                    }
                }
                if (j === limit - 1 && lastAmbiguous !== -1)
                    end = lastAmbiguous + 1;
            }
        }
        if (end === -1) {
            i++;
            continue;
        }
        ranges.push([i, end]);
        i = Math.max(end, i + 1);
    }
    return ranges;
}
/**
 * Propose slots in the AUTHOR'S text. Run it on the author's original only, never on a rendered copy:
 * several guards depend on which form the author wrote ("reviews" needs a subject before it, "plans to"
 * does too, "examines" does not), so a copy can give a different slot list than the original.
 * align, trace and render all take the slot list found in the original.
 */
export function findSlots(text, rules = RULES) {
    const spans = tokenSpans(text);
    const found = [];
    const quoted = quotedRanges(text);
    for (const rule of rules) {
        for (const original of [0, 1]) {
            if (original === 1 && !rule.shortDetectable)
                continue;
            for (const m of text.matchAll(formRegex(rule.forms[original]))) {
                const start = m.index;
                const end = start + m[0].length;
                if (rule.id.startsWith('intro-') && !atSentenceStart(text, start))
                    continue;
                // A rejected match still blocks shorter matches inside it.
                const guard = GUARDS[rule.id];
                const rejected = touchesLocked(text, spans, start, end) ||
                    glued(text, start, end) ||
                    quoted.some(([qs, qe]) => start < qe && qs < end) ||
                    (guard !== undefined && !guard(swapContext(text, spans, start, end, original)));
                found.push({ start, end, rule, original, rejected });
            }
        }
    }
    // Longest match wins an overlap; ties go to the earlier start.
    found.sort((a, b) => b.end - b.start - (a.end - a.start) || a.start - b.start);
    const kept = [];
    for (const c of found) {
        if (!kept.some((k) => c.start < k.end && k.start < c.end))
            kept.push(c);
    }
    for (let i = kept.length - 1; i >= 0; i--) {
        if (kept[i].rejected)
            kept.splice(i, 1);
    }
    kept.sort((a, b) => a.start - b.start);
    // Content-word slots alternate between two families in document order (decided 13 Dec 2026), so
    // one biased channel can set aside only half of the content marks. Everything downstream (codewords,
    // odds, align, trace) reads the family from the slot, so this is the only place that splits.
    let contentSlots = 0;
    return kept.map((c, id) => {
        const first = text[c.start];
        const family = c.rule.family === CONTENT_FAMILY ? CONTENT_HALVES[contentSlots++ % 2] : c.rule.family;
        return {
            id,
            start: c.start,
            end: c.end,
            family,
            forms: c.rule.forms,
            original: c.original,
            capitalised: first !== first.toLowerCase(),
        };
    });
}
