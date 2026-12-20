# Devpost write-up: Leak Tracer (draft 5, 20 Dec 2026)

Sources:
- PLAN.md and the README on `main` (0a04a88, 20 Dec), with the README fixes in #97.
- The kill report (`docs/kill-report.md` at 048993b). **Every number in this text is from the kill
  report**, except the 90 days, which is the 14 Dec decision (#52, #54), as in the video script.
- The app on `main` (0a04a88, 20 Dec): #85, #86, #88, #89, #90 (Log tab and Delete everything) and
  #91 (the trace screen in the Trace tab).
- The development site runs `main` as development version 4.4.0 (Abdullah, 20 Dec, #93). He checked
  the four tabs and the Log tab there. It has no Rovo, so the Rovo agent hasn't run on a live site
  yet; the plan is a Forge demo site (#93).
- Abdullah's #12 re-run (16 Dec), and his test of #91 on the site (19 Dec).

**How to use this file**

- Everything between the two `=== PASTE ===` lines goes into Devpost, one heading per Devpost field.
  Remove the `[TODO]` and `[CHECK]` lines first. They are listed again at the end.
- **[TODO]** marks something only the video day can give: a link, a screenshot, a recorded fact.
- **[CHECK]** marks something that depends on the Rovo agent running live. Everything else is on
  `main` and on the site. See "What's left" at the end for what to do if Rovo doesn't run.
- The rules say the app "must function as depicted in the video and/or expressed in the text
  description". So this text says a feature works only if it runs on the site.
- **Wording rule, kept everywhere:** Leak Tracer is "a visible deterrent that viewers are told about".

=== PASTE ===

## Project name

Leak Tracer

## Tagline

A visible deterrent for documents you share with outsiders: each reader gets a subtly different
copy, and a leaked passage can be traced back to the copy it came from.

## Category

Apps for Business Teams, and the Best Agents (Rovo) bonus prize.

## Inspiration

A company shares a private document with a few people outside it: a board pack, deal terms, an
outside lawyer's brief. A week later a paragraph turns up online, word for word. Everyone had the
same text, so there is no way to tell whose copy it was, and everyone knows that. Nothing makes
leaking risky.

Watermarks help with images and PDFs. But most of these documents now live as text in Confluence,
and text gets copied and pasted. We wanted the copy itself to carry the mark, in a way that survives
copy-paste, while every reader is told about it.

## What it does

Leak Tracer is a Forge app for Confluence. It is **a visible deterrent that viewers are told about**.
It makes leaking risky, and it catches the word-for-word leak.

**1. The author protects a section.** They add the Leak Tracer macro to a page and paste in the
text. Leak Tracer finds the places where the wording can change without changing the meaning: "in
order to" or "to", "reviewed" or "examined", an optional "that". Each of these is a swap spot, and
each one carries a mark.

- **Tick boxes:** each swap spot has a tick box. Unticking one keeps the author's own wording there
  in every copy.
- **Meter:** it says how many marks the text carries and how many copies it can tell apart. It
  recounts straight away when a spot is unticked. For our demo memo it reads: "56 marks, tells apart
  7,017,947 copies at 1 in 100,000, a leak needs about 40 sentences".
- **Too short:** text that is too short to trace is refused, with the reason. If too few spots stay
  ticked, Protect is turned off.

**2. It is off until people choose to turn it on.**

- A site admin first turns Leak Tracer on for the site, on its settings page in Confluence admin.
- Then the author turns it on for one section, with a tick box in the Protect form or the switch at
  the top of the Text tab.
- Turning either switch off pauses the section. Readers see "This section is paused" and no text,
  and the author still sees the original. Copies, keys and records are kept, so turning it back on
  gives everyone the same copy as before.

**3. Every reader gets their own copy, and is told so.** Each signed-in viewer sees a copy worded
slightly differently, with the same meaning. A banner above the section is always shown and can't be
hidden: "This copy is marked for you. Each reader sees slightly different wording, and this app
records that your account viewed this version so a leak can be traced." The copy is made in server
code for that account, and the original text never reaches the browser.

**4. Label copies for outsiders.** For people outside Confluence, the author types a label such as
"Board member 3" and gets that recipient's copy as plain text to email or print.

- A **Copy** button copies only the marked text. The notice line is shown apart from it, so it
  doesn't end up in the email by mistake.
- Asking again for the same label gives back the same copy.

**5. Trace a leak.** If text leaks, the author pastes it into the trace screen in the Trace tab.
Leak Tracer checks it against every copy ever issued for that section, to every viewer and every
label. The screen shows the real steps of the check as it runs, then one of four verdicts:

- **Named:** "Named: Board member 3. The odds of a wrong match are …", with the decoder's own odds.
- **Shortlist:** "Not enough evidence to name one copy. Possible copies: …"
- **Inconclusive:** the paste doesn't point to any one copy.
- **Original:** "This is the original, unmarked text." The paste is the author's own text.

Under the verdict, **How we know** lists the decoder's evidence and, for each copy, the marks that
matched and the odds of a wrong match. Every result ends with "Evidence, not proof." A result says
which copy the text matches, not who sent it on.

**6. The author's Log tab.**
- **What it shows:** only the author sees the Log. It lists every label copy and each time it was
  handed out, every viewer by account ID with the version and their latest view, and every saved
  trace. It also says "Viewing records and saved traces are deleted after 90 days."
- **Delete everything:** this button asks first. It then removes the keys of every version first,
  then the original text, swap spots, labels, viewing records and saved traces.
- **What's kept:** only a bare record of the page, the author and when it was deleted, so the
  section keeps its author.
- **After deleting:** the section says "You deleted everything in this section on …. Paste a text to
  protect it again." No copy of any version can be traced any more. There is no undo.

**7. Data kept to a minimum.**
- **Viewing records:** one per viewer and version: the account ID, the version and the time of the
  latest view. Nothing else: no names, no emails.
- **No names:** we chose not to look up viewers' names, so the author sees account IDs.
- **Original text and keys:** they stay in Forge's secret store.
- **Unticked swap spots:** kept only as a SHA-256 hash of the nearby words, never the words
  themselves.
- **Deleted after 90 days:** viewing records are deleted 90 days after the latest view, and saved traces
  90 days after they were saved.
- **Closed accounts:** when Atlassian reports an account closed, the app erases it.

**8. Leak investigator, a Rovo agent.** The author can ask Rovo to explain a saved trace.
`[CHECK: the two bullets below describe the agent working. Keep them as written only once it has run
on the demo site and the #40 conversations pass. If not, replace them with: "Built and unit-tested,
but not yet run on a live site: our development site doesn't have Rovo."]`
- **What it does:** it quotes the decoder's sentences word for word, explains them in plain English,
  suggests next steps and drafts an investigation note.
- **What it won't do:** it never does its own maths and never names anyone the decoder didn't name.
  It says so when an action fails, and only the section's author can use it.

**Who it's for:** business teams that share sensitive text with a small, known group of outsiders.
For example: company secretaries sending board packs, legal teams briefing outside counsel, deal teams
sharing terms with a counterparty, or HR sharing a confidential plan with an adviser.

**What it claims, and what it doesn't.** A tool like this is only useful if its answers can be
trusted, so we say this up front.

- It is for **copy-paste leaks**: text copied out of Confluence into email, chat or a document.
- It does **not** claim to beat screenshots, retyping or rewriting. Rewording removes marks. When too
  few are left, the trace gives a shortlist or says inconclusive, instead of guessing.
- A short excerpt carries too few marks. As a rough guide, a section needs about 40 sentences of
  ordinary business prose to be traceable. The meter gives the exact figure for each text.
- English only.
- **Known gap:** whoever protects an empty block first becomes its author.
  - **How it happens:** after the macro is added to a page, the block stays empty until someone
    protects it. Until then, any signed-in person who opens the page can protect it first. They then
    become its author: only they can trace it, see its Log and turn it on or off. The switches don't
    change this.
  - **What to do until it's fixed:** protect the section straight after adding the macro, and check
    that it says "You are the author."
- **Known gap:** a section whose author has left can't be traced. Nobody else can take it over yet.
- **Prior art:** EchoMark does this for email. We do it inside Confluence, with each reader's copy
  made at view time and odds attached.

## How we built it

**The kill test came first.** Before building any screens, we wrote a test that would end the
project if it failed (13 Dec). The demo document is a two-page board memo, 67 sentences long.

- **Copy channels:** we sent both forms of every swap through Slack, Gmail, Google Docs and a phone
  photo read back with text recognition. **0 of 248 sentences changed.**
- **Naming:** 0 changes in 248 can't rule out a true change rate of up to about 1.2% (95% upper
  bound), so we simulated at 1.2%. The leaker was named in **99.82%** of 100,000 runs. That's about
  99.94% for naming 19 or more of 20 leaks.
- **Innocents:** with the leaker among the candidates, **no innocent was named in 100,000 traces.**
- **Limits:** the pass rests on that 1.2% bound, and deliberate rewording is not covered. With 5% of
  marks changed at random, the leaker is named in 92.2% of runs, and naming 19 of 20 leaks falls to
  about 54%, which would fail our own test.

**Leak routes, tested on a real site.** Abdullah tried seven ways someone might get the original text
out of Confluence, and **none of them leaked it**:
- the REST API, page history, a second account and an anonymous visitor;
- export to Word, which holds no block text at all;
- export to PDF, which holds the viewer's own marked copy. Pasting that PDF text into Trace named the
  viewer;
- copying the block to another page, which only says "This section belongs to another page."

**The decoder** is a TypeScript package with no Forge imports. It:

- finds swap spots, and locks numbers, dates, names, money and words like shall, must and not;
- pools the swaps into four families (fixed phrases, two sets of synonyms, commas), so one channel
  that pushes one way, such as dropping commas, can't wipe out all the marks;
- builds each reader's copy from a secret key for each section version, balanced within each family;
- traces a paste by lining it up with the original sentence by sentence, reading which form each
  spot uses, and scoring every candidate copy.

**When it names a copy:** only when the odds of a wrong match, counted across every issued copy,
are below 1 in 100,000, the next closest copy is far less likely, and enough marks were read.
Otherwise it gives a short shortlist, or says inconclusive. The decoder writes every sentence and
number in a trace result and in the meter; the app shows them as they are.

**On Forge.** Leak Tracer runs entirely on Atlassian Forge, inside Confluence:

- **Confluence macro** (UI Kit, `render: native`): the protected section, with the Text, Label
  copies, Trace and Log tabs for the author, and the banner and their own copy for viewers.
- **Custom UI:** the trace screen (React), shown in the Trace tab through a UI Kit `Frame`. It sends
  only the pasted text to a `trace` resolver and shows the decoder's result as it is. No decoder code
  is in the browser bundle.
- **Resolver functions:** all marking and tracing run in server code. The original text, the key and
  the swap spots never reach the browser.
- **Forge storage:** text and keys go in the secret store. Each viewing record and label is its own
  key, so two people opening the page at once can't overwrite each other.
- **Forge context**, not the browser, gives the page and the viewer's account, so a viewer can't ask
  for someone else's copy.
- **Global settings page** (`confluence:globalSettings`): the site switch.
- **Scheduled triggers:** a daily job deletes old viewing records and saved traces. A weekly job uses
  Forge personal data reporting to erase closed accounts.
- **No egress:** the manifest declares no outside network access, so nothing leaves Atlassian's
  platform.
- **Rovo:** a `rovo:agent`, "Leak investigator", with four read-only `action` modules. Each action
  checks that the caller is the section's author.

**How we worked.** We are two people, each with our own AI coding agents. We split the work into
GitHub issues, and the other person reviewed every pull request before it merged.
- **Ibrahim Sadat (ibrhaimsadat123):** the decoder, the simulations and the kill test, the trace
  screen's design and build, the 90-day deletion and personal data reporting, the Rovo agent, and
  the docs.
- **Abdullah Habib (abdullahhabibb):** the Forge app: the macro, real copies and Trace in
  Confluence, the banner, Copy button, tick boxes, switches and Log tab, putting the trace screen in
  the Trace tab, and the leak-route tests on a real site.

## Challenges we ran into

- **A sentence is a small hiding place.** Our first target was a paragraph. The maths said a
  paragraph can't name one reader at 1 in 100,000. So we moved to whole pages, and made the meter
  refuse short text instead of pretending.
- **Copy channels change text.** Gmail, Google Docs and phone text recognition quietly change commas
  and quotes. We kept only swaps that came through all four channels unchanged, and split the swaps
  into families so one biased channel can't take out every mark.
- **Never one wrong name.** A false accusation is worse than no answer. The scoring rule makes the
  app give a shortlist or say inconclusive whenever two copies come out close, and we tested it on
  100,000 traces per setting.
- **Forge's bundler and our decoder.** Forge couldn't load the decoder's TypeScript files directly,
  so the app keeps a built copy of the decoder.
- **Privacy versus tracing.** Tracing needs to know who saw which copy, but not much more.
  - **Viewing records:** we keep one per viewer and version, with no names.
  - **Unticked spots:** we keep only hashes of the words around them, not the words.
  - **Deletion:** viewing records and traces are deleted after 90 days, and the author can delete
    everything.
- **Pausing without losing anything.** Turning a section off had to hide the text from readers
  without throwing away copies. Otherwise turning it back on would hand everyone a new copy, and old
  leaks could no longer be traced.

## Accomplishments that we're proud of

- The kill test passed at the measured rate, with **no innocent named in 100,000 traces**.
- Copies survive Slack, Gmail, Google Docs and even a phone photo read back as text.
- All seven leak routes we tested on a real site came back clean, and a PDF export still traced to
  its reader.
- Every answer the app gives comes from one place, the decoder, and every one ends with "Evidence,
  not proof."
- Readers are always told: the banner can't be hidden, and nothing is marked until both an admin and
  the author turn it on.
- We wrote down what it can't do, including the takeover gap, in the app and in the README, not in
  fine print.

## What we learned

- Write the test that would kill the project before building the screens.
- A "can't tell" answer, given honestly, is a feature.
- Telling people they are marked is the point: the deterrent works because viewers know.
- Privacy choices are product choices. Not looking up names made the app simpler and easier to
  trust.

## What's next

- Close the takeover gap, so that only the person who added the macro, or the page's owner, can
  protect an empty block.
- Let a page owner or site admin take over a section whose author has left.
- A real rewrite check, to measure how much rewording a trace survives (#14).
- Charts of the evidence on the trace screen.
- Tracing two people who splice their copies together.
- Heavier safeguards: blocked pay and HR pages, a whistleblower check, and a written reason plus a
  second approver before a trace.

## Built with

atlassian-forge, confluence, forge-ui-kit, forge-custom-ui, forge-storage, forge-scheduled-triggers,
typescript, node.js, react, vite, vitest, rovo.

## Try it out

- `[TODO: installation link from the developer console.]`
- Source code: https://github.com/ibrhaimsadat123/coop-hackathon

## Video

`[TODO: YouTube or Vimeo link, public, under the time limit in REQUIREMENTS.md.]`

## Image gallery

- `[TODO: screenshot of the Protect form, with the meter and the tick boxes.]`
- `[TODO: screenshot of two viewers' copies side by side, with the banner.]`
- `[TODO: screenshot of the trace screen with a Named verdict, "How we know" open, ending with "Evidence, not proof."]`
- `[TODO: screenshot of the paused section, or of a refused short text.]`
- `[TODO: screenshot of the Log tab.]`
- `[TODO, CHECK: screenshot of Leak investigator in Rovo chat on the demo site, quoting the trace word for word.]`

## Testing instructions for judges

**You need:** a Confluence Cloud site, and a second Atlassian account invited to it, so you can see a
second reader's copy.

1. Install Leak Tracer from the installation link. `[TODO: link]`
2. In Confluence settings, open **Leak Tracer** and tick **Leak Tracer on for this site**.
3. Edit a page, insert the **Leak Tracer block** macro and publish. Protect the section straight
   away: the first person to protect an empty block becomes its author.
4. Paste about 40 sentences of ordinary business prose or more, or our demo memo:
   https://github.com/ibrhaimsadat123/coop-hackathon/blob/main/sim/fixtures/demo-memo.txt Click **Check this text** to see the meter
   and the swap spots, untick any you like, tick **Leak Tracer on for this section**, and click
   **Protect this section**. The block should say "You are the author."
5. **Per-viewer copies:** open the page as your second account. You see the banner and your own copy,
   which differs from the author's text in a few words.
6. **Trace:** as the author, open **Trace**, paste the second account's copy and click **Trace**.
   After a short scan (press Esc to skip it), it names that account by account ID and ends with
   "Evidence, not proof." Open **How we know** to see the marks that matched.
7. **Label copies:** open **Label copies**, type `Board member 3`, click **Make copy**, then **Copy**.
   Paste it into **Trace**: it names "Board member 3".
8. **Not a copy:** paste the original text into **Trace**: "This is the original, unmarked text."
9. **Pause:** untick **Leak Tracer on for this section** at the top of the Text tab. The second account now sees "This
   section is paused." Turn it back on: they get the same copy as before.
10. **Log:** open **Log** to see who was shown which copy. Try
    **Delete everything** only on a test section; there is no undo.
11. **Rovo** (needs a site with Rovo): open **Chat**, pick **Leak investigator** (enable it under
    **Browse agents** first), and ask "Explain my last trace." `[CHECK: keep once it has run on the demo
    site.]`

=== PASTE ===

---

## What's left before pasting

**From the video day (20 Dec)**
1. `[TODO]` Video link: upload it as public or unlisted, and check it's under the time limit.
2. `[TODO]` Four or five screenshots for the gallery, taken from the recording session.
3. `[TODO]` Installation link from the developer console. Check it installs on a fresh site.
4. Demo memo for judges: linked in testing step 4 (the repo is public).

**Depends on Rovo running live**
5. `[CHECK]` Rovo on the demo site (#93): does Leak investigator run, and did the #40 conversations
   pass? **If yes:** delete the `[CHECK]` notes and keep block 8, step 11 and the Rovo screenshot.
   **If not by 21 Dec, 4 PM PKT** (#93): paste `WRITEUP-NO-ROVO.md` instead. It is this file with
   the changes below already made. We can still enter Best Agents with the module built, but replace block 8's
   bullets with "Built and unit-tested, but not yet run on a live site", drop step 11 and the Rovo
   screenshot, and keep the Rovo line in "On Forge" (it describes the manifest, which is true).

**Done (20 Dec)**
- Everything is on `main` (0a04a88), deployed as 4.4.0, with the Log tab and the trace screen.

**Settled**
- Category: Apps for Business Teams, plus the Best Agents (Rovo) bonus.
- Team representative: Ibrahim.
- Repo: public, linked in "Try it out" and in testing step 4.
- Team line: "Ibrahim Sadat (ibrhaimsadat123)" and "Abdullah Habib (abdullahhabibb)". Roles were checked
  against the commit and PR history on 18 Dec.

