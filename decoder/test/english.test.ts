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

describe('texts with no way to tell the language: all capitals and tables', () => {
  const allCapsDisclaimer = `LIMITATION OF LIABILITY. TO THE MAXIMUM EXTENT PERMITTED BY LAW, NEITHER PARTY SHALL BE LIABLE FOR ANY INDIRECT, INCIDENTAL OR CONSEQUENTIAL DAMAGES. THE TOTAL LIABILITY OF EACH PARTY SHALL NOT EXCEED THE FEES PAID IN THE TWELVE MONTHS BEFORE THE CLAIM. THIS CLAUSE SURVIVES TERMINATION. NOTHING IN THIS CLAUSE LIMITS LIABILITY FOR FRAUD OR DEATH.`;
  const allCapsMemo = `PRIVATE AND CONFIDENTIAL. BOARD MEMORANDUM. THE COMPANY REQUESTS AUTHORITY TO SUBMIT A REVISED OFFER. WE BELIEVE THAT THE VALUATION REFLECTS THE COST OF NEW EQUIPMENT. THE SELLER HAS ASKED FOR A RESPONSE BY FRIDAY. THE MAIN RISKS ARE CUSTOMER CONCENTRATION AND AGING EQUIPMENT.`;
  const allCapsFrench = other.french!.toUpperCase();
  const rows = [
    'Alex Smith Analyst 01/03/2024 B2', 'Jordan Lee Associate 15/06/2023 C1', 'Sam Patel Manager 09/01/2021 D1',
    'Riya Shah Director 12/11/2019 E2', 'Chris Wong Analyst 04/04/2024 B2', 'Taylor Kim Associate 22/08/2022 C1',
    'Morgan Fox Manager 30/09/2020 D2', 'Dana Ruiz Analyst 11/02/2022 B1', 'Kim Novak Director 03/03/2018 E1',
  ];
  const table = ['Name Role Start date Salary band', ...rows, ...rows, ...rows].join('. ') + '.';
  const pipes = '| Metric | Q1 | Q2 | Q3 | Q4 |\n' + Array.from({ length: 12 }, (_, i) => `| Region ${i} North South East | ${10 + i} | ${11 + i} | ${12 + i} | ${13 + i} |`).join('\n');

  it('judges all-caps English as English by counting the capitals words without case', () => {
    for (const t of [allCapsDisclaimer, allCapsMemo, english['all-caps headings with short lines']!]) {
      expect(looksEnglish(t)).toBe(true);
    }
  });

  it('still refuses all-caps French, German and Spanish as not English', () => {
    for (const t of [allCapsFrench, other.german!.toUpperCase(), other.spanish!.toUpperCase()]) {
      expect(looksEnglish(t)).toBe(false);
    }
    const long = `${allCapsFrench} ${allCapsFrench}`;
    expect(capacity(long, findSlots(long), 5).refused).toMatch(/does not look like English/);
  });

  it('does not call a table, or a text too thin to judge, "not English"', () => {
    expect(englishShare(table)).toBe(0);
    for (const t of [table, pipes, 'Name Role Start date Salary band\nAlex Smith Analyst B2\nJordan Lee Associate C1']) {
      expect(looksEnglish(t)).toBe(true);
    }
  });

  it('gives the slot-based reason for all-caps English and for a table', () => {
    const cases = [`${allCapsDisclaimer} ${allCapsDisclaimer}`, Array(4).fill(allCapsMemo).join(' '), table, pipes.replace(/ \|(?=\n|$)/g, ". |")];
    for (const t of cases) {
      const r = capacity(t, findSlots(t), 5);
      expect(r.refused, t.slice(0, 30)).not.toBeNull();
      expect(r.refused, t.slice(0, 30)).not.toMatch(/English|too short/);
      expect(r.refused).toMatch(/readable marks|fewer than 4 slots|Too few marks/);
    }
  });

  it('still refuses text in another script, which has plenty of words and no English', () => {
    expect(looksEnglish(other.russian!)).toBe(false);
    expect(looksEnglish(other.arabic!)).toBe(false);
  });

  it('gives the slot-based reason for a table of names with particles ("Da Silva", "De La Torre"), "door" and "men\'s"', () => {
    const people = [
      'Ana Da Silva Analyst 01/03/2024 B2', 'Jean Le Roux Associate 15/06/2023 C1', 'Piet Van Dijk Manager 09/01/2021 D1',
      'José De La Torre Director 12/11/2019 E2', 'Maria Dos Santos Analyst 04/04/2024 B2', 'Luca Del Monte Associate 22/08/2022 C1',
      'Hans Von Berg Manager 30/09/2020 D2', 'Eric Du Pont Analyst 11/02/2022 B1', 'Lena Van Der Meer Director 03/03/2018 E1',
    ];
    const particles = ['Name Role Start date Salary band', ...people, ...people, ...people].join('. ') + '.';
    const regions = ['U.S. East', 'U.S. West', 'U.K. North', 'U.K. South', 'São Paulo', 'Los Angeles', 'La Paz', 'Den Haag', 'Rio de Janeiro', 'U.S. Central', 'U.K. Midlands', 'Las Vegas'];
    const pipeRegions = '| Region | Q1 | Q2 | Q3 | Q4 |\n' + regions.map((r, i) => `| ${r} | ${10 + i} | ${11 + i} | ${12 + i} | ${13 + i} |`).join('.\n') + '.';
    const cases = { particles, pipeRegions: `${pipeRegions}\n${pipeRegions}\n${pipeRegions}`, staffTable: reviewEnglish.staffTable!.split('\n').join('. ') + '.', purchaseList: reviewEnglish.purchaseList! };
    for (const [name, t] of Object.entries(cases)) {
      expect(looksEnglish(t), name).toBe(true);
      const r = capacity(t, findSlots(t), 5);
      expect(r.refused, name).not.toBeNull();
      expect(r.refused, name).not.toMatch(/English|too short/);
      expect(r.refused, name).toMatch(/readable marks|fewer than 4 slots|Too few marks/);
    }
  });

  it('does not call a YAML block with a web address "not English"', () => {
    const yaml = ['server:', '  host: api.example.com', '  port: 8080', 'logging:', '  level: info', 'database:', '  url: postgres://db.example.com:5432/app', 'features:', '  tracing: true'].join('\n');
    expect(looksEnglish(yaml)).toBe(true);
  });

  it('refuses the reviewer\'s 15 foreign texts in capitals', () => {
    for (const [name, t] of Object.entries(reviewOther)) {
      const twice = `${t}\n\n${t}`;
      expect(looksEnglish(twice.toUpperCase()), `${name} CAPS`).toBe(false);
    }
  });

  it('passes the reviewer\'s English in capitals', () => {
    for (const name of ['usMemo', 'possessives', 'legal', 'informalEmail']) {
      expect(looksEnglish(`${reviewEnglish[name]}\n\n${reviewEnglish[name]}`.toUpperCase()), name).toBe(true);
    }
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

describe('lowercase English lists: "not English" only on real foreign evidence (review round 2, #33)', () => {
  const yaml = Array(6)
    .fill('server:\n  host: api.example.com\n  port: 8443\n  timeout: 30s\n  retries: 5\ndatabase:\n  user: admin\n  pool: 20\n  replica: true\nlogging:\n  level: info\n  format: json.')
    .join('\n');
  const twice = (t: string) => `${t}\n\n${t}`;

  it('gives a catalogue, a shopping list, tags and a YAML file the slot-based reason, not "not English"', () => {
    const cases: Record<string, string> = { yaml };
    for (const [name, t] of Object.entries(round2Lists)) cases[name] = twice(t);
    for (const [name, t] of Object.entries(cases)) {
      expect(looksEnglish(t), name).toBe(true);
      const r = capacity(t, findSlots(t), 5);
      expect(r.refused, name).not.toBeNull();
      expect(r.refused, name).not.toMatch(/English/);
    }
  });

  it('still refuses casual and natural text in other languages in capitals', () => {
    for (const [name, t] of Object.entries(round2Other)) {
      // at two copies; from three copies the all-caps Spanish KPI block has 30 single-letter unit words ("M", "X")
      // and is judged on those, as before this change ("unknown", no slots)
      expect(looksEnglish(twice(t).toUpperCase()), name).toBe(false);
    }
  });

  it('says "unknown", not "not English", for a language with no listed words and no special letters', () => {
    // Turkish written without its own letters: no evidence either way; it has no slots, so capacity still refuses it
    const plainTurkish = round2Other.turkish!.replace(/ş/g, 's').replace(/ğ/g, 'g').replace(/ı/g, 'i').replace(/ç/g, 'c').replace(/ö/g, 'o').replace(/ü/g, 'u').replace(/Ü/g, 'U');
    const long = twice(twice(plainTurkish));
    expect(foreignShare(long)).toBe(0);
    expect(looksEnglish(long)).toBe(true);
    expect(findSlots(long)).toHaveLength(0);
    expect(capacity(long, findSlots(long), 5).refused).toMatch(/readable marks/);
    // with its letters, Turkish is refused as not English
    expect(looksEnglish(twice(twice(round2Other.turkish!)))).toBe(false);
  });
});
