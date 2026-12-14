# Video script

Under 3 minutes. The full script is in "Script" below; it follows the wording rule, and scene 9 is the
responsible-by-design screen as written further down.

## Wording rule (decided 14 Dec 2026, #52)

Leak Tracer is **"a visible deterrent that viewers are told about"**. It is never hidden tracking.
The same rule applies to the video, the README, the Devpost entry and the Rovo agent's answers.

| Say | Don't say |
| --- | --- |
| a visible deterrent that viewers are told about | hidden, invisible, secret or silent marking |
| makes leaking risky, and catches the verbatim leak | catches every leak |
| each reader is told their copy is marked | monitor, surveil, spy on, watch your staff |
| records that an account viewed this version | tracks what people do |
| evidence, not proof | proves who leaked, guilty, catches the culprit |
| off until a site admin and the author turn it on | always on, automatic, works in the background |

The swaps are hard to spot, but the fact that copies are marked is never hidden. Whenever the video
says the wording is "hard to spot", it shows the banner in the same shot.

## Script

Ten scenes. Times assume about 150 spoken words a minute. Voice-over: 365 words, about
2:26 read aloud (about 2:36 at 140 words a minute). Leave the last seconds for the title card.

The first minute answers the two questions judges will ask: "what if they reword it?" (scene 3) and
"isn't this EchoMark?" (scene 4). The demo then leads with the label path: a copy sent to an
outsider, not a member of staff.

| # | Time | On screen | Voice-over |
| --- | --- | --- | --- |
| 1 | 0:00 to 0:08 (21 words) | A Confluence page, "Board pack: Project Harbor" (made up for the demo). The protected section has the banner above it. | You share a deal's board pack with five outsiders. A week later, it's online, word for word. Whose copy was it? |
| 2 | 0:08 to 0:23 (36 words) | Two label copies side by side, the few words that differ highlighted ("in order to" / "to", "reviewed" / "examined"). The notice line stays in the shot. (Label copies have no banner; that is only on the Confluence page.) | Leak Tracer, a Forge app for Confluence, gives each reader a copy worded slightly differently, with the same meaning. Each reader is told their copy is marked. It makes leaking risky, and catches the verbatim leak. |
| 3 | 0:23 to 0:37 (36 words) | Caption: "What if they reword it?" Then the Trace tab with a reworded copy pasted in. The verdict card shows the decoder's real answer, expected "Inconclusive: the pasted text does not point to any one copy." | What if they reword it? Rewording removes marks. When too few survive, the trace says inconclusive or gives a shortlist. It never named the wrong person in 100,000 simulated traces. Our tests cover verbatim leaks only. |
| 4 | 0:37 to 0:49 (30 words) | Caption: "Isn't this EchoMark?" Then the prior-art line as text on screen. | Isn't this EchoMark? EchoMark does this for email. We do it inside Confluence, rendered per reader at view time, with odds attached and an AI helper that explains the evidence. |
| 5 | 0:49 to 0:59 (24 words) | The author's view, Issue copy tab. She types "Board member 3", clicks to make the copy, then the Copy button. The notice line "This copy is individually marked for its recipient" is shown apart from the text. | She types a label, Board member 3, and copies that recipient's text. The notice sits outside the text, so cutting it removes no marks. |
| 6 | 0:59 to 1:10 (28 words) | The copied text pasted into a plain email draft, as if forwarded on. | Say that copy leaks. Copying keeps the marks: we sent every swap through Slack, Gmail, Google Docs and even a phone photo, and 0 of 248 sentences changed. |
| 7 | 1:10 to 1:23 (32 words) | Trace tab. The author pastes the leaked text and clicks Trace. The verdict card: "Named: Board member 3. The odds of a wrong match are …" (the decoder's own odds), the evidence table, and "Evidence, not proof." | The author pastes the leak into Trace. The card names Board member 3, gives the odds of a wrong match, and shows the marks that matched. Every result says: evidence, not proof. |
| 8 | 1:23 to 1:37 (35 words) | Rovo chat with the "Leak investigator" agent. The author asks "Explain my last trace on the board pack." The reply quotes the verdict line word for word, then lists next steps and a draft investigation note. | Then the Rovo agent, Leak investigator. Only the author can use it. It quotes the decoder word for word, explains it in plain English, and drafts an investigation note. It never does its own maths. |
| 9 | 1:37 to 2:18 (103 words) | The responsible-by-design screen: four shots, exactly as written in the next section (both switches, the banner, the Log tab with the 90-day line, Delete everything). The required caption with the safeguards we describe but haven't built, during shot 4. | The four voice lines and the closing line from "Responsible-by-design screen" below, word for word. |
| 10 | 2:18 to 2:26 (20 words) | The page with the banner, then a title card: "Leak Tracer", the pitch line, and the repo link. | Leak Tracer. A visible deterrent for documents you share with outsiders. It makes leaking risky, and catches the verbatim leak. |

### Where the numbers come from

Every number in the voice-over is from `docs/kill-report.md` (PR #35):

- "0 of 248 sentences changed": the 4-channel test (Slack, Gmail, Google Docs, phone photo).
- "never named the wrong person in 100,000 simulated traces": 0 innocents named in 100,000 traces with the leaker among the
  candidates, at both 1.2% and at 5%, the kill report's stand-in for rewording.
- "Our tests cover verbatim leaks only": the channel test measures copy-paste and phone photos only;
  deliberate rewording is not covered. At 5% the leaker is still named in 92.5% of runs, but 19 of 20
  succeed only about 57% of the time, so we don't claim it.
- "90 days": the 14 Dec decision (#52, #54).

The odds on the verdict card are read off the screen, never spoken as a number of our own.

### Recording notes

- Issue at least five label copies before scene 7 (for example Board member 1 to 3, Outside counsel,
  Adviser). With one copy, the card says "There is no other candidate to compare with."
- Leak the whole demo document (`sim/fixtures/demo-memo.txt`, about two pages). A short excerpt
  carries too few marks to name anyone.
- For scene 3, record what the decoder really says about the reworded copy. The voice covers both
  inconclusive and a shortlist. If it still names the right copy, reword more heavily until too few
  marks survive.
- Every verdict line on screen must be the decoder's own text, unedited.

## Responsible-by-design screen

About 40 seconds, after the trace and the Rovo explanation. Four shots, in this order:

1. **Both switches.** The site admin setting, switched on, then the author's switch on the section.
   Voice: "Leak Tracer is off until a site admin turns it on, and then each author turns it on for
   one section. Until both are on, nothing is marked and nothing is recorded."
2. **The banner,** as a viewer sees it above the section. Voice: "Every reader is told, every
   time: this copy is marked for you, and the app records that you viewed it."
3. **The log.** The author's Log tab, with the line "Viewing records and saved traces are deleted after 90 days."
   Voice: "It keeps an account ID, the version and the time. No names, no emails. Only the author
   sees it, and records and saved traces delete themselves after 90 days."
4. **Delete everything.** The button and its confirmation. Voice: "One click deletes everything,
   and then nothing can be traced."

Closing line for the screen: "It's a visible deterrent that viewers are told about, not hidden
tracking."

Required on-screen caption (no voice time) during shot 4: the safeguards we describe but haven't
built (blocked pay and HR pages, a whistleblower check, a written reason plus a second approver).

## Screens the video shows (for Abdullah to check)

| Scene | Screen | Built by |
| --- | --- | --- |
| 1, 10 | A Confluence page with a protected section and the banner above it | #13 (real copies, PR #36), #44 (banner) |
| 2 | Two label copies side by side, differences highlighted | #42 (label copies). The highlight is added in editing. |
| 2, 5 | The notice line "This copy is individually marked for its recipient", apart from the marked text | #42 |
| 3 | Trace tab with a reworded paste and its verdict card | #46 (trace screen), #15 (trace in Confluence). The reworded result needs the rewrite check in #14. |
| 3, 4, 10 | Captions and the title card | Editing only, no app work. |
| 5 | Issue copy tab: label box, make the copy, Copy button | #42 |
| 6 | The copy in an email draft | Any mail client, no app work. |
| 7 | Trace tab: paste box, verdict card, evidence table, "Evidence, not proof." | #46, #15, with the decoder wording from #37 (PR #38) |
| 8 | Rovo chat with "Leak investigator" explaining a saved trace | #39 (the four actions), #40 (instructions) |
| 9 | Site admin switch, then the author's switch on the section | #45 |
| 9 | The banner as a viewer sees it | #44 |
| 9 | Log tab: account ID, version and time per view, and the line "Viewing records and saved traces are deleted after 90 days." | #43, #53, #54 |
| 9 | "Delete everything" and its confirmation | #43 |
| 9 | Caption: the safeguards we describe but haven't built | Editing only, no app work. |

Not shown on screen: the Swaps & capacity tab (#41) and personal data reporting (#55).

## Before recording

- [ ] Abdullah confirms that each of the four shots exists in the app: switches #45, banner #44,
      log #43 with the 90-day line from #54, and Delete everything #43.
- [ ] Abdullah confirms every screen in the table above exists.
- [ ] No line in the script uses a word from the "Don't say" column.
- [ ] A timed read-through comes in under 3 minutes.
