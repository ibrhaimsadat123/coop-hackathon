# Shot list: Leak Tracer video (draft 5, 20 Dec 2026)

# Recording plan

Two parts. **Part A** is everything on the dev site and can be filmed as soon as Ibrahim's invite and
the recording page are ready. **Part B** is Rovo on the demo site, filmed separately, and only if
the agent runs there by **21 Dec, 4 PM PKT** (#93). If it doesn't, skip Part B and submit
`WRITEUP-NO-ROVO.md`. The full wording for each shot is in "Shots" further down.

**Who is at the keyboard.** Each account can only be filmed by the person who can log in to it:
- **Ibrahim:** Admin and Viewer B.
- **Abdullah:** Author (his own account) and Viewer A (his second account).

So Abdullah records the Author and Viewer A shots, or shares his screen while Ibrahim records. Shots
6 and 11 are editing only.

## Part A: dev site (development 4.4.0)

**Pages** (all in one space on the dev site):
- **Board pack:** "Board pack: Project Harbor", the recording page Abdullah sets up. It holds the
  block, protected by Author with the demo memo (`sim/fixtures/demo-memo.txt`), and the five label
  copies, including "Board member 3".
- **Protect page:** a page with a new, empty Leak Tracer block, for filming the protect steps. It is
  also the spare section that gets deleted in 11a.
- **Short-text page:** a page with a second empty block, for the refusal in shot 9.

**Before filming:**
1. Abdullah invites Ibrahim and makes him a site admin.
2. **Leak Tracer on for this site** is ticked.
3. Viewer A and Viewer B have each opened Board pack once, so both are on record.
4. The memo is ready to paste.

| Order | Shot | Page | At the keyboard (account) | Action |
| --- | --- | --- | --- | --- |
| A1 | 3 (first half) | Confluence settings → **Leak Tracer** | Ibrahim (Admin) | Show **Leak Tracer on for this site** ticked. |
| A2 | 2 | Protect page, **Text** tab | Abdullah (Author) | Paste the memo, click **Check this text**. Untick one swap spot, wait for the meter to recount, tick it again. |
| A3 | 3 (second half) | Protect page, same block | Abdullah (Author) | Tick **Leak Tracer on for this section**, click **Protect this section**. Hold on "You are the author." |
| A4 | 1 | Board pack | Abdullah (Viewer A) | Open the page and scroll slowly over the banner and the text. |
| A5 | 4 | Board pack, two windows side by side | Abdullah (Viewer A) and Ibrahim (Viewer B), one screen each, put side by side in editing | Hold on the banner, then the text. |
| A6 | 12 | Board pack | Abdullah (Viewer A) | Hold on the banner (for the ending). |
| A7 | 5 | Board pack, **Label copies** tab | Abdullah (Author) | Type "Board member 3", click **Make copy**, then **Copy**. |
| A8 | 6 | A plain text editor, no brand visible | Abdullah (from A7's clipboard) | Paste the Board member 3 copy. |
| A9 | 7 | Board pack, **Trace** tab | Abdullah (Author) | Paste the Board member 3 copy, click **Trace**, let the scan run, click **[ How we know ]**. |
| A10 | 8 | Board pack, **Trace** tab | Abdullah (Viewer A, then Author) | Off camera: as Viewer A, select the block's text and copy it. On camera, as Author: paste it, click **Trace**, let the scan run. |
| A11 | P | Board pack, then **Trace** | Abdullah (Viewer A, then Author) | As Viewer A: export the page to PDF, copy the PDF's text. As Author: paste it into **Trace**, click **Trace**. |
| A12 | 9 | Short-text page, **Text** tab | Abdullah (Author) | Paste one short paragraph, click **Check this text**. Hold on the refusal. |
| A13 | 10 | Board pack: block as Author, page as Viewer A | Abdullah (both windows) | Author unticks **Leak Tracer on for this section**; Viewer A reloads ("This section is paused"). Author ticks it again; Viewer A reloads (same copy). |
| A14 | 11a | Protect page, **Log** tab | Abdullah (Author) | Off camera first: make one label copy and trace it once, so the Log has rows. On camera: show the Log and the 90-day line, click **Delete everything**, read the warning, click **Yes, delete everything**, hold on "You deleted everything in this section on …". **Always last**: it can't be undone. |

Shot 11 (the EchoMark card) and the shot 6 caption are added in editing.

## Part B: demo site (Rovo), by 21 Dec, 4 PM PKT

Only if Leak investigator runs on the demo site (steps on #93). Abdullah is at the keyboard as the
demo-site author, unless Ibrahim can be invited there.

| Order | Shot | Page | At the keyboard (account) | Action |
| --- | --- | --- | --- | --- |
| B1 | R0 | Demo site: Confluence settings → **Leak Tracer**, then a page "Board pack: Project Harbor" | Abdullah (demo-site author) | Tick **Leak Tracer on for this site**. Add the block, paste the memo, protect it. On **Label copies** make "Board member 3". Paste that copy into **Trace** and click **Trace**. Write down the verdict's first line. Can be off camera. |
| B2 | R | Demo site, **Chat** → Leak investigator | Abdullah (demo-site author) | Off camera: agent selector → **Browse agents** → **Leak investigator** → **Enable**. On camera: ask "Explain my last trace on the board pack." Keep the take only if the reply quotes B1's verdict line word for word. |
| B3 | R2 | Same chat | Abdullah (demo-site author) | Ask "Who received a copy of the board pack?" Optional. Keep only if it calls them people who received a copy, not suspects. |

# Shot details

It goes with `submission/VIDEO-SCRIPT.md` (draft 5): same shot numbers,
same voice. It replaces `docs/video-shot-list.md` on PR #69, which follows the older script.

**Rule (#49):** everything in the "Read from the app" column must come from the screen, never typed.
Editing adds only the title card, captions, the EchoMark card and the highlights in shot 4.

## Two sites

Every shot says which site it is filmed on.

- **Dev site:** Abdullah's Confluence development site, running `main` as development version
  **4.4.0** (deployed 20 Dec, #93). Everything except Rovo is filmed here. The Log tab and the trace
  screen are both on it.
- **Demo site:** a Forge demo site, which Atlassian's docs say comes with Rovo. Our dev site has no
  Rovo, so the Rovo shots (R0, R, R2) are filmed here. Steps to get it are on #93. It has its own
  pages and data, so the Rovo shots use a trace saved on the demo site (R0), not shot 7's.

**[CHECK]** marks a shot that depends on Rovo running on the demo site and on the #40 test
conversations passing. Record it only if that works on the day.

**The Trace tab is now the trace screen (#91).** It shows the banner with "Readers of this section see
this banner.", then "Trace a leak" and the paste box. After **Trace** it runs a short scan of the real
steps (Esc skips it), then the verdict. The per-copy marks and odds are under **[ How we know ]**,
which is closed until clicked.

## Accounts

| Account | Used in | Notes |
| --- | --- | --- |
| Demo-site author | R0, R, R2 | On the demo site only. The account that provisions it and installs the app there: Abdullah, who owns the app. |
| Admin | 3 | Ibrahim's account, a site admin on the dev site. Only for **Leak Tracer on for this site**. Not the author. |
| Author | 2, 3, 5, 7–10, 11a, P | On the dev site. Adds the block and protects it straight away, so nobody else becomes its author. |
| Viewer A | 1, 4, 10, 12, P | Test account. Its account ID appears in Trace and the Log. |
| Viewer B | 4 | Ibrahim's account, invited to the dev site. Opens the page once before shot 4. |

## Shots

| Shot | Page or tab; who | Action | Read from the app (never typed) | Site |
| --- | --- | --- | --- | --- |
| 1 | "Board pack: Project Harbor"; **Viewer A** | Open the page and scroll slowly. | The banner and Viewer A's copy. | Dev site (4.4.0) |
| 2 | New block, Text tab; **Author** | Paste the memo, click **Check this text**. Untick one swap spot, wait for the meter to recount, tick it again. | The meter line (expected: "56 marks, tells apart 7,017,947 copies at 1 in 100,000, a leak needs about 40 sentences") and the tick boxes. | Dev site (4.4.0) |
| 3 | Leak Tracer settings page, **Admin**; then the block, **Author** | Admin: show **Leak Tracer on for this site** ticked. Author: tick **Leak Tracer on for this section**, click **Protect this section**. | Both switches, and "You are the author." | Dev site (4.4.0) |
| 4 | Same page; **Viewer A** and **Viewer B** side by side | Hold on the banner, then the text. | Banner: "This copy is marked for you. Each reader sees slightly different wording, and this app records that your account viewed this version so a leak can be traced." Both copies. Highlights only on words that really differ. | Dev site (4.4.0) |
| 5 | **Label copies** tab; **Author** | Type "Board member 3", click **Make copy**, then **Copy**. | The copy, and the notice line shown apart from it: "This copy is individually marked for its recipient". | Dev site (4.4.0) |
| 6 | Plain text editor, no brand visible | Paste the Board member 3 copy. | The pasted text. The caption is the kill report's own line, copied, not typed from memory: "Total: 0 of 248 changed." (`docs/kill-report.md`, channel test, from PR #35, merged). | None: a plain text editor |
| 7 | **Trace** tab (trace screen); **Author** | Paste the leak, click **Trace**, let the scan run. Click **[ How we know ]**. | "Named: Board member 3. The odds of a wrong match are …" (the decoder's own odds), the table of copies with Marks and Odds of a wrong match, "Evidence, not proof." | Dev site (4.4.0) |
| 8 | **Trace** tab (trace screen); **Author** | Paste Viewer A's copy, click **Trace**, let the scan run. | The verdict naming Viewer A's account ID. | Dev site (4.4.0) |
| 9 | Spare block, Text tab; **Author** | Paste one short paragraph, click **Check this text**. | The refusal and its reason. The "Reworded?" caption is editing only. | Dev site (4.4.0) |
| 10 | The block, **Author**; the page, **Viewer A** | Author unticks **Leak Tracer on for this section**; Viewer A reloads. Author ticks it again; Viewer A reloads. | "This section is paused" for Viewer A, then the same copy as before. Check one swapped sentence matches. | Dev site (4.4.0) |
| 11 | Caption card | The EchoMark line. | Nothing from the app. | None (editing) |
| 12 | The page, **Viewer A**; then the end card | Hold on the banner, cut to the end card. | The banner. | Dev site (4.4.0) |
| 11a | **Log** tab on a spare section; **Author** | Show the log (label copies by label; viewers by account ID only, with version and latest view; saved traces) and the 90-day line, click **Delete everything**, read the warning, click **Yes, delete everything**. | The log rows, "Viewing records and saved traces are deleted after 90 days.", the warning ("… After that, no copy of any version can be traced. It cannot be undone."), then the section's message: "You deleted everything in this section on …. Paste a text to protect it again." The tabs are gone after this, so there is no Trace to film. | Dev site (4.4.0) |
| R0 | Demo site: Leak Tracer settings, then a page "Board pack: Project Harbor"; **Demo-site author** | Off camera, or as a short establishing shot: tick **Leak Tracer on for this site**; add the block, paste the memo, protect it; on **Label copies** make "Board member 3"; paste that copy into **Trace** and click **Trace**. This saves the trace that R explains. | The Named verdict for Board member 3. Write its first line down word for word, for checking R. | Demo site |
| R | Demo site, Rovo chat, agent "Leak investigator"; **Demo-site author** | Off camera first: **Chat** in the top menu, the agent selector, **Browse agents**, **Leak investigator**, **Enable**. On camera: pick it and ask "Explain my last trace on the board pack." Cut the waiting. | The reply. It must quote R0's verdict line word for word; compare before keeping the take. | Demo site `[CHECK: Rovo runs there and the #40 conversations pass]` |
| R2 | Same chat; **Demo-site author** | Ask "Who received a copy of the board pack?" | The reply listing the labels and account IDs that were given a copy. Keep it only if it calls them people who received a copy, not suspects. Optional, for length. | Demo site `[CHECK: as R]` |
| P | PDF export, **Viewer A**; **Trace**, **Author** | Export the page to PDF, copy its text, trace it on the trace screen. | The verdict naming Viewer A's account ID. | Dev site (4.4.0) |

## Notes from #94 (19 Dec)

- **Trace shots (7, 8, P):** the trace screen runs a short scan before the verdict. Let it run on
  camera (Esc skips it) and cut in editing if needed. Never edit the verdict.
- **Names:** the Log and Trace show account IDs only. No name is ever looked up (#87), which matches
  "We never look up names, only account IDs" in shot 8.
- **No reworded trace on screen:** #69 had a shot tracing a reworded copy. Draft 4 replaces it with
  the short-text refusal and the "Reworded?" caption (shot 9), because the real rewrite check (#14)
  hasn't run. If a reworded trace is ever added, record it on the trace screen and keep whatever it
  says.
- This file replaces `docs/video-shot-list.md` on #69.
- **Site per shot (20 Dec):** the dev site has no Rovo, so the Rovo shots moved to a Forge demo site.
  Every row now names its site.

## Recording order

1. Shot 3, the Admin half.
2. Shots 2 and 3, the Author half.
3. Shots 1, 4 and 12, Viewer A and Viewer B.
4. Shot 5, then 6.
5. Shot 7, then 8, then P.
6. Shot 9 on the spare block.
7. Shot 10.
8. Shot 11a on a spare section of the dev site. Always last on the dev site: it destroys that
   section's data.

**On the demo site** (any time, on its own): R0, then `[CHECK]` R, then `[CHECK]` R2.

## If something fails on the day

- **Shot 7 names the wrong copy or gives a shortlist:** stop and tell Ibrahim. It's a bug; never fix
  it in editing.
- **Shot 10 gives Viewer A different wording after turning back on:** drop the "same copy" line from
  the voice and tell Abdullah (it breaks what we agreed on #45).
- **Rovo doesn't show on the demo site, or R doesn't quote R0's verdict word for word:** leave R and
  R2 out and tell Ibrahim. The write-up's Rovo parts then have to say the agent hasn't run live.
- **Any [CHECK] shot doesn't work:** leave it out. The core cut doesn't depend on it, and the
  write-up's matching `[CHECK]` blocks come out too.
