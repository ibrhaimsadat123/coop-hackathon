---
version: 1
slug: "ui-trace-screen-index-html"
primary_target: "ui/trace-screen/index.html"
related_targets: []
---

# Surface: trace screen (ui/trace-screen)

- **Scope:** one Forge Custom UI screen. It shows the privacy banner, a paste area with Trace, the verdict stage, the evidence ("How we know"), and the controls card (view log, two switches, Delete everything).
- **Mode:** Operate.
- **Audience:** the section's author, who has found a leak. Hackathon judges watch it in the demo video.
- **Job:** paste a leaked passage and learn which copy it came from, how sure the decoder is, and what to do next.
- **Proof:** the real decoder against the demo memo (`sim/fixtures/demo-memo.txt`), with synthetic demo viewers labelled as demo data.
- **Constraints:** PRODUCT.md "Capabilities and Constraints" applies, in particular decoder strings only and privacy pieces that never animate. Inside a Confluence frame, test at 640px. The video is recorded in dark mode at 1080p.
- **Open decisions:** none.

## Direction contract

THESIS: The trace screen is an evidence instrument giving a reading, not a settings page. One inset stage works visibly through the paste, then delivers one verdict sentence with the weight of a lab result. It refuses the category default: an instant red "MATCH" badge on a form page with a spinner.

OWN-WORLD:
- **Page:** a normal Atlassian-token page (`--ds-*` through `--lt-*` variables, both themes).
- **The stage:** a deep sunken surface with a faint 24px hairline grid and a 12px radius.
- **Type:** Atlassian Sans for human sentences and Atlassian Mono, uppercase, for machine readouts. Never both in one line.
- **Colour:** one accent per state. Discovery purple only while scanning; red only for named; amber for shortlist; grey for inconclusive; green for original.
- **Signature device:** bracketed mono labels (`[ SCANNING ]`, `[ VERDICT ]`, `[ HOW WE KNOW ]`).
- **Lines:** hairlines, not boxes.

STORY:
1. The author reads the calm banner, pastes the leaked text and presses Trace (or Enter).
2. The stage ticks through numbered real decoder steps. A marks-read count climbs to its real value and the gauge fills.
3. The copies that don't match dim away, the stage holds a beat, then the decoder's verdict sentence uncovers line by line.
4. The author opens "How we know" and the decoder's evidence and gap lines, then takes the next action.

FIRST VIEWPORT: Top to bottom, max width 960px:
1. The banner: full width, quiet, in the information register, never animated.
2. The paste area, with a Trace button.
3. The stage.
   - Left column, about 40%: numbered mono steps (01–05) with a thin progress line filling down them.
   - Right column, about 60%: a ratio ring for marks read and the verdict sentence, left-aligned and ragged.
   - A running corner label shows `[ READY ]`, then `[ SCANNING ]`, then `[ VERDICT ]`.
   - Below 640px, the steps collapse to one line above the ring.
4. Below the fold: "How we know" (collapsed), then the controls card.

FORM: The evidence instrument (UI.md section 3, followed literally where it doesn't conflict with PRODUCT.md facts). seed: none (pinned) — the user wrote: "Follow its direction ("the evidence instrument"), the round 2 changes (reveal by fading out the non-matches, type instead of glow, no bounce) and its rules against the AI look."

FINISH: "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
