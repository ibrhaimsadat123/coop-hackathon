# Shot list: Leak Tracer video (draft 4, 19 Dec 2026)

For recording day, 20 Dec. It goes with `submission/VIDEO-SCRIPT.md` (draft 3): same shot numbers,
same voice. It replaces `docs/video-shot-list.md` on PR #69, which follows the older script.

**Rule (#49):** everything in the "Read from the app" column must come from the screen, never typed.
Editing adds only the title card, captions, the EchoMark card and the highlights in shot 4.

**[CHECK]** marks a shot that depends on the deploy in #93 (the Log tab from #90, and the trace screen
from #91, both merged 19 Dec) or on Rovo. Record it only if that works on the site that day.

**The Trace tab is now the trace screen (#91).** It shows the banner with "Readers of this section see
this banner.", then "Trace a leak" and the paste box. After **Trace** it runs a short scan of the real
steps (Esc skips it), then the verdict. The per-copy marks and odds are under **[ How we know ]**,
which is closed until clicked.

"After #93" in the Needs column means the merged app (146b185 or later) is deployed. The site's 4.3.0
(9bc18a7) has the trace screen but not the Log tab.

## Accounts

| Account | Used in | Notes |
| --- | --- | --- |
| Admin | 3 | Site admin. Only for **Leak Tracer on for this site**. Not the author. |
| Author | 2, 3, 5, 7–10, 11a, R, P | Adds the block and protects it straight away, so nobody else becomes its author. |
| Viewer A | 1, 4, 10, 12, P | Test account. Its account ID appears in Trace and the Log. |
| Viewer B | 4 | Test account. Opens the page once before shot 4. |

## Shots

| Shot | Page or tab; who | Action | Read from the app (never typed) | Needs |
| --- | --- | --- | --- | --- |
| 1 | "Board pack: Project Harbor"; **Viewer A** | Open the page and scroll slowly. | The banner and Viewer A's copy. | 3.0.0 |
| 2 | New block, Text tab; **Author** | Paste the memo, click **Check this text**. Untick one swap spot, wait for the meter to recount, tick it again. | The meter line (expected: "56 marks, tells apart 7,017,947 copies at 1 in 100,000, a leak needs about 40 sentences") and the tick boxes. | 3.0.0 (#88) |
| 3 | Leak Tracer settings page, **Admin**; then the block, **Author** | Admin: show **Leak Tracer on for this site** ticked. Author: tick **Leak Tracer on for this section**, click **Protect this section**. | Both switches, and "You are the author." | 3.0.0 (#89) |
| 4 | Same page; **Viewer A** and **Viewer B** side by side | Hold on the banner, then the text. | Banner: "This copy is marked for you. Each reader sees slightly different wording, and this app records that your account viewed this version so a leak can be traced." Both copies. Highlights only on words that really differ. | 3.0.0 (#85) |
| 5 | **Label copies** tab; **Author** | Type "Board member 3", click **Make copy**, then **Copy**. | The copy, and the notice line shown apart from it: "This copy is individually marked for its recipient". | 3.0.0 (#86) |
| 6 | Plain text editor, no brand visible | Paste the Board member 3 copy. | The pasted text. The caption is the kill report's own line, copied, not typed from memory: "Total: 0 of 248 changed." (`docs/kill-report.md`, channel test, from PR #35, merged). | None |
| 7 | **Trace** tab (trace screen); **Author** | Paste the leak, click **Trace**, let the scan run. Click **[ How we know ]**. | "Named: Board member 3. The odds of a wrong match are …" (the decoder's own odds), the table of copies with Marks and Odds of a wrong match, "Evidence, not proof." | 4.3.0 (#91) |
| 8 | **Trace** tab (trace screen); **Author** | Paste Viewer A's copy, click **Trace**, let the scan run. | The verdict naming Viewer A's account ID. | 4.3.0 (#91) |
| 9 | Spare block, Text tab; **Author** | Paste one short paragraph, click **Check this text**. | The refusal and its reason. The "Reworded?" caption is editing only. | 3.0.0 (#76) |
| 10 | The block, **Author**; the page, **Viewer A** | Author unticks **Leak Tracer on for this section**; Viewer A reloads. Author ticks it again; Viewer A reloads. | "This section is paused" for Viewer A, then the same copy as before. Check one swapped sentence matches. | 3.0.0 (#89) |
| 11 | Caption card | The EchoMark line. | Nothing from the app. | None |
| 12 | The page, **Viewer A**; then the end card | Hold on the banner, cut to the end card. | The banner. | 3.0.0 |
| 11a | **Log** tab on a spare section; **Author** | Show the log (label copies by label; viewers by account ID only, with version and latest view; saved traces) and the 90-day line, click **Delete everything**, read the warning, click **Yes, delete everything**. | The log rows, "Viewing records and saved traces are deleted after 90 days.", the warning ("… After that, no copy of any version can be traced. It cannot be undone."), then the section's message: "You deleted everything in this section on …. Paste a text to protect it again." The tabs are gone after this, so there is no Trace to film. | `[CHECK: after #93]` |
| R | Rovo chat, "Leak investigator"; **Author** | Ask "Explain my last trace on the board pack." Cut the waiting. | The reply, which must quote shot 7's verdict line word for word. | `[CHECK: Rovo runs on the site and the #40 conversations pass]` |
| P | PDF export, **Viewer A**; **Trace**, **Author** | Export the page to PDF, copy its text, trace it on the trace screen. | The verdict naming Viewer A's account ID. | 4.3.0 (#12 re-run) |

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

## Recording order

1. Shot 3, the Admin half.
2. Shots 2 and 3, the Author half.
3. Shots 1, 4 and 12, Viewer A and Viewer B.
4. Shot 5, then 6.
5. Shot 7, then 8, then P.
6. Shot 9 on the spare block.
7. Shot 10.
8. `[CHECK]` Shot R.
9. `[CHECK]` Shot 11a on a spare section. Always last: it destroys that section's data.

## If something fails on the day

- **Shot 7 names the wrong copy or gives a shortlist:** stop and tell Ibrahim. It's a bug; never fix
  it in editing.
- **Shot 10 gives Viewer A different wording after turning back on:** drop the "same copy" line from
  the voice and tell Abdullah (it breaks what we agreed on #45).
- **Any [CHECK] shot doesn't work:** leave it out. The core cut doesn't depend on it, and the
  write-up's matching `[CHECK]` blocks come out too.
