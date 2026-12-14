import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { capacity, ENGLISH_BAR, englishShare, foreignShare, looksEnglish } from '../src/capacity.js';
import { findSlots } from '../src/slots.js';
import { english, other } from './language-samples.js';
import { reviewEnglish, reviewOther } from './review-samples.js';
import { round2English, round2Lists, round2Other } from './review2-samples.js';

const memo = readFileSync(new URL('../../sim/fixtures/demo-memo.txt', import.meta.url), 'utf8');
const kpi = english['finance KPI text, numbers heavy']!;
const tablesOnly = new Set(['staffTable', 'purchaseList', 'titlesTable', 'kpi', 'initials']);
const boardPack = `${memo}\n\n${kpi}\n\n${kpi}\n\n${kpi}`;

describe('the English check', () => {
  it('passes every ordinary English sample, with room to spare', () => {
    for (const [name, text] of Object.entries(english)) {
      expect(looksEnglish(text), `${name}: ${englishShare(text).toFixed(3)}`).toBe(true);
    }
    expect(looksEnglish(memo), `demo: ${englishShare(memo).toFixed(3)}`).toBe(true);
  });

  it('passes the demo document with 240 words of KPI text added', () => {
    const added = boardPack.slice(memo.length).split(/\s+/).filter(Boolean).length;
    expect(added).toBeGreaterThanOrEqual(240);
    expect(looksEnglish(boardPack), `board pack: ${englishShare(boardPack).toFixed(3)}`).toBe(true);
    const r = capacity(boardPack, findSlots(boardPack), 5);
    expect(r.english).toBe(true);
    expect(r.refused ?? '').not.toMatch(/English/);
  });

  it('refuses every non-English sample', () => {
    for (const [name, text] of Object.entries(other)) {
      expect(looksEnglish(text), `${name}: ${englishShare(text).toFixed(3)}`).toBe(false);
    }
  });

  it('keeps a clear gap: English beats the foreign share by a wide margin, foreign text loses by a wide margin', () => {
    // the rule in looksEnglish is: English share >= bar and English share > foreign share
    const margin = (t: string) => englishShare(t) - foreignShare(t);
    for (const [name, t] of [...Object.entries(english), ['demo', memo], ['board pack', boardPack], ...Object.entries(reviewEnglish)] as [string, string][]) {
      if (tablesOnly.has(name)) continue;
      expect(englishShare(t), name).toBeGreaterThanOrEqual(ENGLISH_BAR + 0.015);
      expect(margin(t), `${name}: ${margin(t).toFixed(3)}`).toBeGreaterThanOrEqual(0.015);
      // ordinary English never looks foreign: its foreign share stays under a quarter of its English share (the reviewer's
      // texts are built to be hard, with lowercase name particles, so only the margin above applies to them)
      if (!(name in reviewEnglish)) expect(foreignShare(t), name).toBeLessThan(englishShare(t) / 4);
    }
    for (const [name, t] of [...Object.entries(other), ...Object.entries(reviewOther)]) {
      expect(margin(t), `${name}: ${margin(t).toFixed(3)}`).toBeLessThan(0.015);
    }
  });

  it('passes the reviewer\'s English: possessives, contractions, U.S./U.K., names with particles, "met", "her", "door", "men"', () => {
    for (const [name, t] of Object.entries(reviewEnglish)) {
      if (tablesOnly.has(name)) {
        // a table or terse figures have no English words to show; it must at least give no foreign evidence
        expect(foreignShare(t), name).toBe(0);
        continue;
      }
      expect(looksEnglish(t), `${name}: ${englishShare(t).toFixed(3)} vs ${foreignShare(t).toFixed(3)}`).toBe(true);
    }
  });

  it('refuses all 15 reviewer texts in other languages, at full length', () => {
    for (const [name, t] of Object.entries(reviewOther)) {
      for (const text of [t, `${t}\n\n${t}`]) {
        expect(looksEnglish(text), name).toBe(false);
      }
      const long = `${t}\n\n${t}`;
      expect(capacity(long, findSlots(long), 5).refused, name).toMatch(/does not look like English|too short/);
    }
  });

  it('does not count possessives, contractions, single letters, address parts or capitalised names as foreign', () => {
    expect(foreignShare("It's Dana's plan; that's what I've said, let's go, we'll see.")).toBe(0);
    expect(foreignShare('The U.S. and U.K. teams, 30 s apart, see api.example.com and a.b@firm.co.uk. Smith v Jones.')).toBe(0);
    expect(foreignShare('Ana Da Silva, José De La Torre and Piet Van Der Meer met her men at the door.')).toBe(0);
    expect(foreignShare("l'approche et d'œuvre")).toBeGreaterThan(0.5);
  });

  it('refuses French, Portuguese, Polish, Czech, Finnish and colloquial Dutch and German as "not English"', () => {
    const names = ['french, colloquial with on', 'portuguese memo', 'polish memo', 'czech memo', 'finnish memo', 'dutch, colloquial', 'german, colloquial'];
    for (const name of names) {
      const long = `${other[name]} ${other[name]}`;
      const r = capacity(long, findSlots(long), 5);
      expect(r.english, name).toBe(false);
      expect(r.refused, name).toMatch(/does not look like English/);
    }
  });

  it('passes the demo memo, and English with a few foreign names and quotes', () => {
    expect(looksEnglish(memo)).toBe(true);
    const mixed = english['English memo with foreign names and a quote']!;
    expect(looksEnglish(mixed), `${englishShare(mixed).toFixed(3)} vs ${foreignShare(mixed).toFixed(3)}`).toBe(true);
    expect(foreignShare(mixed)).toBeGreaterThan(0);
    const r = capacity(`${mixed} ${mixed}`, findSlots(`${mixed} ${mixed}`), 5);
    expect(r.english).toBe(true);
    expect(r.refused ?? '').not.toMatch(/English/);
  });

  it('does not offer a swap inside a French word: "main-d\'oeuvre" text is refused as not English', () => {
    const t = `${other['french, colloquial with on']} ${other['french, colloquial with on']}`;
    expect(capacity(t, findSlots(t), 5).refused).toMatch(/English/);
  });

  it('counts lowercased alphabetic words only: numbers, all-caps words and bullet markers are ignored', () => {
    const base = 'The plan is sound and the team will report to the board that the work is on track.';
    expect(englishShare(`${base} 1 2 3 4 5 6 7 8 9 10 $4.2M 18.4% - - - * * *`)).toBeCloseTo(englishShare(base), 10);
    expect(englishShare(`${base} PROJECT HARBOR STATUS UPDATE CONFIDENTIAL`)).toBeCloseTo(englishShare(base), 10);
    expect(englishShare('')).toBe(0);
    expect(englishShare('123 456 %%%')).toBe(0);
  });

  it('says "too short" for a short text, whatever its language', () => {
    const shortEnglish = 'The team met on Monday. They agreed that the plan is sound.';
    const r = capacity(shortEnglish, findSlots(shortEnglish), 5);
    expect(r.refused).toMatch(/too short/i);
    const shortFrench = 'Le comité a examiné la proposition. Il a trouvé que le plan est solide.';
    const f = capacity(shortFrench, [], 5);
    expect(f.refused).toMatch(/too short/i);
    // a four-sentence opening of the demo is "too short", not "not English"
    const opening = memo.split(/(?<=\.) /).slice(0, 4).join(' ');
    expect(capacity(opening, findSlots(opening), 5).refused).toMatch(/too short/i);
  });

  it('refuses long non-English text as "not English", after the length check', () => {
    const long = other.french!.repeat(2);
    const r = capacity(long, findSlots(long), 5);
    expect(r.english).toBe(false);
    expect(r.refused).toMatch(/English/);
  });
});

describe('the English check, review round 2: casual foreign text, loanwords and English homographs', () => {
  const full = (t: string) => {
    let x = t;
    while (x.split(/\s+/).length < 110) x += `\n\n${t}`;
    return x;
  };

  it('refuses casual and natural Czech, Finnish, Estonian, Portuguese and others as "not English", at full length', () => {
    for (const [name, t] of Object.entries(round2Other)) {
      const long = full(t);
      expect(looksEnglish(long), `${name}: ${englishShare(long).toFixed(3)} vs ${foreignShare(long).toFixed(3)}`).toBe(false);
      expect(looksEnglish(long.toLowerCase()), `${name} lowercase`).toBe(false);
      expect(looksEnglish(long.toUpperCase()), `${name} CAPS`).toBe(false);
      expect(capacity(long, findSlots(long), 5).refused, name).toMatch(/does not look like English/);
    }
  });

  it('refuses Finnish full of "on", Portuguese full of "as" and Czech full of "to", where only shared words score for English', () => {
    for (const name of ['finnishOn', 'estonian', 'portugueseAs', 'czechColloq']) {
      const long = full(round2Other[name]!);
      expect(englishShare(long), name).toBeGreaterThan(0.15);
      expect(looksEnglish(long), name).toBe(false);
    }
  });

  it('passes English with loanwords, PDF ligatures, legal abbreviations and slang', () => {
    for (const [name, t] of Object.entries(round2English)) {
      const long = full(t);
      expect(looksEnglish(long), `${name}: ${englishShare(long).toFixed(3)} vs ${foreignShare(long).toFixed(3)}`).toBe(true);
      // a menu has "açaí": one foreign-letter word in 59, against 4 English words
      expect(foreignShare(long), name).toBeLessThan(englishShare(long) / 2);
    }
  });

  it('finds no foreign evidence in lowercase English lists: a catalogue with "pendant", a shopping list, tags', () => {
    for (const [name, t] of Object.entries(round2Lists)) {
      expect(foreignShare(t), name).toBe(0);
    }
  });

  it('does not count English words, abbreviations or loan phrase parts as foreign', () => {
    const words = 'want pour pendant encore volt vain hem din para nos est dos dir yang tai avant pas déjà über dont après à sus num tem dove lei muss nog af jag vid ska ale nem dan tom proto ole nous';
    for (const w of words.split(' ')) expect(foreignShare(w), w).toBe(0);
  });

  it('counts lowercase words with letters English does not use, but not loanword letters or ligatures', () => {
    for (const w of ['udělá', 'hyväksytty', 'estão', 'straße', 'søknad', 'łatwo', 'yaklaşım', 'ångström']) expect(foreignShare(w), w).toBe(1);
    for (const w of ['café', 'naïve', 'résumé', 'façade', 'fiancée', 'piñata', 'coöperate', 'crème', 'pâté', 'rôle', 'encyclopædia', 'ﬁnance']) {
      expect(foreignShare(w), w).toBe(0);
    }
    // capitalised names never count
    expect(foreignShare('São Paulo, Zürich, Łódź, Škoda and Ålesund')).toBe(0);
  });
});
