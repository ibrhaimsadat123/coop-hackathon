# Video script: Leak Tracer for Codegeist 2026 (draft 2, 16 Dec 2026)

**Limit:** the rules say "less than five (5) minutes". Our target is **under 2:30**: core cut about
2:05, plus optional shots.

**Must be public on YouTube**, with the link in the Devpost form. No third-party trademarks or
copyrighted music without permission, so: no music, or music we own; and no Slack, Gmail or Google
logos on screen.

**Based on** the script in PR #63 and the shot list in PR #69, cut down to **what works on the real
site today** (PR #36 on the development site). Shots for features that aren't on the site are marked
**OPTIONAL**, with the condition to record them.

**The video works without the Rovo agent.** The core cut has no Rovo shot and no Rovo line. Rovo is
optional shot O1, recorded only if Abdullah confirms it runs on his site.

## What works on the site today (PR #36), and what doesn't

| Works today: shown in the core cut | Not on the site yet: OPTIONAL shots only |
| --- | --- |
| Paste text, **Check this text**, meter and swap spots, **Protect this section** | Always-shown banner with the full notice (#44) |
| Refusal of a short text, with the reason | Site and section switches (#45) |
| Each signed-in viewer sees their own copy and "This copy is marked for you." | Log tab, 90-day line, "Delete everything" (#43, #54) |
| **Label copies** tab: type a label, **Make copy**; the same label gives the same copy | Copy button and the notice line kept apart (#42) |
| **Trace** tab: names a viewer (as an account ID) or a label, with the odds and "Evidence, not proof." | Custom trace screen with verdict card (#46) |
| The version line: "Matched version: 1, saved ..." | Rovo agent "Leak investigator" (#39, #40: merged 16 Dec, not deployed; Abdullah still has to check that Rovo runs on his site; the 11 test conversations haven't run) |
| Export to PDF holds the viewer's own copy, and its text traces back to them (#12 re-run, 16 Dec) | |

**After Abdullah re-vendors and deploys** (#74, #76, #80 and #81 to #84 are merged, not deployed), some
screen text changes: the meter reads "56 marks, tells apart 7,017,947 copies at 1 in 100,000, a leak
needs about 40 sentences"; the short-text refusal gains "As a rough guide, a section needs about 40
sentences of ordinary prose before a leak of it can be traced."; the Copies list says "last on". Record
after that deploy, so the video matches what judges install.

[CHECK] I couldn't open the site myself. This column is from PR #36's "How to check it on the site".
Before recording, run its six steps once and cross out anything that doesn't work.

**Golden rule (from #49):** every number and sentence on screen comes from the app. Nothing is typed
in editing except captions and the title cards listed below.

## Before recording

- **Accounts:** Author; Viewer A and Viewer B (ordinary accounts). Admin only if the optional switch
  shot is recorded.
- **Page:** "Board pack: Project Harbor", with the Leak Tracer block holding all of
  `sim/fixtures/demo-memo.txt`. Don't trim or retype it.
- **Copies:** Viewer A and Viewer B each open the page once. As Author, make label copies for
  Board member 1, Board member 2, Board member 3, Outside counsel and Adviser.
- **The leak:** copy the Board member 3 copy into a plain text editor (no brand visible). Keep it in
  a file for shot 6.
- **Browser:** zoom to about 125 to 150% so text is readable at 1080p. Hide bookmarks, other tabs and
  any personal names or emails.
- **Names:** names are never stored; the author sees account IDs. Blur them if they identify a real person [CHECK:
  are these test accounts?].

## Core cut (works today)

Read speed about 150 words a minute. Times are rough; fit cuts to the real read.

| # | Time | On screen (who is logged in) | Voice-over | Words |
| --- | --- | --- | --- | --- |
| 1 | 0:00–0:09 | Title card "Leak Tracer", then the Confluence page "Board pack: Project Harbor" as **Viewer A**, scrolling the marked text. | "You share a deal's board pack with five outsiders. A week later, a page of it is online, word for word. Whose copy was it?" | 25 |
| 2 | 0:09–0:24 | **Author**, new block: paste the demo memo, click **Check this text**. Hold on the meter line and the swap spots list. Click **Protect this section**. | "Leak Tracer is a Forge app for Confluence. The author pastes the section in. It finds spots where the wording can change without changing the meaning, and the meter says how many readers it can tell apart." | 37 |
| 3 | 0:24–0:40 | Split screen: **Viewer A** and **Viewer B** on the same page. Editing adds highlights on the words that really differ. Hold on "This copy is marked for you." | "Every reader gets their own copy: same meaning, slightly different words. And every reader is told their copy is marked. It's a visible deterrent that viewers are told about. It makes leaking risky, and catches the verbatim leak." | 38 |
| 4 | 0:40–0:52 | **Author**, **Label copies** tab: type "Board member 3", click **Make copy**. Show the copy. | "For people outside Confluence, like board members or outside counsel, the author types a label and gets that person's own copy to send." | 23 |
| 5 | 0:52–1:04 | Plain text editor: paste the Board member 3 copy, as if it leaked. Caption: "0 of 248 sentences changed" [CHECK: caption must quote the kill report's line exactly]. | "Copying keeps the marks. We sent every swap through email, chat, online documents and even a phone photo read back as text, and none of 248 sentences changed." | 28 |
| 6 | 1:04–1:22 | **Author**, **Trace** tab: paste the leak, click **Trace**. Hold on the verdict line, the odds, the matched marks, the version line, and "Evidence, not proof." | "Say that copy leaks. The author pastes it into Trace. Leak Tracer checks it against every copy ever issued, and names Board member 3, with the odds of a wrong match and the marks that matched. Every result says: evidence, not proof." | 42 |
| 7 | 1:22–1:32 | **Author**, **Trace** tab: paste Viewer A's copy, click **Trace**. It names Viewer A's account. | "The same works for readers inside Confluence. Each signed-in viewer's copy traces back to their account." | 16 |
| 8 | 1:32–1:46 | **Author**, a new block: paste one short paragraph, click **Check this text**. Hold on the refusal and its reason. Then caption card: "Reworded? Inconclusive or a shortlist. Never a guess." | "It's honest about its limits. A short excerpt can't name anyone, so short text is refused. Rewording removes marks, and then the trace says inconclusive or gives a shortlist. It never guesses." | 32 |
| 9 | 1:46–1:56 | Caption card, no app: "EchoMark does this for email. We do it inside Confluence, rendered per reader at view time, with odds attached." | "Isn't this EchoMark? EchoMark does this for email. We do it inside Confluence, rendered per reader at view time, with odds attached." | 22 |
| 10 | 1:56–2:08 | Viewer A's page again, then end card: "Leak Tracer", the pitch line, the repo link [CHECK: repo public?]. | "Leak Tracer. A visible deterrent for documents you share with outsiders. It makes leaking risky, and catches the verbatim leak." | 20 |

**Core cut: 283 words, about 1:53 of voice. With the cards and pauses, about 2:05 to 2:10.**

Notes on the core shots:

- **Shot 3:** "This copy is marked for you." is the short line on the site today, not the full #44 banner.
  The voice line "every reader is told" is true of that line. Don't show the full banner wording
  unless #44 ships (see O2).
- **Shot 5:** I changed "Slack, Gmail, Google Docs" to "email, chat, online documents" so no brand is
  named. [CHECK: is naming them in the voice fine? The rule is about trademarks "included" in the
  video. Saying the names is probably fine, but the generic words are safe.]
- **Shot 6:** the verdict text must be exactly what the site shows. If it names a different copy or
  gives a shortlist, stop and tell Ibrahim: that is a bug, not something to fix in editing.
- **Shot 7:** the site shows an account ID, not a name. [CHECK: if that looks bad on screen, cut shot 7
  and save 10 seconds.]
- **Shot 8:** the refusal is real footage. The rewording part is a caption, not app footage, because
  the real rewrite check (#14) hasn't been run. Never show a reworded trace unless you've run it and
  it really says inconclusive or shortlist.
- **Meter number:** it reads "54 marks" on the site now, and 56 after Abdullah copies in the newer
  decoder. Don't say the number in the voice; let the screen show whatever the app says.

## OPTIONAL shots

Add each one **only if it works on the site on recording day (20 Dec)**. Each says where it goes.

### O1. Rovo "Leak investigator" (after shot 6): about 0:14, 35 words

**Record only if** all three are true on recording day: the stack is deployed (#83 and #84 were
merged on 16 Dec); Abdullah has confirmed that Rovo runs on his site (it's a Confluence Standard trial,
so it may not); and the 11 test conversations in `docs/rovo/test-conversations.md` have been run there
and passed. None of these is done yet, so as of today **leave this shot out**. Nothing else in the
video depends on it.

| On screen | Voice-over |
| --- | --- |
| **Author**, Rovo chat, agent "Leak investigator". Ask: "Explain my last trace on the board pack." Let the reply finish; cut the waiting. Scroll to the next steps and the draft note. | "Then the Rovo agent, Leak investigator. Only the author can use it. It quotes the decoder word for word, explains it in plain English, and drafts an investigation note. It never does its own maths." |

The reply must quote shot 6's verdict line word for word. Compare the two before keeping the take.
If O1 is used, add "and an AI helper that explains the evidence" to shot 9 (voice and card, +8 words).

### O2. Visible by design (after shot 8): about 0:47, 117 words

**Record only if** #44 (banner), #45 (switches) and #43 (Log tab, Delete everything) are on the site.
#49's shot list calls these must-haves, but they can't be shown until they're built. If only some
ship, record only those lines and cut the rest.

| Sub-shot | Needs | On screen | Voice-over |
| --- | --- | --- | --- |
| O2a | #45 | **Admin**: the Leak Tracer settings page in Confluence admin, site switch on. **Author**: the checkbox in the block's Protect form, on. Optional: untick it and show **Viewer A** the "This section is paused" message, then tick it again. | "Leak Tracer is off until a site admin turns it on, and then each author turns it on for one section. Switching it off pauses the section: readers see no text until it's turned back on." |
| O2b | #44 | **Viewer A**: the banner above the section. | "Every reader is told, every time: this copy is marked for you, and the app records that you viewed it." |
| O2c | #43, #53, #54 | **Author**, Log tab: the views (account IDs) and the line "Viewing records and saved traces are deleted after 90 days." | "It keeps one record per reader and version: an account ID, the version and the time of the latest view. No names, no emails. Only the author sees it, and records and saved traces delete themselves after 90 days." |
| O2d | #43 | **Author**: click "Delete everything", confirm, show the app's message. Record last: it destroys the demo data. | "One click deletes everything, and then nothing can be traced. It's a visible deterrent that viewers are told about, not hidden tracking." |

### O3. Export to PDF (after shot 7): about 0:10, 22 words

**Works on the site today** (Abdullah's #12 re-run, 16 Dec). Optional only for length. I suggest
keeping it: it answers the judge's obvious "can't they just export it?"

| On screen | Voice-over |
| --- | --- |
| **Viewer A**: export the page to PDF and open it; the copy is there. **Author**: paste the PDF's text into **Trace**. Hold on the verdict naming Viewer A's account. | "Exporting the page to PDF doesn't get round it: the PDF holds the reader's own copy, and it traces back to them." |

Never type the verdict. If the trace doesn't name Viewer A, drop the shot and tell Ibrahim.

## Runtime

| Cut | Words | Voice at 150 wpm | With cards and pauses |
| --- | --- | --- | --- |
| Core (shots 1 to 10) | 283 | about 1:53 | about 2:05 to 2:10 |
| Core + O1 (Rovo) | 326 | about 2:10 | about 2:25 |
| Core + O3 (PDF) | 305 | about 2:02 | about 2:15 |
| Core + O2 (privacy) | 400 | about 2:40 | about 2:55 |
| Core + O1 + O2 + O3 | 457 | about 3:03 | about 3:20 |

Every case is well under the 5-minute limit. Time the final export before uploading.

## Recording order

1. Viewer A and Viewer B pages (shots 1, 3, 10).
2. Protect and refuse (shots 2, 8).
3. Label copies (4), then the text editor paste (5).
4. Trace the label copy (6), then Viewer A's copy (7), then the PDF (O3; Viewer A exports first).
5. Optional: Rovo (O1), then the switches, banner and Log (O2a to O2c).
6. Optional: Delete everything (O2d), always last.

## Open questions for Ibrahim

1. **What's on the site today?** I couldn't check it. Can you or Abdullah run PR #36's six "How to
   check it on the site" steps once and tell me what fails?
2. **The privacy shots (O2):** #49 calls them must-haves, but they aren't built. If they don't ship by
   20 Dec, the video has no responsible-by-design section, only shots 3 and 8. Is that acceptable, or
   do you want a caption card that says these are planned? (Saying they work when they don't would
   break the "function as depicted" rule.)
3. **Who records and who narrates?** The voice is written for one narrator.
4. **Account IDs on screen (shot 7):** keep, blur, or cut?
5. **Brand names in the voice (shot 5):** generic words, as drafted, or "Slack, Gmail, Google Docs" as
   in the old script?
6. **Rovo (O1):** if Rovo runs on Abdullah's site but the 11 test conversations haven't all passed by
   20 Dec, do we still leave it out? I'd say yes: no Rovo in the video, and no Best Agents bonus.
7. **PDF export (O3):** keep it in the cut? It works today and adds about 10 seconds.
8. **Recording day:** record after Abdullah re-vendors and deploys, so the meter shows 56 marks and the
   refusal has the new wording. Is 20 Dec still realistic for that?
