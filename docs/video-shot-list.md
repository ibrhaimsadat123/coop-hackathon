# Video shot list (#49)

Turns `docs/video-script.md` (#48) into shots you can record. Under 3 minutes, due 20 Dec.

**Acceptance rule (#49):** every number or text on screen comes from the app, never typed in. The
only things we add in editing are captions, the title card, the "what if they reword it?" and
"Isn't this EchoMark?" cards, and the difference highlights in shot 2.

## Roles used below

| Role | Who | Used for |
| --- | --- | --- |
| Author | The account that created the block | Label copies, Trace, Log, Rovo, switch on the section |
| Viewer A, Viewer B | Two other ordinary accounts | Seeing the banner and their own marked copy |
| Admin | A site admin account | The site switch |

## Status key

Status as of 14 Dec 2026, read from GitHub. "Open" means not merged.

| Item | What it gives the video | Status |
| --- | --- | --- |
| #13 (PR #36) | Real copies in Confluence, saved traces | Open. PR #36 is a draft. |
| #15 | Trace inside Confluence | Open |
| #14 | Real rewrite check (needed for shot 3) | Open |
| #37 (PR #38) | Decoder trace wording | Merged |
| #39 | Rovo agent, four actions | Open, due 19 Dec |
| #40 | Rovo agent instructions | Open |
| #42 | Label copies tab | Open, due 18 Dec |
| #43 | Log tab, Delete everything | Open, due 19 Dec |
| #44 | Viewer banner | Open, due 18 Dec |
| #45 | Two switches | Open, due 19 Dec |
| #46 | Custom trace screen | Open, due 20 Dec |
| #53, #54 | Stored fields, 90-day deletion | Open |

## Shot list

Times are from the script's own table. Voice-over is 363 words, about 2:25.

| Shot | Time | Script line (quoted) |
| --- | --- | --- |
| 1 | 0:00 to 0:08 | "You share a deal's board pack with five outsiders. A week later, it's online, word for word. Whose copy was it?" |
| 2 | 0:08 to 0:23 | "Leak Tracer, a Forge app for Confluence, gives each reader a copy worded slightly differently, with the same meaning. Each reader is told their copy is marked. It makes leaking risky, and catches the verbatim leak." |
| 3 | 0:23 to 0:36 | "What if they reword it? Rewording removes marks. When too few survive, the trace says inconclusive or gives a shortlist, not a guess. Real rewording isn't tested yet, so we claim verbatim leaks only." |
| 4 | 0:36 to 0:48 | "Isn't this EchoMark? EchoMark does this for email. We do it inside Confluence, rendered per reader at view time, with odds attached and an AI helper that explains the evidence." |
| 5 | 0:48 to 0:58 | "She types a label, Board member 3, and copies that recipient's text. The notice sits outside the text, so cutting it removes no marks." |
| 6 | 0:58 to 1:09 | "Say that copy leaks. Copying keeps the marks: we sent every swap through Slack, Gmail, Google Docs and even a phone photo, and 0 of 248 sentences changed." |
| 7 | 1:09 to 1:22 | "The author pastes the leak into Trace. The card names Board member 3, gives the odds of a wrong match, and shows the marks that matched. Every result says: evidence, not proof." |
| 8 | 1:22 to 1:36 | "Then the Rovo agent, Leak investigator. Only the author can use it. It quotes the decoder word for word, explains it in plain English, and drafts an investigation note. It never does its own maths." |
| 9a | 1:36 to 1:49 | "Leak Tracer is off until a site admin turns it on, and then each author turns it on for one section. Until both are on, nothing is marked and nothing is recorded." |
| 9b | 1:49 to 1:57 | "Every reader is told, every time: this copy is marked for you, and the app records that you viewed it." |
| 9c | 1:57 to 2:09 | "It keeps an account ID, the version and the time. No names, no emails. Only the author sees it, and records and saved traces delete themselves after 90 days." |
| 9d | 2:09 to 2:17 | "One click deletes everything, and then nothing can be traced." then the closing line: "It's a visible deterrent that viewers are told about, not hidden tracking." |
| 10 | 2:17 to 2:25 | "Leak Tracer. A visible deterrent for documents you share with outsiders. It makes leaking risky, and catches the verbatim leak." |

The split of scene 9 into 9a to 9d is ours. The script gives the whole scene 1:36 to 2:17, so each
sub-shot is sized by its word count. Adjust the cuts to the real read.

### What is on screen and what to do

| Shot | Page, macro or tab; who is logged in | Exact action | Must be read from the app (never typed) | Depends on |
| --- | --- | --- | --- | --- |
| 1 | Confluence page "Board pack: Project Harbor", with the demo memo in the protected section. **Viewer A.** | Open the page. Pause on the banner above the section and the first lines of the marked text. | The banner text and the marked copy as rendered for Viewer A. | #13, #44, #45. All open. |
| 2 | Two label copies, side by side (two windows or two tabs). **Author**, Label copies tab. | Show the copy for "Board member 1" next to the copy for "Board member 3". Keep the notice line in view under each. | Both copies and the notice line "This copy is individually marked for its recipient". Highlights are added in editing, on the words that really differ. If the real differences are not "in order to" / "to" and "reviewed" / "examined", highlight what differs. | #42 (open). Take these from the shot 5 recording. |
| 3 | The macro's **Trace tab**. **Author.** Cut-in caption "What if they reword it?" is added in editing. | Paste the reworded copy (see Before recording). Click Trace. Hold on the verdict card. | The verdict card exactly as the decoder gives it. Expected: "Inconclusive: the pasted text does not point to any one copy." Record what it really says; the voice covers inconclusive and shortlist. | #46, #15, #14. All open. |
| 4 | Plain caption card, no app. | Show the prior-art line as text: "EchoMark does this for email. We do it inside Confluence, rendered per reader at view time, with odds attached and an AI helper that explains the evidence." | Nothing from the app. No numbers on this card. | None (editing only). |
| 5 | Macro, **Label copies tab**. **Author.** | Type "Board member 3" in the label box. Click to make the copy. Click Copy. Keep the notice line, shown apart from the text, in view. | The copy text and the notice line "This copy is individually marked for its recipient". | #42. Open. |
| 6 | A plain email draft (any mail client). | Paste the copy from shot 5 into the draft, as if forwarding it. | The pasted text, as copied by the Copy button. The "0 of 248" figure is spoken only. If you want it on screen, show the real line in `docs/kill-report.md` (PR #35, not on this branch yet). Do not type it. | None for the app part. |
| 7 | Macro, **Trace tab**. **Author.** | Paste the full leaked text from shot 6. Click Trace. Show the verdict card, then scroll to the evidence table and "Evidence, not proof." | The verdict line ("Named: Board member 3. The odds of a wrong match are ..."), the odds, the evidence table, "Evidence, not proof." All are the decoder's own strings. The trace must be saved, so shot 8 can use it. | #46, #15, #13, #37 (merged). #46 and the rest open. |
| 8 | Rovo chat, agent "Leak investigator". **Author.** | Ask: "Explain my last trace on the board pack." Let the reply finish. Then scroll to the next steps and the draft investigation note. Cut the waiting time in editing. | The reply, which must quote the shot 7 verdict line word for word. Compare the two before you keep the take. | #39, #40. Both open, due 19 Dec. |
| 9a | Site settings, then the block. **Admin** first, then **Author.** | Admin: show the Leak Tracer site switch on. Author: show the switch on this section, on. Both states in view. | Both switch states, as the app shows them. | #45. Open, due 19 Dec. |
| 9b | The "Board pack: Project Harbor" page. **Viewer A.** | Open the page. Hold on the banner above the section. | The banner, exact text: "This copy is marked for you. Each reader sees slightly different wording, and this app records that your account viewed this version so a leak can be traced." | #44. Open, due 18 Dec. |
| 9c | Macro, **Log tab**. **Author.** | Open the Log tab. Hold on the list of views and the line below. | The list (account ID or looked-up name, version, time) and the line "Viewing records and saved traces are deleted after 90 days." Viewer A and Viewer B must already have viewed the page, so the log has rows. | #43, #53, #54. All open. |
| 9d | Macro, **Log tab**. **Author.** Caption added in editing. | Click "Delete everything". Show the confirmation. Confirm. Show the result (see note below). | The button, the confirmation text, and the app's own message afterwards. The caption (blocked pay and HR pages, a whistleblower check, a written reason plus a second approver) is added in editing. | #43. Open, due 19 Dec. |
| 10 | The page with the banner, then a title card. **Viewer A.** | Open the page again with the banner in view, then cut to the title card: "Leak Tracer", the pitch line, the repo link. | The banner. The title card is editing only. | #44, #13. Open. |

Notes on specific shots:

- **Shot 1 and shot 10 need a viewer.** The author does not see the banner on their own view of the
  original (#44), so these must be recorded as Viewer A.
- **Shot 9c, names.** The voice says "No names, no emails." The app stores only account IDs (ADR 0002),
  but #43 says the Log tab shows names looked up when it is shown. If the screen shows a display name,
  the line and the screen disagree. TBD (needs #43): confirm with Abdullah what the Log shows. If it
  shows names, change the voice to "It stores an account ID, the version and the time. Names are
  looked up only when the author opens the log." Keep the word count the same or lower.
- **Shot 9d, after Delete everything.** #43 says a trace afterwards says there is nothing to trace.
  Showing that message backs the line "then nothing can be traced". TBD (needs #43): confirm the exact
  message. Record 9d last, because it destroys the demo data.
- **Shot 3 is the riskiest.** The real rewrite check (#14) is not done, so what the decoder says about
  a reworded copy is unknown. If it still names the right copy, reword more heavily until too few
  marks survive. Never edit the card.
- **Shot 6 and the number.** The 0 of 248 figure is from the channel test in `docs/kill-report.md`,
  not from the app. It is spoken, not read off a Confluence screen. If it appears on screen, it must
  be the real report text.

## 1. Before recording

### Accounts

| Account | Needs |
| --- | --- |
| Author | Creates the block. Only this account sees Label copies, Trace, Log and can use the Rovo agent. |
| Viewer A | An ordinary signed-in account. Opens the page for shots 1, 9b and 10. |
| Viewer B | A second ordinary account. Opens the page once so the log has a second row (shot 9c). Not seen in any other shot. |
| Admin | A site admin on the demo site. Only for the site switch (shot 9a). |

Page editors are not authors (PLAN.md). Do not use the admin as the author, or shot 9a will not show
two different people.

### Demo document

- The two-page demo memo: `sim/fixtures/demo-memo.txt`. Use all of it. A short excerpt carries too
  few marks to name anyone.
- Put it in the protected section of a page titled "Board pack: Project Harbor".
- Do not retype or trim it. The decoder needs the exact text.

### Site settings

1. Admin turns the Leak Tracer site switch on (#45).
2. Author turns the section switch on for the board pack block (#45).
3. Check Viewer A sees the banner and a marked copy. With either switch off, they see a plain message
   and nothing is marked or logged.

TBD (needs #45): whether turning a switch off and on again keeps the existing copies and log. If it
does not, record the toggling in shot 9a on a spare section, not on the demo block.

### Leaked copy for the trace demo

1. Author opens Label copies and makes at least five label copies: Board member 1, Board member 2,
   Board member 3, Outside counsel, Adviser. With one copy, the card says "There is no other
   candidate to compare with."
2. Copy the Board member 3 copy with the Copy button. This is the leak. Paste it into an email draft
   (shot 6). Keep it as a text file for shot 7.
3. For shot 3, make a reworded copy of the same text: paste the Board member 3 copy into a rewriting
   tool or edit it by hand, keep the meaning, change many words. Run a trace once, off camera, and
   read the answer. If it names Board member 3, reword more heavily. Keep it only when the decoder
   says inconclusive or gives a shortlist.
4. Clear any trace you ran off camera if the app lets you, so shot 8 asks about the shot 7 trace, the
   last one saved.
5. Have Viewer A and Viewer B each open the page once before shot 9c.

### Recording order

Record in this order, not in script order:

1. Switches on (9a), then Viewer A page and banner (1, 9b, 10), then Viewer B view.
2. Label copies (5, 2), then the email paste (6).
3. Trace the reworded copy (3), then the real leak (7).
4. Rovo (8).
5. Log tab (9c).
6. Delete everything (9d), last.

## 2. Must-have shots

The responsible-by-design screen is never cut. All four of these shots stay, under any fallback.

| Shot | Must be visible |
| --- | --- |
| 9a | The site admin switch on, and the author's section switch on. |
| 9b | The banner above the section, exact text from #44. |
| 9c | The Log tab with its rows, and the 90-day line. |
| 9d | The "Delete everything" button and its confirmation, and the caption on safeguards we describe but have not built. |

Also never cut: shot 10, because its closing words carry the pitch line, and the notice line in shots
2 and 5, because "each reader is told" is the wording rule.

If time is short, trim words from other scenes, not from 9a to 9d. Scene 9 is about 41 seconds.

## 3. Fallbacks

Cut in this order. Each one has its own total, so you can see the video stays under 3:00.

### Fallback 1: no Rovo agent (#39 or #40 not built by 19 Dec)

Cut shot 8 (1:22 to 1:36, 35 words).

| Item | Change |
| --- | --- |
| Replacement shot | None. Go straight from shot 7 to shot 9a. If 7 feels short, hold on the evidence table and "Evidence, not proof." for 2 or 3 seconds with no new voice. |
| Narration change | Shot 4 loses "and an AI helper that explains the evidence". New shot 4 voice: "Isn't this EchoMark? EchoMark does this for email. We do it inside Confluence, rendered per reader at view time, with odds attached." (8 fewer words.) Change the prior-art card to match. |
| Other places to fix | The editing note on scene 9 ("after the trace and the Rovo explanation") only affects the notes. No voice line mentions Rovo anywhere else. |
| New voice-over | 363 - 35 - 8 = 320 words, about 2:08 |
| Cost | The Rovo bonus prize story is gone from the video. Say so in the Devpost text. That is a decision for #50, not for this shot list. |

### Fallback 2: no custom trace screen (#46), as well as no Rovo

Cut next. Show the trace in the plain macro view instead.

| Item | Change |
| --- | --- |
| Replacement shot | Shots 3 and 7 are recorded in the macro's standard Trace tab. Same actions: paste, click Trace. Zoom the browser to about 150% so the verdict line and the table are readable. The strings are the same ones the decoder gives (#37, merged). |
| Narration change | Shot 7: "The card names Board member 3" becomes "The result names Board member 3". Same word count. Everything else stays. |
| What to check on screen | The plain view still shows the verdict line, the odds, the evidence table and "Evidence, not proof." If one is missing, that is an #15 problem, not an editing fix. TBD (needs #15). |
| New voice-over | Same as fallback 1, 320 words, about 2:08 |

If only #46 is missing and Rovo is built, use the Fallback 2 change alone and keep shot 8. Voice-over stays 363 words, about 2:25.

If #15 (trace inside Confluence) is also not built, shots 3, 7 and 8 cannot be recorded with
anything planned. There is no fallback for that in the plan. TBD (needs #15).

## 4. Runtime check

| Case | Voice-over | Read time | With title card (about 5 s) |
| --- | --- | --- | --- |
| Full plan, shots 1 to 10 | 363 words | about 2:25 at 150 words a minute | about 2:30 |
| Full plan, slow read | 363 words | about 2:36 at 140 words a minute | about 2:41 |
| Fallback 1 (no Rovo) | 320 words | about 2:08 | about 2:13 |
| Fallback 2 (no Rovo, plain trace view) | 320 words | about 2:08 | about 2:13 |

Every case is under 3:00. The worst case, the slow read of the full plan, leaves about 19 seconds.
The title card sits after shot 10's voice and needs no narration. Nothing in the plan adds silent
screen time beyond that, so do not let a Rovo reply or a slow Confluence load run long. Cut the
waiting in editing. Time the final export before upload.

Add up the final cut with a stopwatch against this table. The export must be under 3:00 for Devpost.
