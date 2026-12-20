# Video script: Leak Tracer for Codegeist 2026 (draft 5, 20 Dec 2026)

Matches `submission/WRITEUP.md` (draft 5) and `main` at 0a04a88, which has everything: #85, #86,
#88, #89, #90 (Log tab) and #91 (the trace screen in the Trace tab). Abdullah's dev site runs `main` as
development version 4.4.0 (20 Dec, #93), with the Log tab and the trace screen. It has no Rovo, so the
Rovo shots are filmed on a Forge demo site. The shot-by-shot recording checklist, with the site for
every shot, is `submission/SHOT-LIST.md`.

**Limit:** the rules say "less than five (5) minutes". Our target is **under 3:00**. The core cut is
about 2:35.

**Must be public on YouTube**, with the link in the Devpost form. No third-party trademarks or
copyrighted music without permission. So: no music, or music we own, and no Slack, Gmail or Google
logos on screen.

**[CHECK] marks** the Rovo shot. We're entering Best Agents, so it's wanted, but it has to run on
the demo site and pass the #40 test conversations first. The core cut works without it. If it doesn't
work on the day, leave it out; nothing else depends on it.

**Golden rule (#49):** every number and sentence on screen comes from the app. Nothing is typed in
editing except captions and the cards listed below.

## What the core cut shows

| Feature | Where | On the site |
| --- | --- | --- |
| Tick boxes on swap spots, and the meter | Shot 2 | Dev site, 4.4.0 (#88) |
| Site switch and section switch | Shot 3 | Dev site, 4.4.0 (#89) |
| Always-shown banner, and each viewer's own copy | Shot 4 | Dev site, 4.4.0 (#85) |
| Label copies, with the Copy button and the notice kept apart | Shot 5 | Dev site, 4.4.0 (#86) |
| Trace naming a label and a viewer's account ID, on the trace screen | Shots 7, 8 | Dev site, 4.4.0 (#36, #91) |
| Short text refused | Shot 9 | Dev site, 4.4.0 (#36, #76) |
| Pause and turn back on, same copy | Shot 10 | Dev site, 4.4.0 (#89) |
| Log tab and Delete everything | Shot 11a | Dev site, 4.4.0 (#90) |
| Rovo Leak investigator | Shot R `[CHECK]` | Demo site, only if Rovo runs there and passes #40 |

`[CHECK]` Before recording, run through shots 2 to 10 once on the site off camera, and cross out
anything that doesn't behave as written here.

## Before recording

- **Accounts:**
  - **Admin:** a site admin, used only for the site switch.
  - **Author:** creates the block.
  - **Viewer A and Viewer B:** ordinary accounts. Use test accounts, not anyone's personal account:
    their account IDs show up in Trace and the Log.
- **Site switch:** Admin turns it on (**Leak Tracer on for this site**) before shot 3, so shot 3 can
  show it already on.
- **Page:** "Board pack: Project Harbor". The author adds the Leak Tracer block and protects it
  straight away (the takeover gap: the first person to protect an empty block becomes its author).
  The block holds all of `sim/fixtures/demo-memo.txt`; don't trim or retype it.
- **Copies:** Viewer A and Viewer B each open the page once. As Author, make label copies for
  Board member 1, Board member 2, Board member 3, Outside counsel and Adviser.
- **The leak:** use the **Copy** button on the Board member 3 copy and paste it into a plain text
  editor (no brand visible). Save it for shot 7.
- **Spare block:** a second block on a spare page, for the short-text refusal (shot 9). Use another
  spare section if you record Delete everything (shot 11a).
- **Browser:** zoom to about 125 to 150% so text is readable at 1080p. Hide bookmarks, other tabs and
  any personal names or emails.

## Core cut

Read speed is about 150 words a minute. Times are rough; fit the cuts to the real read.

| # | Time | On screen (who is logged in) | Voice-over | Words |
| --- | --- | --- | --- | --- |
| 1 | 0:00–0:09 | Title card "Leak Tracer", then the page "Board pack: Project Harbor" as **Viewer A**, banner in view, scrolling the text. | "You share a deal's board pack with five outsiders. A week later, a page of it is online, word for word. Whose copy was it?" | 25 |
| 2 | 0:09–0:30 | **Author**, the Text tab of a new block: paste the memo, click **Check this text**. Hold on the meter. Untick one swap spot and let the meter recount. Tick it again. | "Leak Tracer is a Forge app for Confluence. The author pastes the section in. It finds spots where the wording can change without changing the meaning. Each one is a tick box, and the meter says how many readers it can tell apart." | 43 |
| 3 | 0:30–0:43 | **Admin**: Leak Tracer settings page, **Leak Tracer on for this site** ticked. **Author**: **Leak Tracer on for this section** ticked, then **Protect this section**; the block says "You are the author." | "Nothing is marked until a site admin turns it on, and then the author turns it on for this one section." | 21 |
| 4 | 0:43–1:01 | Split screen: **Viewer A** and **Viewer B**, same page. Hold on the banner. Editing adds highlights on the words that really differ. | "Every reader gets their own copy: same meaning, slightly different words. And a banner tells every reader their copy is marked. It's a visible deterrent that viewers are told about. It makes leaking risky, and catches the word-for-word leak." | 39 |
| 5 | 1:01–1:13 | **Author**, **Label copies** tab: type "Board member 3", click **Make copy**, then **Copy**. Hold on the notice line shown apart from the text. | "For people outside Confluence, the author types a label and copies that person's own copy to send. The notice sits outside the text." | 23 |
| 6 | 1:13–1:23 | Plain text editor: the Board member 3 copy pasted in, as if it leaked. Caption: the kill report's line, quoted exactly: "Total: 0 of 248 changed." | "Copying keeps the marks. We sent every swap through email, chat, online documents and a phone photo, and none of 248 sentences changed." | 23 |
| 7 | 1:23–1:41 | **Author**, **Trace** tab (the trace screen): paste the leak, click **Trace**, let the short scan run. Hold on the verdict line with its odds and "Evidence, not proof.", then click **[ How we know ]** for the marks that matched. | "Say that copy leaks. The author pastes it into Trace. Leak Tracer checks it against every copy ever issued, and names Board member 3, with the odds of a wrong match. Every result says: evidence, not proof." | 37 |
| 8 | 1:41–1:50 | **Author**, **Trace** tab: paste Viewer A's copy, click **Trace**. It names Viewer A's account ID. | "Readers inside Confluence trace back to their account. We never look up names, only account IDs." | 16 |
| 9 | 1:50–2:04 | **Author**, the spare block: paste one short paragraph, click **Check this text**. Hold on the refusal. Then a caption card: "Reworded? Inconclusive or a shortlist. Never a guess." | "It's honest about its limits. A short excerpt can't name anyone, so short text is refused. Rewording removes marks, and then the trace says inconclusive or gives a shortlist. It never guesses." | 32 |
| 10 | 2:04–2:19 | **Author** unticks **Leak Tracer on for this section**. **Viewer A** reloads: "This section is paused". Author ticks it again; Viewer A reloads and gets the same copy. | "Switch it off and the section is paused for readers. Switch it back on and everyone gets the same copy as before, so nothing is lost." | 26 |
| 11 | 2:19–2:29 | Caption card, no app: "EchoMark does this for email. We do it inside Confluence, made per reader at view time, with odds attached." | "Isn't this EchoMark? EchoMark does this for email. We do it inside Confluence, made per reader at view time, with odds attached." | 22 |
| 12 | 2:29–2:38 | Viewer A's page with the banner, then end card: "Leak Tracer", the pitch line, and the repo link (github.com/ibrhaimsadat123/coop-hackathon). | "Leak Tracer. A visible deterrent for documents you share with outsiders. It makes leaking risky, and catches the word-for-word leak." | 20 |

**Core cut: 327 words, about 2:11 of voice. With the cards and pauses, about 2:35.**

Notes on the core shots:

- **Shot 2:** don't say the meter's number. Let the screen show whatever the app says. With da12aa5
  it should read "56 marks, tells apart 7,017,947 copies at 1 in 100,000, a leak needs about 40
  sentences".
- **Shot 3:** record the Admin part first; it is a separate account and page. Show the two switches,
  nothing else from admin settings.
- **Shot 4:** the banner must be the app's own text: "This copy is marked for you. Each reader sees
  slightly different wording, and this app records that your account viewed this version so a leak
  can be traced." The highlights are added in editing, only on words that really differ.
- **Shot 5:** the notice line is "This copy is individually marked for its recipient". It must be
  visible next to the text, not inside it.
- **Shot 6:** only the caption is typed, and it must quote the kill report exactly. The voice uses
  generic words, so no brand is named.
- **Shot 7:** the verdict must be exactly what the site shows. If it names a different copy or gives
  a shortlist, stop and tell Ibrahim: that's a bug, not something to fix in editing.
- **Shot 8:** an account ID is on screen. It belongs to a test account, so it's fine to show.
- **Shot 9:** the refusal is real footage. The rewording part is a caption, because the real rewrite
  check (#14) hasn't been run. Never show a reworded trace unless you have run it.
- **Shot 10:** Viewer A must see the same wording before and after. Compare one sentence with a
  swap in it.

## [CHECK] and optional shots

Add each one **only if it works on its site on recording day**.

### Shot 11a. Log tab and Delete everything (after shot 10): about 0:16, 39 words

Dev site (4.4.0, which has the Log tab). Record it last, on a spare section, because it destroys
that section's data.

| On screen | Voice-over |
| --- | --- |
| **Author**, **Log** tab: the list of copies handed out, by account ID and label, and "Viewing records and saved traces are deleted after 90 days." Then **Delete everything**, the warning, **Yes, delete everything**, and the section's message afterwards: "You deleted everything in this section on …. Paste a text to protect it again." (The tabs are gone after deleting, so there is no Trace to show.) | "Only the author sees the log. Viewing records and saved traces delete themselves after 90 days, and one button deletes everything. After that, nothing can be traced. It's a visible deterrent that viewers are told about, not hidden tracking." |

### Shot R. Rovo "Leak investigator" (after shot 8): about 0:14, 35 words

**Filmed on the demo site**, not the dev site. `[CHECK: only if Rovo runs there and the 11 test
conversations in docs/rovo/test-conversations.md pass.]` We're entering the Best Agents bonus, so
when it's used, add "and an AI helper that explains the evidence" to shot 11's card and voice
(+8 words). Before it, save a trace on the demo site (shot R0 in the shot list).

| On screen | Voice-over |
| --- | --- |
| **Author**, Rovo chat, agent "Leak investigator". Ask: "Explain my last trace on the board pack." Let the reply finish; cut the waiting. Scroll to the next steps and the draft note. | "Then the Rovo agent, Leak investigator. Only the author can use it. It quotes the decoder word for word, explains it in plain English, and drafts an investigation note. It never does its own maths." |

The reply must quote the verdict line of the trace saved on the demo site (R0) word for word.
Compare the two before keeping the take.

### Shot P. Export to PDF (after shot 8): about 0:10, 22 words

This works on the site (Abdullah's #12 re-run, 16 Dec). It's optional only for length.

| On screen | Voice-over |
| --- | --- |
| **Viewer A**: export the page to PDF and open it. **Author**: paste the PDF's text into **Trace**. Hold on the verdict naming Viewer A's account ID. | "Exporting the page to PDF doesn't get round it: the PDF holds the reader's own copy, and it traces back to them." |

## Runtime

| Cut | Words | Voice at 150 wpm | With cards and pauses |
| --- | --- | --- | --- |
| Core (shots 1 to 12) | 327 | about 2:11 | about 2:35 |
| Core + 11a (Log) | 366 | about 2:26 | about 2:50 |
| Core + 11a + P (PDF) | 388 | about 2:35 | about 3:00 |
| Core + 11a + P + R (Rovo) | 423 | about 2:49 | about 3:15 |

Every case is well under the 5-minute limit. Time the final export before uploading.

## Recording order

1. Admin site switch (3, first half).
2. Author: protect the block (2, 3).
3. Viewer A and Viewer B pages (1, 4, 12).
4. Label copies and Copy (5), then the text editor paste (6).
5. Trace the label copy (7), then Viewer A's copy (8), then the PDF (P).
6. Refused short text on the spare block (9).
7. Pause and turn back on (10).
8. Log and Delete everything on a spare section (11a). Always last on the dev site.

On the demo site, on its own: save a trace (R0), then `[CHECK]` Rovo (R).

## Open questions for Ibrahim

1. **Who records and who narrates?** The voice is written for one narrator.
2. **PDF shot (P):** keep it? With the Log shot it takes the cut to about 3:00, still well under 5.
3. **Repo link on the end card:** yes. The repo is public: https://github.com/ibrhaimsadat123/coop-hackathon
