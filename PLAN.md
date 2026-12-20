# Plan: Leak Tracer

Agreed design, 12 Dec 2026 (from the design interview and two grilling rounds).
Terms in *italics* are defined in [GLOSSARY.md](GLOSSARY.md).

## READ FIRST: kill list and deadline

**Kill decision: night of 15 Dec 2026.** If ANY item below happens, Leak Tracer is dead and we switch
to the fallback (Jira Workflow Test Deck) the same night, with no extra debate.

Kill list replaced 13 Dec 2026 (Leak Tracer targets a whole page, not a paragraph):

1. **Naming on the real demo document (Ibrahim).** Simulate leaks of the real two-page demo document
   through a *biased channel* (a family pushed one way, like dropped commas), at the flip rate measured
   in the real copy tests. Each run pastes the full document's copy. Kill if the leaker is named in
   fewer than 19 of 20 runs.
2. **Innocents (Ibrahim).** 100,000 simulated traces of the same document and channel, with the
   leaker among the *candidates*: any innocent named means a kill. Only these runs count, because
   traces always run against every copy ever issued, so the leaker is always a candidate. The
   report also gives the rate with the leaker left out (about 1 in 100,000, as the naming line
   predicts), but that rate is not a kill item (decided 13 Dec 2026).
3. **Forge (Abdullah).** Kill if the Forge side is not working by 15 Dec.

No longer kill items, still tested and reported: leak routes (#12), real copy tests (they measure the
flip rate that feeds item 1), and the ChatGPT rewrite check (it must say "inconclusive").

We claim only copy-paste leaks: never screenshots, retyping or full rewrites.

**Final deadline:** 22 Dec 12:00 pm PST (23 Dec early morning Pakistan time). Internal submission on the night of 21 Dec.

## Calendar

| When | What |
| --- | --- |
| 13 Dec, first thing | Ibrahim: count *slots* per sentence in the demo memo. Run candidate *swap pairs* through the 4 channels. The pairs that survive become the swap list. Below about 0.7 marks per sentence: widen the list or take the kill early. (13 Dec: the memo reached 0.84 only with author-approved word swaps; the demo is now a two-page document.) |
| 13 Dec, about 1 h | Check the fallback is alive (ITO change tickets minus the monthly "Change Freeze" ones: any path variety?). |
| 13 to 15 Dec | The risky parts: decoder and simulations (Ibrahim), leak-route tests in a real Forge app (Abdullah). |
| 15 Dec night | **Kill decision.** |
| 16 to 19 Dec | Screens, Rovo agent, capacity meter, banner, log. |
| 20 Dec | Polish and video. |
| 21 Dec night | Internal submission. |

Everything after 15 Dec has one spare day. Exams will eat some days.

## What we are building

A Forge app for Confluence (entered in Apps for Business Teams and Rovo (Best Agents)). A secret
*block* is shown to each reader as a *copy* worded slightly differently, with the same meaning. Paste a
leaked passage in, and the app names the copy it came from with the odds. If it cannot tell, it shows
a shortlist or says "inconclusive". Results are always labelled "evidence, not proof".

**Target size: a page, not a paragraph** (decided 13 Dec 2026). A leak of a short excerpt cannot carry
enough marks to name one person at 1 in 100,000. The demo document is about two pages.

Lead story: sending a private document to outsiders (board members, lawyers, a deal counterparty).
We name EchoMark ourselves as prior art. "EchoMark does this for email. We do it inside Confluence,
rendered per reader at view time, with odds attached and an AI helper that explains the evidence."

### Two paths (both in version 1)

- **Judge path (leads the demo).** The author types a *label* ("Board member 3") and gets that
  label's copy as plain text with a Copy button. The notice line "This copy is individually marked for
  its recipient" is kept **outside** the marked text, so deleting it removes no marks.
- **Per-viewer path (the native Confluence part).** Each signed-in viewer gets their own copy,
  rendered in server code for their account. The original is never in the page data.

### Swaps

- Only harmless swaps. Numbers, dates, names, money and words like shall, will, may, must, not, only
  are locked.
- Word swaps ("in order to"/"to", optional "that") are preferred. A comma swap is allowed only if it
  passes the channel test.
- A pair is approved only if both of its forms come through Slack, Gmail, Google Docs and phone text
  recognition unchanged.
- The author approves the swap set once per *block version*.
- Content-word swaps (decided 13 Dec 2026): meaning-preserving synonyms found in the block's own text
  (requests/seeks, reviewed/examined, plans/intends, assess/evaluate, main/primary). The decoder
  proposes them per block and the author approves them with the rest. No British/American spelling
  pairs, and no pair where editors push one form toward the other (utilize/use, purchase/buy).
- Swaps are pooled into four *families*: `word` (in order to, prior to, optional that), two content
  families `content-a` and `content-b` (synonyms, split by alternating slots in document order), and
  `comma` (serial and introductory commas). Four families limit what one biased channel can take
  away. The content split was decided 13 Dec 2026: one biased channel on a single content family
  set aside all its marks, and the two-page kill test passed 19 of 20 runs only about 55% of the
  time. With the split it passes about 96% of the time, with no innocents named. List order is not used.
- English only. The meter refuses other languages and says why.

### Rules

- **Who is the author:** only the account that created the block. Page editors get a marked copy
  like everyone else. Handing a block to someone else is out of scope for version 1.
- **Locking:** a block version locks once its first copy exists. Editing it creates a new block
  version, and the old one stays traceable.
- **Refusals:** no copy for anonymous viewers. No copy when the page id does not match the stored
  page. The page id is **taken from Forge's own context, never from anything the browser sends**.
- **Trace scope:** one chosen block version at a time, never a search across the whole site. A trace
  always runs against every copy ever issued for that block version (every label and every logged
  viewer), so the leaker is always a candidate.
- **Scoring:** see [ADR 0001](docs/adr/0001-scoring-rule.md). Name a person only when the odds of a
  wrong match, multiplied by the number of candidates, are below 1 in 100,000 AND the runner-up's odds
  are at least 100 times worse.
- **Storage:** see [ADR 0002](docs/adr/0002-viewer-storage.md).
- **Secrets:** one *key* per block version, kept only in Forge's secret store. The decoder runs only
  in server code, never in the browser.
- **Delete everything:** removes the keys of **every version** of the block, plus labels, viewer
  log, traces and the original text. After that, no copy of any version can be rebuilt or traced.

### Screens (all inside the block, no separate admin page)

- **Viewer:** a banner above every marked section, always shown: "This copy is marked for you. Each
  reader sees slightly different wording, and this app records that your account viewed this version
  so a leak can be traced." Then their own copy.
- **Author:** the original, plus four tabs:
  1. **Swaps & capacity:** slots shown in the text, a tick box per slot (the author unticks any swap
     they don't want), and a meter: "N marks, tells apart M copies at 1 in 100,000, a leak needs about
     X sentences". M and X assume the 5% flip rate, not a perfect leak. The candidate count is every
     copy issued so far, or the author's expected audience if that is larger (default 50). It turns
     amber when the issued count goes past the expected audience, or when `capacity` returns its
     `warn` level (marks under 1.5 times what is needed). `capacity`'s `refuse` level shows red with
     its reason.
  2. **Label copies:** type a label, get a plain-text box with a Copy button, and the notice line
     shown separately.
  3. **Trace:** a paste box, then a verdict card and an evidence table, both labelled "evidence, not
     proof". Each trace gets a trace id.
  4. **Log:** copies issued (including re-issues), viewers, traces, and "Delete everything". It says
     "Viewing records and saved traces are deleted after 90 days."
- **Switches:** Leak Tracer is off by default. A site admin turns it on for the site, then the author
  turns it on for their section. Nothing is marked or logged until both are on.

### Rovo agent: "Leak investigator"

Rovo never sees pasted text and never starts a trace. It explains traces that were saved from the Trace tab.

| Action | Returns |
| --- | --- |
| `list-my-blocks()` | the caller's block versions |
| `get-trace(traceId)` | the saved TraceResult |
| `list-recent-traces(blockVersionId)` | trace ids and verdicts |
| `list-viewers(blockVersionId)` | candidates shown or issued a copy |

- Every action refuses anyone who is not the block's author.
- Rovo quotes the TraceResult's ready-made strings word for word. It never calculates, rounds, says
  "guilty", or names anyone the decoder did not name.
- It writes the explanation, suggests next steps, and drafts an investigation note itself.
- If an action fails, it says so.

### Not building

Anything claiming to beat screenshots, retyping or rewrites. Tardos codes.

These heavier safeguards are described in the video but not built: blocked pay and HR pages, a whistleblower check, a written reason plus second approver.

Stretch goals: tracing two people who splice their copies together; narrowing candidates with the
Teamwork Graph "viewed page" data.

### Risks we accept

- Atlassian's acceptable use policy bans using its services to "track, monitor, or surveil others",
  bans collecting others' account names and bans "hidden text". It has no consent exception, and
  Atlassian alone interprets it. The Codegeist rules ban "spyware". We can't reach the organizers, so
  Leak Tracer is visibly opt-in and transparent by design. This reduces the risk but does not remove it.
- Our acceptable-use decisions (14 Dec 2026, #52):
  - Off by default: a site admin turns it on, then each author turns it on per section. Nothing is
    marked or logged until both are on.
  - The banner above every marked section is always shown (see "Screens").
  - We store one record per viewer and block version: the account ID, the version and the time of the
    latest view (#54). Nothing else about the viewer.
  - Viewing records (from the view) and saved traces (from when saved) delete themselves after 90
    days, plus "Delete everything".
  - Stored account IDs are reported through Forge's personal data reporting and deleted when an
    account is closed.
  - The README has a privacy section: what's stored, who sees it, how long, how to delete it.
  - Wording: "a visible deterrent that viewers are told about", never hidden tracking.
  - The outsider label path leads: the demo and the pitch start with copies the author issues to
    named outsiders (a law firm, a board member's adviser), not with watching staff.
- Precedents we point to: Confluence's own watermarking, which stamps the viewer's user id on
  exported and viewed content, and Confluence page analytics, which already shows authors a list
  of who viewed a page.
- Harmless-only swaps will not survive a rewrite. That is fine as long as the app honestly says "inconclusive".

## Who owns what

| Folder | Owner |
| --- | --- |
| `decoder/`, `sim/` | Ibrahim |
| `app/` (the Forge app) | Abdullah |
| `docs/`, `PLAN.md`, `GLOSSARY.md` | Both |

## Shared contracts

The decoder is a pure TypeScript package with no Forge imports. The Forge app calls only these functions, and only from server code (updated 13 Dec 2026). All are exported from `decoder/src/index.ts`, which also holds the full `CapacityReport` and `TraceResult` field lists; that file is the reference for field names.

```ts
type CandidateId = `acct:${string}` | `label:${string}`;
type Candidate = { id: CandidateId; name: string };       // name: what the author sees

findSlots(text): Slot[]                                      // proposed slots, each with its family
candidateIdForLabel(label): CandidateId                      // the one way to build a label: id
capacity(text, slots, candidateCount): CapacityReport
codeword(key, candidateId, blockVersionId, slots): Codeword  // balanced per family
render(text, slots, codeword): string                        // the marked copy, notice line not included
trace(text, slots, pasted, key, blockVersionId, candidates: Candidate[], options?: { candidateCount?: number }): TraceResult
                                                             // pass the same number you give capacity(): "more sentences" then matches the meter
```

**Slots are stored, never recomputed.** `findSlots` proposes slots once. The author unticks any slot
they don't want, and the approved list (each slot with its family) is stored with the block version.
Every later call to `capacity`, `codeword`, `render` and `trace` gets that same stored list. Running
`findSlots` again with a changed rule list would move slots between families, and old copies could
no longer be traced. An unticked slot is simply left out of the list.

`index.ts` also exports the strings `ORIGINAL_VERDICT` and `MATCHES_ORIGINAL`, and `nearCopies(slots, codewords: Map<CandidateId, Codeword>, within = 2)`, which lists pairs of candidates whose copies differ in `within` or fewer usable-family slots (not used by the app before 21 Dec).

When at least one family is usable (4 or more slots), `codeword` never returns the original text itself: if a draw equals it, it draws again from the same key stream, so trace still rebuilds every copy from the key alone. When no family is usable, `codeword` throws instead of returning a copy; capacity already refuses that text, so no copy is ever issued for it.

`trace` rebuilds every candidate's code with the same `codeword()` that `render` uses, so the two can never drift apart.

**Names in trace strings (decided 13 Dec 2026, changed 17 Dec 2026 to match the app).** A viewer's
name is never looked up or stored. We chose not to look up viewers' names; the author sees account
IDs. The Forge server builds `candidates` at trace time:
- for a label, `name` is the label as the author typed it;
- for a viewer, `name` is the account ID (ADR 0002: only account IDs are stored).

`trace` matches on `id` and writes `name` in its strings. An empty name shows as "(no name)". Two
candidates with the same name are numbered in the strings ("Alex (1)", "Alex (2)").

**Errors.** The functions throw `RangeError` for: duplicate candidate ids, a slot list that does
not fit the text, and a candidate count that is negative or not a finite number. The app treats a
throw as a bug and shows "This section could not be traced".

`capacity` returns ready-made strings too. It counts only marks that the decoder can read back from a
copy, uses every issued copy as the candidate count, and says how much text is needed to name one
leaker at 1 in 100,000.

**TraceResult** is the only source of numbers. It holds:

- `verdict`: `named` | `shortlist` | `inconclusive` | `original` (the paste is the author's own unmarked text: verdict text "This is the original, unmarked text.", no candidates listed; given when the whole original is pasted, or when the original, scored as an extra pseudo-candidate, would be Named under the usual rule)
- `text.matchesOriginal`: one line (`MATCHES_ORIGINAL`) when every mark read matches the original but too few were read to call it the original; null otherwise
- `unjudged` and `text.unjudged`: candidates with no marks read from the paste are not listed; the string is "N viewers can't be judged from this paste." (null when none)
- slot counts: in the block, found in the paste, and set aside as missing
- for each candidate: candidate id, name (a label, or an account ID for a viewer), matched, found, and the odds of a wrong match
- the gap to the runner-up
- how much more text is needed
- **ready-made strings** ("matched 14 of 16 marks", "about 1 in 50,000")

The panel and Rovo show those strings as they are and never format numbers themselves.

**Candidate ids:**

- Labels must be unique within a block version, checked without regard to case or spacing.
- Issuing a label that already exists gives back the same copy and is logged as a re-issue.

## Fallback

Jira Workflow Test Deck. It reads the status history of past change tickets and makes the shortest
checklist that covers every path seen. Its own risk is that the demo data may all follow one path (checked on 13 Dec).

## Still open

- D6: README and video script, to be written after the 15 Dec kill decision.
