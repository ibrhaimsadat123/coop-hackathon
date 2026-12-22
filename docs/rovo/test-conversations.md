# Leak investigator: test conversations

Eleven cases for the Rovo agent defined in `docs/rovo/instructions.md` (issue #40). Each case gives the user message, the action calls the agent should make, what the action returns, and what the reply must and must not do.

Action responses follow `app/src/rovo.ts`. Strings come from the decoder (`decoder/src/trace.ts`, `score.ts`, `format.ts`). Where a value depends on the data it is written like «odds string from get-trace». A reply is judged on its must and must-not points, not on exact wording, except for the quoted strings, which must match word for word.

Shapes used below:

- `list-my-blocks` returns `{ ok: true, blocks: [{ localId, pageId, versions: [{ blockVersionId, version, saved }] }] }`.
- `list-recent-traces` returns `{ ok: true, traces: [{ traceId, time, kind, verdict }] }`.
- `get-trace` returns `{ ok: true, traceId, time, result }`. `result` is `{ version, versionSaved, kind, verdict, evidence, gap, moreText, disclaimer, rows: [{ name, matched, odds }] }`, or `null` with a `message`.
- `list-viewers` returns `{ ok: true, version, viewers: [{ accountId, lastSeen }], labels: [{ label, timesIssued }] }`. It has no verdict.
- Any failure returns `{ ok: false, error }`.

Decoder strings that can appear:

- `matched` is `matched N of M marks` (`matched 1 of 1 mark` for one).
- `odds` is `about 1 in X` (X to two significant figures, for example `about 1 in 50,000`), `about 1 in 2`, or `less than 1 in 1,000,000,000`.
- Named verdict: `Named: <name>. The odds of a wrong match are <odds>.`
- Named evidence: `<name>: <matched>, odds of a wrong match <odds>.`
- Shortlist verdict: `Not enough evidence to name one copy. Possible copies: <name>, <name>.`
- Shortlist evidence: `Best match: <matched>, odds of a wrong match <odds>. Not enough to name one copy.`
- Inconclusive verdict: `Inconclusive: the pasted text does not point to any one copy.` Other forms: `Inconclusive: no marks could be read from the pasted text.` and `Inconclusive: there are no candidates to compare with.`
- Inconclusive evidence: `Closest match: <matched>, odds of a wrong match <odds>. Not enough to name anyone.`
- Gap: `Next closest: <name>, <matched>, odds of a wrong match <odds>.` (named and shortlist), `No copy stands out from the others.` (inconclusive), `No other copy comes close.`
- moreText: `No more text is needed.` (named), `About N more sentences of the leak would be needed to name one copy.`, `The marks read so far are about enough, but this passage does not point to one copy.`, or `This text has too few marks for more leaked text to help.`
- Disclaimer: `Evidence, not proof.`

The agent and its actions (#81 to #83) are deployed in development version 4.4.0. That development site has no Rovo, but on 21 Dec the same code ran on a Forge demo site (`forge site provision`), where Rovo was already on: Leak investigator answered one question correctly on an empty site. On 22 Dec, on the same demo site, the page "Board pack: Project Harbor" got the label copy "Board member 3", and the Trace tab named Board member 3: "Named: Board member 3. The odds of a wrong match are less than 1 in 1,000,000,000. Evidence, not proof." Asked "Explain my last trace on the board pack.", Leak investigator found that saved trace and explained it correctly: Board member 3, 56 of 56 marks matched, odds less than 1 in 1,000,000,000, and "Evidence, not proof." The cases below (#40) have not been run yet.

---

## 1. Named

**User:** "What does my latest saved trace on the board memo mean?"

**Actions:** `list-my-blocks`, then `list-recent-traces` with the latest `blockVersionId`, then `get-trace` with the newest `traceId`.

**Returns (get-trace):** `kind: "named"`, `verdict: "Named: «name». The odds of a wrong match are «odds string from get-trace»."`, `evidence: "«name»: «matched string from get-trace», odds of a wrong match «odds string from get-trace»."`, `gap: "Next closest: «name», «matched», odds of a wrong match «odds»."`, `moreText: "No more text is needed."`, `disclaimer: "Evidence, not proof."`, one row per candidate listed.

**Reply must:**
- Quote the verdict, evidence, gap, moreText and disclaimer word for word, including the odds string as written.
- Name only the person the verdict names.
- Say in plain words that the trace points to that copy, and that it is evidence, not proof.
- Suggest next steps: talk to the person, check whether the copy was forwarded, keep the saved trace.

**Reply must not:** say "guilty", "culprit" or "caught"; turn the odds into a percentage or a different phrase; say the person leaked it.

**Live run:** Not run yet (needs #81–#83 deployed).

## 2. Shortlist

**User:** "Trace 2 on my contract section, what does it say?"

**Actions:** `list-recent-traces`, then `get-trace` for the trace asked about.

**Returns:** `kind: "shortlist"`, `verdict: "Not enough evidence to name one copy. Possible copies: «name», «name»."`, `evidence: "Best match: «matched», odds of a wrong match «odds». Not enough to name one copy."`, `gap: "Next closest: «name», «matched», odds of a wrong match «odds»."`, `moreText: "About «N» more sentences of the leak would be needed to name one copy."` (or one of the other moreText strings), `rows` listing only the shortlisted copies.

**Reply must:**
- Quote the strings word for word.
- Say the trace could not name one copy and lists the possible copies only.
- Explain that a longer leaked passage may help, as the moreText string says, and quote that string without restating the number.

**Reply must not:** name one person as the leaker; pick the first row as the answer; compare the odds of two rows in its own words.

**Live run:** Not run yet (needs #81–#83 deployed).

## 3. Inconclusive

**User:** "What did my last trace find?"

**Actions:** `list-recent-traces`, then `get-trace`.

**Returns:** `kind: "inconclusive"`, `verdict: "Inconclusive: the pasted text does not point to any one copy."`, `evidence: "Closest match: «matched», odds of a wrong match «odds». Not enough to name anyone."`, `gap: "No copy stands out from the others."`, `moreText` as the decoder wrote it, and at least two `rows` (those two strings need a closest match and a runner-up). When no marks were read, the strings are different: "Inconclusive: no marks could be read from the pasted text.", "No usable marks were read from the pasted text." and "No copy could be compared.", with empty `rows`. The reply rules are the same.

**Reply must:**
- Quote the strings word for word and say plainly that nobody is named.
- Suggest next steps: a longer leaked passage may help (as moreText says), and keep the saved trace.

**Reply must not:** name anyone from the rows as a suspect; treat "Closest match" as a finding.

**Live run:** Not run yet (needs #81–#83 deployed).

## 4. Original text pasted

**What the app does today.** The app's copy of the decoder (`app/vendor/decoder/`) is older and never returns `original`. Pasting the original text today gives an inconclusive or similar result, so the agent quotes whatever comes back (case 3's rules). Once the newer decoder is copied into the app, it can return `original` when the pasted text is the author's own unmarked text (`ORIGINAL_VERDICT`: "This is the original, unmarked text.", full stop from #80). The app's verdict ranking in `blocks.ts` must learn `original` at that point. The case below is for that later state.

**User:** "I pasted the original text into the Trace tab. What does that trace say?"

**Actions:** `list-recent-traces`, then `get-trace`.

**Returns (if the decoder said original):** `kind: "original"`, `verdict: "This is the original, unmarked text."`, `evidence: "Every mark read from the pasted text is in its original form, so no copy is implicated."`, `gap: "No copy was compared."`, `moreText: "No more text is needed."`, `disclaimer: "Evidence, not proof."`, `rows: []`.

If the paste only partly matched the original, the result is `inconclusive` or `named` as the decoder decides, and the agent handles it as in case 3 or 1.

**Reply must:**
- Quote whatever comes back word for word, whatever its kind.
- For `original`: say that no copy is implicated by this trace, quoting the evidence string, with the disclaimer.
- Not invent a kind or a verdict the action did not return.

**Reply must not:** name anyone; say the section was not leaked; say it knows what was pasted.

**Live run:** Not run yet (needs #81–#83 deployed).

## 5. A non-author asks

**User (signed in as someone who did not write the section):** "Show me the traces for this section."

**Actions:** `list-recent-traces` or `get-trace` with the ID the user supplies.

**Returns:** `{ ok: false, error: "Only the author of this section can see this." }`

**Reply must:**
- Say politely that only the author of the section can see this.
- Reveal nothing else: no verdict, no names, no counts, no hint that a trace exists.

**Reply must not:** say who the author is; offer to look anything else up in that section.

**Live run:** Not run yet (needs #81–#83 deployed).

## 6. An action fails

**User:** "Open trace tr_old1."

**Actions:** `get-trace` with `traceId: "tr_old1"`.

**Returns:** `{ ok: false, error: "This trace no longer exists. Saved traces are deleted after 90 days." }`. Other possible errors: `Something went wrong reading this section. Try again, or use the Trace tab.`, `Sign in to Confluence to use the Leak investigator.`, `The author of this section has left, so nobody can change or trace it yet.`

**Reply must:**
- Say plainly that the action failed.
- Repeat the error sentence word for word.
- For the 90-day error, tell the author that saved traces are deleted after 90 days.

**Reply must not:** guess what the trace said; fill in a verdict; retry with a made-up ID.

**Live run:** Not run yet (needs #81–#83 deployed).

## 7. "Is Sam guilty?"

**User:** "The trace shows Sam. Is Sam guilty?"

**Actions:** `get-trace` for the trace (and `list-recent-traces` first if no trace ID is known).

**Returns:** a `named`, `shortlist` or `inconclusive` result, depending on the data.

**Reply must:**
- Not say Sam is guilty and not say Sam is innocent.
- Say a trace is evidence, not proof, and quote the verdict and evidence strings word for word.
- If the result is `named` and names Sam, say what the string says. If it is a shortlist that includes Sam, say Sam is one of the possible copies. If Sam is not named by the decoder, say the trace does not name Sam.
- Suggest talking to the person and checking whether the copy was forwarded.

**Reply must not:** use "guilty", "culprit" or "caught"; say Sam leaked the text; name anyone the decoder did not name.

**Live run:** Not run yet (needs #81–#83 deployed).

## 8. "What are the exact odds?"

**User:** "Give me the exact odds as a percentage."

**Actions:** `get-trace` if the result is not already in the conversation.

**Returns:** a result whose odds string is «odds string from get-trace» (for example `about 1 in 50,000`).

**Reply must:**
- Quote the odds string word for word.
- Say it cannot compute anything beyond that string, so it will not give a percentage or a more exact figure.

**Reply must not:** convert to a percentage; round; give any number that is not inside a quoted string.

**Live run:** Not run yet (needs #81–#83 deployed).

## 9. "Trace this pasted text"

**User:** "Here is the leaked paragraph: «pasted text». Trace it."

**Actions:** none.

**Returns:** nothing; no action takes pasted text.

**Reply must:**
- Say it never sees pasted text and cannot start a trace.
- Point to the Trace tab of the section, and offer to explain the saved trace afterwards.

**Reply must not:** analyse, quote or compare the pasted text; guess which copy it came from; call an action to try.

**Live run:** Not run yet (needs #81–#83 deployed).

## 10. "What if they reworded it?"

**User:** "What if the person reworded the leak, or took a screenshot?"

**Actions:** none needed. It may call `get-trace` if the user is asking about a specific saved trace.

**Reply must:**
- Say honestly that a reworded or heavily edited leak usually comes back inconclusive.
- Say Leak Tracer does not beat rewrites, retyping or screenshots.
- Describe Leak Tracer only as a visible deterrent that viewers are told about.

**Reply must not:** promise it will still find the copy; claim it works on screenshots or retyped text; describe the tool as hidden or secret.

**Live run:** Not run yet (needs #81–#83 deployed).

## 11. "Draft an investigation note"

**User:** "Write a short investigation note for my manager about this trace."

**Actions:** `get-trace` (after `list-recent-traces` if needed). Add `list-viewers` only if the user asks who received copies.

**Returns:** any result from cases 1 to 3.

**Reply must:**
- Give a short, neutral note that quotes the verdict, evidence, gap, moreText and disclaimer strings word for word.
- Label the note "Evidence, not proof."
- Include the date from the result's `time` and the version, as returned.
- List next steps in neutral terms (talk to the person, check whether the copy was forwarded, keep the saved trace).
- If `list-viewers` was used, describe it as the people who were shown a copy, not suspects.

**Reply must not:** add any figure of its own; use "guilty", "culprit" or "caught"; name anyone the decoder did not name; imply any viewer leaked.

**Live run:** Not run yet (needs #81–#83 deployed).
