# Leak Tracer

**In short:**
- A visible deterrent that viewers are told about: it makes leaking risky, and catches the verbatim leak. Every result is "evidence, not proof".
- Kill test passed: 0 of 248 sentences changed through four copy channels; at the 1.2% upper bound, the leaker was named in 99.82% of runs, and no innocent was named in 100,000 traces.
- The pass rests on that 1.2% bound. Deliberate rewording is not covered.

A Forge app for Confluence. Codegeist entry in Apps for Business Teams and Rovo (Best Agents). The
Rovo agent runs live on a Forge demo site, where it found and explained a real saved trace: see
[Rovo agent](#rovo-agent-leak-investigator-runs-live-on-a-demo-site).

## What it does

You share a private document, such as a board pack or deal terms, with a few people outside the
company. Each of them gets a copy of the protected section with slightly different wording but the
same meaning, and each is told that their copy is marked. If the text later leaks, the author pastes
it into Leak Tracer, and it says which copy it came from, with the odds. If it can't tell, it says so.
Every result is labelled "evidence, not proof". Leak Tracer is a visible deterrent that viewers are
told about: it makes leaking risky, and catches the verbatim leak.

As a rough guide, a section needs about 40 sentences of ordinary business prose to be traceable. That
works both ways: a leaked excerpt needs to be about that long to name one copy, and a much shorter
section may not be traceable even if leaked whole, so the app refuses it or warns. The exact figure
depends on the text and on how many copies are issued; the meter checks the section and gives that
figure before anything is marked.

## What is built and what is planned

This is a hackathon project. Everything marked "on `main`" is merged into `main` (20 Dec 2026). Our
Confluence development site runs `main` as development version 4.4.0. The production deploy of
20 Dec is the same code; Forge numbers production versions separately, so there it is 2.0.0. A Forge
demo site with Rovo runs the same code too. "Pending" means not done yet;
the issue number says where the work is.

| Part | State |
| --- | --- |
| Decoder: swap spots, one copy per reader, trace with odds, capacity meter (`decoder/`) | Built and tested. |
| Kill simulations and the 4-channel copy test (`sim/`, `docs/kill-report.md`) | Built. Report merged (#16, PR #35). |
| Trace wording: the "original" verdict, the "can't be judged" line, one sentence count with the meter | Merged (#37, PR #38). |
| Real per-viewer copies, label copies, the Trace tab and the meter, on a Confluence development site | Working on the 4.4.0 site (#13, PR #36). The author sees account IDs, not names. |
| Leak-route tests with real copies | Done (#12): no leak on any of the 7 routes; routes 3 to 5 re-run with real copies. |
| A tick box per swap spot in the Protect form | Built, on `main` (#41, PR #88). |
| Label copies tab: a Copy button and the notice line kept apart | Built, on `main` (#42, PR #86). |
| Log tab and "Delete everything" | Built, on `main`; the Log tab checked on the 4.4.0 site (#43, PR #90). |
| Banner above every marked section | Built, on `main` (#44, PR #85). |
| Site admin switch and author switch | Built, on `main` (#45, PR #89). |
| Trace screen with the verdict card and evidence table | Built, on `main`: shown in the macro (#46, PR #91), from the standalone screen in `ui/trace-screen` (#77, PR #79). |
| One viewing record per viewer and version: account ID, version, time of the latest view | Built, on `main` (#53, #54; PR #81). |
| Viewing records and saved traces deleted after 90 days | Built, on `main` (#54, PR #81). |
| Forge personal data reporting for stored account IDs | Built, on `main` (#55, PR #82). |
| Rovo agent "Leak investigator": four actions | Built and unit-tested, on `main` (#39, PR #83). Runs live on a Forge demo site; our 4.4.0 development site has no Rovo. On the demo site it found and explained a real saved trace (Board member 3, 22 Dec). |
| Rovo agent instructions and test conversations | Instructions on `main` (#40, PR #84). On the demo site, the agent answered an empty-site question (21 Dec) and explained a real saved trace (22 Dec) correctly. The test conversations in `docs/rovo/test-conversations.md` have not been run yet. |
| Real copy tests and the rewrite check | Pending (#14). |

## Two paths

**Label copies for outsiders (this one leads).** The author types a label, such as "Board member 3",
and gets that label's copy as plain text to send by email or print. A **Copy** button is meant to copy
only the marked text; it doesn't work at the moment, so select the copy by hand (install step 6). The line "This copy is individually marked for its recipient" is shown apart from it, so
deleting it removes no marks. Use it for board members, outside lawyers or a deal counterparty. It
works on the development site, in the Label copies tab.

**Per-viewer copies inside Confluence.** Each signed-in viewer of the section gets their own copy,
made in server code for their account. The original text is never sent to the browser. A banner above
the section, always shown, tells every viewer that their copy is marked. This path works on the
development site.

Both paths are off until a site admin turns Leak Tracer on and the author turns it on for the section.
Switching it off pauses the section: readers see no text until it's turned back on.

**Choosing the swaps.** Before protecting, the author sees every swap spot with a tick box. Unticking
one keeps the author's own wording there in every copy. The meter recounts straight away, and Protect
is turned off if too few spots stay ticked to tell readers apart.

## How a trace reads

The author pastes the leaked text into the Trace tab. Leak Tracer checks it against every copy ever
issued for that version of the section: every label and every viewer on record. The result is a
verdict card and an evidence table, with the decoder's own sentences. The app never works out or
rounds a number itself, and the Rovo agent's instructions tell it not to.

| Verdict | What it says |
| --- | --- |
| Named | "Named: Board member 3. The odds of a wrong match are …" with the matched marks. |
| Shortlist | "Not enough evidence to name one copy. Possible copies: …" |
| Inconclusive | "Inconclusive: the pasted text does not point to any one copy." or "Inconclusive: no marks could be read from the pasted text." |
| Original | "This is the original, unmarked text." The paste is the author's own text, so no copy is implicated. (Merged, PR #38 and #80.) |

Other lines it can show:

- "N viewers can't be judged from this paste." when no marks were read for them. (Merged, PR #38.)
- "About N more sentences of the leak would be needed to name one copy."
- "Evidence, not proof." on every result.

It names a copy only when the odds of a wrong match, counted across every issued copy, are below 1 in
100,000, the next closest copy is at least 100 times less likely, and at least 10 marks were read
([ADR 0001](docs/adr/0001-scoring-rule.md)). If two copies come out nearly the same, the trace gives a
shortlist of up to 5 copies, or says inconclusive, never one wrong name.

## What it claims, and what it doesn't

- It is for **copy-paste leaks**: text copied out of Confluence and pasted into email, chat or a
  document. In our channel test, a phone photo read back with text recognition kept every mark too.
- It does **not** claim to beat screenshots, retyping or rewriting.
- Rewording removes marks. When too few are left, the trace comes back **inconclusive** or as a
  shortlist, and says so, instead of guessing. (The real rewrite check, #14, is still pending.)
- A short excerpt carries too few marks to name anyone. As a rough guide, a section needs about 40
  sentences of ordinary business prose to be traceable: a leaked passage has to be about that long to
  name one copy, and a much shorter section may not be traceable even if leaked whole. The app
  refuses text that cannot carry enough usable marks (such as a paragraph, a short email or a short
  page), and warns when a leak would have to include most of the text. The exact figure depends on the text and the number of copies; the meter gives
  it for each section.
- English only.
- A result is evidence, not proof. It says which copy the text matches, not who sent it on.
- **Known gap: whoever protects an empty block first becomes its author.** After the macro is added
  to a page, the block stays empty until someone protects it. Until then, any signed-in person who
  opens the page sees the Protect form, and if they protect it first, they are its author: only they
  can trace it, see its Log and turn it on or off. The switches don't change this. Until it's fixed,
  protect the section straight after adding the macro, and check that the block says "You are the
  author." (After "Delete everything" the section keeps its author, so this gap doesn't reopen.)
- **Known gap: a section whose author has left can't be traced.** Only the author sees the Trace
  tab, so once the author's account is closed nobody can trace that section. Letting a page owner
  or site admin take it over is future work.

## The kill test

Before building the screens, we set a test that would end the project if it failed. Full details,
settings and commands are in [docs/kill-report.md](docs/kill-report.md) (added by PR #35).

- **Demo document:** two pages, 67 sentences and 56 usable marks.
- **Copy channels:** we sent every swap in both forms through Slack, Gmail, Google Docs and a phone
  photo with text recognition. 0 of 248 sentences changed.
- **Naming:** 0 changes in 248 sentences can't rule out a true rate up to about 1.2% (95% upper bound),
  so we tested at 1.2%. The leaker was named in 99.82% of runs (99,820 of 100,000), which gives about
  99.94% for naming 19 or more of 20 leaks.
- **Innocents:** 0 innocents named in 100,000 traces with the leaker among the candidates (under 3 in
  100,000 at 95%, at both 1.2% and 5%).

Limits, in plain words:

- **The pass rests on the 1.2% bound,** not on the 0 changes we saw.
- **Deliberate rewording is not covered,** and real rewording isn't tested yet (#14). In the
  simulations, 5% of marks changed at random stands in for rewording. At 5%, the leaker is named in
  92.2% of runs, and the chance of naming 19 of 20 falls to about 54%. That would fail our own test.
  In those random-change runs, with the leaker's copy among those checked, no innocent copy was named.
  That says nothing yet about real rewording.
- **If the leaker is not among the candidates,** no innocent was named in 100,000 traces at 1.2% or at
  5%. The naming line allows about 1 in 100,000 per trace, so a count of 0 to 3 is chance (earlier
  runs saw 3 and 1). This matters because viewing records are deleted after 90 days: a viewer whose last view
  is older than that is no longer a candidate. Label copies are not affected.
- The Forge check used one viewer account, with three label copies as candidates too ("Board pack",
  "pack" and "press"). A second viewer account is to be added.

## Prior art: EchoMark

EchoMark does this for email. We do it inside Confluence, rendered per reader at view time, with odds
attached and a Rovo agent that explains a saved trace to the author.

## Rovo agent: "Leak investigator" (runs live on a demo site)

**What's tested:**
- The four actions, in unit tests (`app/src/rovo.test.ts`), including the check that refuses anyone
  who isn't the author. The manifest passes `forge lint`.
- **Live, on a Forge demo site (21 Dec).** Our 4.4.0 development site has no Rovo, so we installed
  the same code on a Forge demo site, where Rovo was already on. In Rovo, we picked Leak investigator
  and asked "Which of my sections have been traced?". The site had no protected sections yet. It
  answered that there were no sections and no traces to report, and repeated that Leak Tracer is a
  visible deterrent that viewers are told about. That is the right answer for an empty site.
- **A real saved trace, on the same demo site (22 Dec).** We made the page "Board pack: Project
  Harbor" with the demo memo in a Leak Tracer block, turned the section on, and made the label copy
  "Board member 3". Pasting that copy into the Trace tab gave: "Named: Board member 3. The odds of a
  wrong match are less than 1 in 1,000,000,000. Evidence, not proof." Then we asked Leak
  investigator "Explain my last trace on the board pack." It found that saved trace and explained it
  correctly: Board member 3, 56 of 56 marks matched, odds of a wrong match less than 1 in
  1,000,000,000, and "Evidence, not proof."

**Not tested yet:** we checked the verdict, evidence and disclaimer lines of that reply, but have not
compared the whole reply with the Trace screen word for word. The rest of the instructions below
(next steps, an investigation note, the reworded-leak answer) are what we told the agent to do, not
something we have watched it do. The test conversations (#40) have not been run.

The agent explains traces that the author already saved from the Trace tab. It never sees pasted
text and never starts a trace. It has four read-only actions:

| Action | Returns |
| --- | --- |
| `list-my-blocks()` | the caller's protected sections and their versions |
| `get-trace(traceId)` | a saved trace result |
| `list-recent-traces(blockVersionId)` | trace ids and verdicts |
| `list-viewers(blockVersionId)` | everyone shown or issued a copy |

- Every action refuses anyone who is not the section's author.
Its instructions tell it to:

- quote the decoder's sentences word for word, never work out or round a number, and never name
  anyone the decoder did not name;
- explain the result in plain words, suggest next steps and draft an investigation note;
- when asked "what if they reworded it?", say that a heavily reworded leak comes back inconclusive
  or as a shortlist;
- say so if an action fails.

## Privacy

Leak Tracer is off by default. Until a site admin turns it on for the site **and** an author turns it
on for their section, it marks nothing and records nothing.

### What viewers are told

Every marked section has a banner above it, which is always shown and can't be hidden:

> This copy is marked for you. Each reader sees slightly different wording, and this app records
> that your account viewed this version so a leak can be traced.

### What is stored

| What | Why | Kept for |
| --- | --- | --- |
| **Viewing records:** one record per viewer and version: the account ID, the version and the time of the latest view. Nothing else about the viewer: no name, email, IP address or device. | So a leaked copy can be matched to a reader. | 90 days after the latest view, then deleted automatically. |
| **Labels** the author types when issuing a copy to an outsider (for example "Board member 3"). | So a label copy can be traced. | Until "Delete everything". |
| **Saved traces:** trace id, time, the pasted text, and the account IDs and labels it was checked against. | So the author or the Rovo agent can look at a past trace again. | 90 days after the trace was saved, then deleted automatically. |
| **The section's original text and its secret key**, both in Forge's secret store. | Every copy is rebuilt from the key when needed. | Until "Delete everything". |
| **Unticked swap spots:** a SHA-256 hash of the words around each spot the author unticked, never the words themselves. | So the same spots start unticked when the author edits the text. | Until "Delete everything". |

Names are never stored. The author sees account IDs. Copies are never stored either; they are
rebuilt from the key.

All of this is kept in the app's Forge storage, on Atlassian's platform. The app declares no outside
network access, so none of it is sent anywhere else.

### Who sees it

Only the section's author, in the section's Log tab and through the "Leak investigator" Rovo agent.
Every Rovo action refuses anyone who is not the author. Viewers see the banner and their own copy.
Site admins see the site switch, on a Leak Tracer settings page in Confluence admin.

### How to delete it

- **Automatically:** viewing records are deleted 90 days after the latest view, and saved traces 90
  days after they were saved.
- **"Delete everything"** (author, Log tab; PR #90): asks first, then
  removes the keys of every version of the section (keys first), the original text, the swap spots,
  the labels, the viewing records and the saved traces with their pasted text. Only a bare record
  is kept (the page, the author and when it was deleted), so the author can protect the section again
  and nobody else can take it over. After that, no copy can be rebuilt or traced: a trace says
  "Everything in this section was deleted, so there is nothing to trace." There is no undo.
- **Closed accounts:** the app reports the account IDs it stores through Forge's personal data
  reporting. When Atlassian says an account is closed, the app deletes that account's viewing
  records and removes its ID from saved traces. If the closed account is a section's author, the
  section itself is kept, because the document belongs to the company: only the author's account ID
  is erased, and the section says "The author of this section has left, so nobody can change or
  trace it yet."
- **Turning it off:** switching it off pauses the section: readers see no text until it's turned
  back on. They see "This section is paused" instead, and the author still sees the original.
  Nothing new is marked or recorded while it is paused. Copies, keys and records are kept, so
  switching back on gives everyone the same copy as before.

### What it does not do

It does not watch what people do with the text, read their clipboard, or track them outside the
section. It only knows who was shown which copy. A trace result is labelled "evidence, not proof".

## Install and try it

Steps marked TODO are not yet checked against the finished app. The app, the decoder and the
simulations are all on `main`.

To deploy your own copy, you register it under your own Forge account (`forge register` below),
because only our developer account can deploy to the app id in `app/manifest.yml`.

**Or install ours:** instead of registering your own copy, judges can install our production build (2.0.0, the same code as `main`) on their own Confluence site with [this install link](https://developer.atlassian.com/console/install/2d61ab74-cb89-4d76-9dde-107c06b19448?signature=AYABePw8l9PooB4Hmn1NQQMsbMwAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBaynK8xQil3gC6xKAJ0IlUQAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDJDUxh2jPCBahLrysAIBEIA7TU%2BdFeGy%2By3jOYHMBSGh3qQuNcecatXlK5INHAD2iSWxl%2BKb4O2k2M6w0YkwDF0ar12AUK8OoStpDYAAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgFMToyRz%2BqQVOpXGuhF3IKEAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMDgtqtpGSeSgYcOZOAgEQgDvxxwkvz0e9zdr5qrA1wdeAwlYiyGRcEyQlbd18kVDWCYZmX2TE6R5%2BcRkjp2mUhRBwzazq4jw%2FV%2FTpFgAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAT037AVS8E2XVvhK2jakXxsAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAy94uCIS%2FZB%2FZ4impcCARCAO%2BvrNCttVW%2F9u%2BJrSuOmtAIeHSuYjFx8Nf6wxluHGtXbbP8df6p4FzNXH5amPRHCSiwVEo9WBltFS0pyAgAAAAAMAAAQAAAAAAAAAAAAAAAAAJr3Wx2yuE%2FkvsxD6egJFwD%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADI8czz6%2FZW6vlgkOxFU9OVByIpOcwdw95DgqIjDaqmKwZz1bxgewxGRF2PMJH2Q9NGeeqhGoTnmzrn2VU2GwGPT7kU%3D&product=confluence), then start at step 3.

**You need:** Node.js 22, the Forge CLI (`npm install -g @forge/cli`), and an Atlassian developer
site with Confluence (free at http://go.atlassian.com/cloud-dev). The Rovo agent needs a site with
Rovo, and our free developer site doesn't have it. A Forge demo site (`forge site provision`, then
`forge install --demo-site`) comes with Rovo already on: the agent runs there (see
[Rovo agent](#rovo-agent-leak-investigator-runs-live-on-a-demo-site)). Make a
second Atlassian account and invite it to the site, so you can see a second reader's copy.

1. Log in to Forge with an API token: `forge login`.
2. Install and deploy the app:

   ```sh
   cd app
   npm ci
   forge register   # gives the app your own id; you can't deploy to ours
   forge deploy
   forge install --site <your-site>.atlassian.net --product confluence
   ```

3. **Site admin switch:** as a site admin, open the Leak Tracer settings page in Confluence admin and
   turn Leak Tracer on for the site. Until you do, readers get no copy.
4. **Add the macro:** edit a Confluence page and insert the "Leak Tracer block" macro. Paste the text
   to protect (for example `sim/fixtures/demo-memo.txt`), click **Check this text** to see the meter
   and the swap spots, with a tick box each (untick any you don't want), then **Protect this
   section**. Protect it straight away (see the known gap above). A short test paragraph will be
   refused: as a
   rough guide, use about 40 sentences of ordinary business prose or longer (the meter gives the exact
   figure for the text you paste).
5. **Author switch:** turn Leak Tracer on for this section, with the tick box in the block's Protect
   form or later with the toggle at the top of the **Text** tab.
6. **Try the label path:** in the **Label copies** tab, paste "Board member 3" into the label box
   (paste, don't type: typing into the block's boxes can drop letters), click **Make copy**, then
   copy the result. Paste that copy into **Trace**. It should name "Board member 3" and end with
   "Evidence, not proof."

   Note: the **Copy** button on the Label copies tab doesn't work at the moment. Click in the copy's
   box, then press Ctrl+A and Ctrl+C.
7. **Try the per-viewer path:** open the page as your second account. You see the banner and your own
   copy. As the author, paste that copy into **Trace**. It names that account, shown as its account
   ID.
8. **Try pausing:** as the author, turn the section off. Your second account sees "This section is
   paused." and no text. Turn it back on: the same copy comes back.
9. **Look at the Log:** as the author, open the **Log** tab to see every label copy, viewer and saved
   trace, with the 90-day line. Try **Delete everything** only on a test section.
10. **Try a rewrite:** reword a few sentences of a copy and trace it. Expect a shortlist or
   "Inconclusive". (TODO: the rewrite check, #14, is still pending.)

## Run the decoder tests and the kill simulation

Decoder tests:

```sh
cd decoder
npm ci
npm test           # vitest
npm run typecheck
```

Simulation tests and the kill simulation (from the "How to check" part of the kill report):

```sh
cd sim
npm ci
npm test
npx tsx src/simulate.ts --fulldoc-runs 100000 --seed 10 --flip 0.012
npx tsx src/simulate.ts --fulldoc-runs 100000 --seed 10 --flip 0.05
npx tsx src/simulate.ts --fulldoc-runs 10000 --seed 10 --flip 0.05
npx tsx src/simulate.ts --fulldoc-runs 100000 --seed 10 --flip 0.012 --leaker-absent
npx tsx src/simulate.ts --fulldoc-runs 100000 --seed 10 --flip 0.05 --leaker-absent
npx tsx src/slot-count.ts
```

Look at `leakerNamed` and `innocentsNamed` in each output. A 100,000-run simulation took about a
minute on our laptop. The report's numbers come from a rerun with #68 and #66 in (PR #74).

## Repo layout

| Folder | What is in it | Owner |
| --- | --- | --- |
| `decoder/` | The decoder: a TypeScript package with no Forge imports. Finds swap spots, builds each copy, traces a paste, and writes every sentence the app shows. | Ibrahim |
| `sim/` | Simulations for the kill test, the channel test sheets and their results, and the demo document (`sim/fixtures/demo-memo.txt`). | Ibrahim |
| `app/` | The Forge app for Confluence: the macro, the server code that calls the decoder, and the screens. | Abdullah |
| `docs/` | Decisions (`docs/adr/`), the kill report (`docs/kill-report.md`, PR #35), the video script (`docs/video-script.md`, PR #60) and build plans. | Both |

`PLAN.md` is the agreed design and `GLOSSARY.md` defines the words we use.

## Team

- **Ibrahim:** decoder, simulations, kill report, the Rovo agent's actions and instructions (#83,
  #84), the standalone trace screen (#79), docs.
- **Abdullah:** the Forge app, the development site, the demo site where the agent runs, and the
  production deploy.
