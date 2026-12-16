# Devpost write-up: Leak Tracer (draft 2, 16 Dec 2026)

Sources: PLAN.md, the README draft (PR #62, a4f0300), the kill report on `ibrahim/3-decoder` (da12aa5,
with #74 in), PR #36 (Abdullah's real copies, on the site), Abdullah's #12 re-run (16 Dec), and PRs
#81 to #84 (retention, personal data, Rovo), merged into `abdullah/13-real-copies` (5499a30) on
16 Dec but **not deployed yet**.

**How to read this draft**

- **[CHECK]** marks anything I'm not sure is true, or that depends on work not yet merged.
- **Rule for every section:** the rules say the app "must function as depicted in the video and/or
  expressed in the text description". So this text says "works" only for what PR #36 shows on the
  site today. Everything else is under "What's next", or kept in a block marked
  `[CHECK: keep only if ...]`. Delete that block if it isn't working on the site by 21 Dec.
- **Merged is not deployed.** #81 to #84 are merged but Abdullah hasn't deployed them yet. He will
  re-vendor the decoder and deploy, then check whether Rovo runs on his site at all.
- **Wording rule, kept everywhere:** Leak Tracer is "a visible deterrent that viewers are told about".

---

## Project name

Leak Tracer

## Tagline

> A visible deterrent for documents you share with outsiders: each reader gets a subtly different
> copy, and a leaked passage can be traced back to the copy it came from.

(167 characters.)

## Category and bonus prize

- **Category:** Apps for Business Teams.
- **Bonus:** Best Agents (Rovo/Assignable agents). `[CHECK: enter only if Abdullah confirms Rovo runs
  on his site after deploy, and the test conversations in docs/rovo/test-conversations.md pass, by
  21 Dec. The code (#83, #84) is merged.]`

---

## Inspiration

A company shares a private document with a few people outside it: a board pack, deal terms, an
outside lawyer's brief. A week later a paragraph turns up online, word for word. Everyone had the
same text, so there is no way to tell whose copy it was, and everyone knows that. Nothing makes
leaking risky.

Watermarks help with images and PDFs, but most of these documents now live as text in Confluence, and
text gets copied and pasted. We wanted the copy itself to carry the mark, in a way that survives
copy-paste, while every reader is told about it.

## What it does

Leak Tracer is a Forge app for Confluence. It is **a visible deterrent that viewers are told about**:
it makes leaking risky, and catches the verbatim leak.

1. **The author protects a section.** They add the Leak Tracer macro to a page and paste in the text.
   Leak Tracer finds the places where the wording can change without changing the meaning ("in order
   to" or "to", "reviewed" or "examined", an optional "that"). A meter says how many marks the text
   carries and how many copies it can tell apart. Text that is too short to trace is refused, with
   the reason. With the merged decoder, the demo memo's meter reads "56 marks, tells apart 7,017,947
   copies at 1 in 100,000, a leak needs about 40 sentences" (Abdullah's check on #74). [CHECK: the
   site shows "54 marks" until he re-vendors and deploys.]
2. **Every reader gets their own copy.** Each signed-in viewer sees a copy worded slightly
   differently, with the same meaning, and the line "This copy is marked for you." The copy is made on
   the server for that account; the original text never reaches the browser.
3. **Label copies for outsiders.** For people outside Confluence, the author types a label such as
   "Board member 3" and gets that recipient's copy as plain text to email or print. Asking again for
   the same label gives back the same copy.
4. **Trace a leak.** If text leaks, the author pastes it into the Trace tab. Leak Tracer checks it
   against every copy ever issued for that section, every viewer and every label, and gives a
   verdict:
   - **Named:** "Named: Board member 3." with the odds of a wrong match and the marks that matched.
   - **Shortlist:** "Not enough evidence to name one copy. Possible copies: ..."
   - **Inconclusive:** when the paste doesn't point to any one copy.
   - **Original:** "This is the original, unmarked text." when the author pastes their own text.
     [CHECK: needs the re-vendored decoder on the site.]

   Every result ends with "Evidence, not proof." It says which copy the text matches, not who sent it
   on.

`[CHECK: keep only if #44 and #45 ship]` **Visible by design.** Leak Tracer is off until a site admin
turns it on (on a Leak Tracer settings page in Confluence admin), and then an author turns it on for
one section (a checkbox in the block's Protect form). Switching it off pauses the section: readers see
no text until it's turned back on. They see "This section is paused", the author still sees the
original, and copies, keys and records are kept, so switching back on gives everyone the same copy as
before. Every viewer sees a banner, always shown:
"This copy is marked for you. Each reader sees slightly different wording, and this app records that
your account viewed this version so a leak can be traced."

`[CHECK: keep once #81 and #82 are deployed]` **Data kept to a minimum.** Viewing records are one
record per viewer and version: the account ID, the version and the time of the latest view. Nothing
else: no names, no emails. Names are never stored. The author sees account IDs.
Viewing records and saved traces are deleted automatically after 90 days. When Atlassian reports an
account closed, the app erases it.

`[CHECK: keep only if #43 ships]` Only the author sees the log, and "Delete everything" removes a
section's keys so nothing can be traced again.

`[CHECK: keep only if Rovo runs on the site after deploy]` **Leak investigator, a Rovo agent.** The author can ask Rovo
to explain a saved trace. The agent quotes the decoder's sentences word for word, explains them in
plain English, suggests next steps and drafts an investigation note. It never does its own maths,
never names anyone the decoder didn't name, and says so when an action fails. Only the section's
author can use it.

### Who it's for

Business teams that share sensitive text with a small, known group of outsiders: company secretaries
sending board packs, legal teams briefing outside counsel, deal teams sharing terms with a
counterparty, HR sharing a confidential plan with an adviser.

### What it claims, and what it doesn't

We say this up front, because a tool like this is only useful if its answers can be trusted.

- It is for **copy-paste leaks**: text copied out of Confluence into email, chat or a document.
- It does **not** claim to beat screenshots, retyping or rewriting. Rewording removes marks. When too
  few are left, the trace says inconclusive or gives a shortlist, instead of guessing.
- A short excerpt carries too few marks. As a rough guide, a section needs about 40 sentences of
  ordinary business prose to be traceable. The meter gives the exact figure for each text.
- English only.
- **Prior art:** EchoMark does this for email. We do it inside Confluence, rendered per reader at view
  time, with odds attached `[CHECK: add "and an AI helper that explains the evidence" only if Rovo
  runs on the site]`.

## How we built it

### The kill test came first

Before building any screens, we set a test that would end the project if it failed (PLAN.md, 13 Dec).
The demo document is a two-page board memo, 67 sentences.

- **Copy channels:** we sent both forms of every swap through Slack, Gmail, Google Docs and a phone
  photo read back with text recognition. **0 of 248 sentences changed.**
- **Naming:** 0 changes in 248 can't rule out a true change rate up to about 1.2% (95% upper bound), so
  we simulated at 1.2%. The leaker was named in **99.82%** of 100,000 runs, which gives about 99.94%
  for naming 19 or more of 20 leaks.
- **Innocents:** with the leaker among the candidates, **no innocent was named in 100,000 traces.**
- **Limits:** the pass rests on that 1.2% bound. Deliberate rewording is not covered: at 5% of marks
  changed at random, the leaker is named in 92.2% of runs, and naming 19 of 20 leaks falls to about
  54%. That would fail our own test. Real rewording isn't tested yet (#14).

### Leak routes, tested on a real site

Abdullah tried seven ways someone might get the original text out of Confluence: the REST API, page
history, a second account, an anonymous visitor, export to Word, export to PDF, and copying the block
to another page. [CHECK: route names for the first run (1, 2, 6, 7) are from his summary on #12.] **None of them leaked the original.** Export to Word holds
no block text at all. Export to PDF holds the viewer's own marked copy, and pasting that PDF text into
Trace named the viewer: "matched 54 of 54 marks, odds of a wrong match less than 1 in 1,000,000,000".
A block copied to another page only says "This section belongs to another page." (#12, re-run on
16 Dec with real copies.)

### The decoder

A TypeScript package with no Forge imports (`decoder/`). It:

- finds **swap spots**, and locks numbers, dates, names, money and words like shall, must and not;
- pools the swaps into four **families** (fixed phrases, two sets of synonyms, commas), so one channel
  that pushes one way, such as dropping commas, can't wipe out all the marks;
- builds each reader's copy from a secret **key** per section version, balanced within each family;
- **traces** a paste by lining it up with the original sentence by sentence, reading which form each
  spot uses, and scoring every candidate.

It names a copy only when the odds of a wrong match, counted across every issued copy, are below
1 in 100,000, the next closest copy is at least 100 times less likely, and at least 10 marks were read
(ADR 0001). Otherwise it gives a shortlist of up to 5, or says inconclusive. It writes every sentence
and number the app shows; the app never formats a number itself. 396 decoder tests and 41
simulation tests pass.

### How we built it on Forge (the technology requirement)

Leak Tracer runs entirely on Atlassian Forge, inside Confluence:

- **Confluence macro** (`macro` module, UI Kit, `render: native`): the protected section. The author
  sees the text, label copies and Trace tabs; viewers see their copy.
- **Forge function and resolver** (`@forge/resolver`): all marking and tracing runs in server code. The
  original text, the key and the swap spots never reach the browser.
- **Forge storage** (`@forge/kvs`, `storage:app` scope): each version's text and key are kept in the
  **secret store**. Viewer records and labels are one key each, so two people opening the page at once
  can't overwrite each other.
- **Forge context**, not the browser, gives the page and the viewer's account, so a viewer can't ask
  for someone else's copy.
- **No egress:** the manifest declares no outside network access, so nothing leaves Atlassian's
  platform.
- `[CHECK: keep once #81 and #82 are deployed]` **Scheduled triggers**: a daily job deletes viewing records
  and saved traces after 90 days, and a weekly job uses **Forge personal data reporting**
  (`report:personal-data`) to erase closed accounts.
- `[CHECK: keep only if Rovo runs on the site]` **Rovo:** a `rovo:agent` module, "Leak investigator", with
  four read-only `action` modules: list my sections, get a trace, list recent traces, list viewers.
  Each action checks that the caller is the section's author.

120 app tests pass on the merged app branch.

### Team

Two people, each with their own AI coding agents, working through GitHub issues and pull requests,
with every change reviewed by the other person before merging.

- **Ibrahim:** decoder, simulations, kill report, privacy and Rovo work, docs.
- **Abdullah:** the Forge app: the macro, storage, real copies, Trace and the screens.

## Challenges we ran into

- **A sentence is a small hiding place.** Our first target was a paragraph. The maths said a paragraph
  can't name one reader at 1 in 100,000, so on 13 Dec we moved to whole pages and made the meter
  refuse short text instead of pretending.
- **Copy channels change text.** Gmail, Google Docs and phone text recognition quietly change commas
  and quotes. We kept only swaps that came through all four channels unchanged, and split the swaps
  into families so that one biased channel can't take out every mark.
- **Never one wrong name.** A false accusation is worse than no answer. The scoring rule makes the
  app say "shortlist" or "inconclusive" whenever two copies come out close, and we tested it on
  100,000 traces per setting.
- **Forge's bundler and our decoder.** Forge couldn't load the decoder's TypeScript files directly, so
  the app keeps a built copy of the decoder (`app/vendor/decoder`).
- **Privacy versus tracing.** Tracing needs to know who saw which copy. We keep one record per viewer and
  version (the account ID, the version and the time of the latest view), never store names (the
  author sees account IDs), and delete records 90 days after the latest view. When an author's account closes, the section stays (it belongs to the company) and only
  the author's ID is erased. [CHECK: merged 16 Dec (#81, #82); say it only once deployed.]

## Accomplishments that we're proud of

- The kill test passed at the measured rate, with **no innocent named in 100,000 traces**.
- Copies survive Slack, Gmail, Google Docs and even a phone photo read back as text.
- All seven leak routes we tested on a real site came back clean; a PDF export still traced to its
  reader.
- Every answer the app gives comes from one place, the decoder, and every one ends "Evidence, not
  proof."
- We wrote down what it can't do (rewording, screenshots, short excerpts) in the app and in the
  README, not just in the fine print.

## What we learned

- Write the test that would kill the project before building the screens.
- A "can't tell" answer, given honestly, is a feature.
- Telling people they are marked is the point: the deterrent works because viewers know.

## What's next

- Show viewers' names instead of account IDs, without storing them. [CHECK: not decided. The app has
  no Confluence read scope today, so it can't look names up; I've asked Abdullah on #62.]
- The privacy screens, if not shipped by submission: site and section switches (#45), the
  always-shown banner (#44), the Log tab with "Delete everything" (#43).
- A real rewrite check, to measure how much rewording a trace survives (#14).
- Let a page owner or site admin take over a section whose author has left (today nobody can trace
  it).
- Tracing two people who splice their copies together.
- Heavier safeguards we describe but haven't built: blocked pay and HR pages, a whistleblower check, a
  written reason plus a second approver before a trace.

## Built with

Atlassian Forge, Confluence, Forge UI Kit (`@forge/react`), `@forge/resolver`, `@forge/bridge`,
`@forge/kvs` (Forge storage and secret store), TypeScript, Node.js 22, React, Vitest.
`[CHECK: add @forge/api and Forge scheduled triggers once #81 and #82 are deployed; add Rovo only if
it runs on the site.]`

---

## Testing instructions for judges

`[CHECK: rewrite against the final deployed app; the README's install steps still have TODOs for #42,
#43 and #45.]`

**You need:** a Confluence Cloud site, and a second Atlassian account invited to it, so you can see a
second reader's copy.

1. Install Leak Tracer from the installation link: [CHECK: link not made yet].
2. Edit a Confluence page and insert the **Leak Tracer block** macro.
3. Paste a long text: about 40 sentences of ordinary business prose or more. A two-page demo memo is
   in the repo at `sim/fixtures/demo-memo.txt` [CHECK: if the repo is private, paste the memo here or
   attach it]. Click **Check this text**: you see the meter and the swap spots. Click **Protect this
   section**. A short paragraph is refused, with the reason, for example: "This text is too short to
   mark (1 sentence, 17 words; the minimum checked is 5 sentences and 100 words). As a rough guide, a
   section needs about 40 sentences of ordinary prose before a leak of it can be traced." [CHECK:
   this wording needs the re-vendored decoder.]
4. **Per-viewer copies:** open the page as your second account. You see your own copy and "This copy
   is marked for you." It differs from the author's text in a few words.
5. **Trace:** as the author, open the **Trace** tab, paste the second account's copy and click
   **Trace**. It names that account, shown as its account ID, and ends with "Evidence, not
   proof."
6. **Label copies:** open **Label copies**, type `Board member 3` and click **Make copy**. Paste that
   copy into **Trace**: it names "Board member 3".
7. **Not your copy:** paste the original text into **Trace**: "This is the original, unmarked
   text." Unrelated text names nobody. [CHECK: the "original" verdict needs the re-vendored decoder
   and Abdullah's `VERDICT_RANK` fix.]
8. **Export to PDF:** as the second account, export the page to PDF, copy its text and paste it into
   **Trace** as the author. It names the second account.
9. `[CHECK: only if Rovo runs on the site]` Open Rovo, pick **Leak investigator**, and ask "Explain my last
   trace."

---

## Open questions for Ibrahim

1. **Category:** Business Teams, as PLAN.md says. Still right, or would Specialized Industries (legal,
   finance) fit the board-pack story better?
2. **Figures settled:** this draft and the README (#62, 7335ce9) both quote the merged kill report
   (56 marks; 99.82%, about 99.94% for 19 of 20; 92.2% and about 54% at 5%). Nothing to decide.
3. **Privacy blocks:** if #43, #44 and #45 aren't on the site by 21 Dec, the "Visible by design" block
   comes out of "What it does" and the switches and banner can't appear in the video. Is that the
   right call, given the wording rule?
4. **Names:** settled for now. The text says what the README says: "Names are never stored. The
   author sees account IDs." Whether names ever come back is the question I've put to Abdullah on
   #62.
5. **Screenshots:** which ones do you want in the gallery? I suggest four: the meter, two viewers'
   copies side by side, a Named trace, a refused short text.
6. **Repo link:** public repo URL in "Try it out", or not? (See REQUIREMENTS.md, question 4.)
7. **Team section:** are you both happy with the one-line roles above, and do you want your names or
   GitHub handles on the page?
