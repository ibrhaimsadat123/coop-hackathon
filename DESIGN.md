---
name: Leak Tracer
description: An evidence instrument inside Confluence that reads a leaked passage and names the copy it came from, or says it cannot.
colors:
  page: "#ffffff"
  stage-sunken: "#f8f8f8"
  card-raised: "#ffffff"
  overlay: "#ffffff"
  blanket: "#050c1f75"
  ink: "#292a2e"
  ink-subtle: "#505258"
  ink-faint: "#6b6e76"
  hairline: "#0b120e24"
  hairline-bold: "#7d818a"
  focus-ring: "#4688ec"
  input: "#ffffff"
  neutral-hover: "#0515240f"
  neutral-press: "#0b120e24"
  action-ink: "#292a2e"
  action-ink-hover: "#3b3d42"
  on-action: "#ffffff"
  info-wash: "#e9f2fe"
  info-edge: "#357de8"
  scan-violet: "#803fa5"
  scan-violet-fill: "#964ac0"
  named-red: "#ae2e24"
  named-red-fill: "#c9372c"
  named-red-edge: "#e2483d"
  shortlist-amber: "#9e4c00"
  shortlist-amber-fill: "#e06c00"
  unclear-grey: "#505258"
  unclear-grey-fill: "#7d818a"
  original-green: "#4c6b1f"
  original-green-fill: "#5b7f24"
  on-fill: "#ffffff"
typography:
  verdict:
    fontFamily: "Atlassian Sans, ui-sans-serif, -apple-system, BlinkMacSystemFont, Segoe UI Variable Text, Segoe UI, Roboto, Ubuntu, Helvetica Neue, sans-serif"
    fontSize: "1.75rem"
    fontWeight: 500
    lineHeight: "2.125rem"
    letterSpacing: "-0.012em"
  readout-figure:
    fontFamily: "Atlassian Sans, ui-sans-serif, -apple-system, BlinkMacSystemFont, Segoe UI Variable Text, Segoe UI, Roboto, Ubuntu, Helvetica Neue, sans-serif"
    fontSize: "2.5rem"
    fontWeight: 653
    lineHeight: "2.75rem"
    letterSpacing: "-0.02em"
    fontFeature: "tnum"
  title:
    fontFamily: "Atlassian Sans, ui-sans-serif, -apple-system, BlinkMacSystemFont, Segoe UI Variable Text, Segoe UI, Roboto, Ubuntu, Helvetica Neue, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 653
    lineHeight: "1.75rem"
    letterSpacing: "-0.01em"
  heading:
    fontFamily: "Atlassian Sans, ui-sans-serif, -apple-system, BlinkMacSystemFont, Segoe UI Variable Text, Segoe UI, Roboto, Ubuntu, Helvetica Neue, sans-serif"
    fontSize: "1rem"
    fontWeight: 653
    lineHeight: "1.25rem"
  body:
    fontFamily: "Atlassian Sans, ui-sans-serif, -apple-system, BlinkMacSystemFont, Segoe UI Variable Text, Segoe UI, Roboto, Ubuntu, Helvetica Neue, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: "1.25rem"
  field-label:
    fontFamily: "Atlassian Sans, ui-sans-serif, -apple-system, BlinkMacSystemFont, Segoe UI Variable Text, Segoe UI, Roboto, Ubuntu, Helvetica Neue, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 653
    lineHeight: "1rem"
  readout:
    fontFamily: "Atlassian Mono, ui-monospace, SF Mono, SFMono-Regular, Cascadia Mono, Roboto Mono, Menlo, Consolas, monospace"
    fontSize: "0.75rem"
    fontWeight: 400
    lineHeight: "1rem"
    letterSpacing: "0.04em"
    fontFeature: "tnum"
rounded:
  sm: "4px"
  field: "6px"
  md: "8px"
  stage: "12px"
spacing:
  xs: "4px"
  sm: "8px"
  sm-plus: "12px"
  md: "16px"
  lg: "24px"
  xl: "32px"
  section: "48px"
components:
  button-primary:
    backgroundColor: "{colors.action-ink}"
    textColor: "{colors.on-action}"
    typography: "{typography.body}"
    rounded: "{rounded.sm}"
    padding: "6px 14px"
    height: "32px"
  button-primary-hover:
    backgroundColor: "{colors.action-ink-hover}"
  button-quiet:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.sm}"
    padding: "6px 14px"
    height: "32px"
  button-quiet-hover:
    backgroundColor: "{colors.neutral-hover}"
  button-quiet-active:
    backgroundColor: "{colors.neutral-press}"
  button-danger:
    backgroundColor: "transparent"
    textColor: "{colors.named-red}"
    typography: "{typography.body}"
    rounded: "{rounded.sm}"
    padding: "6px 14px"
    height: "32px"
  button-danger-bold:
    backgroundColor: "{colors.named-red-fill}"
    textColor: "{colors.on-fill}"
    typography: "{typography.body}"
    rounded: "{rounded.sm}"
    padding: "6px 14px"
    height: "32px"
  button-text:
    backgroundColor: "transparent"
    textColor: "{colors.ink-subtle}"
    typography: "{typography.readout}"
    rounded: "{rounded.sm}"
    padding: "4px 6px"
  stage:
    backgroundColor: "{colors.stage-sunken}"
    rounded: "{rounded.stage}"
    padding: "20px 32px 28px"
  banner:
    backgroundColor: "{colors.info-wash}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "12px 16px"
  controls-card:
    backgroundColor: "{colors.card-raised}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "24px"
  paste-box:
    backgroundColor: "{colors.input}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.field}"
    padding: "8px 4px 8px 12px"
  switch:
    backgroundColor: "transparent"
    rounded: "{rounded.stage}"
    width: "40px"
    height: "24px"
  switch-on:
    backgroundColor: "{colors.original-green-fill}"
  confirm-dialog:
    backgroundColor: "{colors.overlay}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "24px"
    width: "440px"
---

# Design System: Leak Tracer

## Overview

**Creative North Star: "The Evidence Instrument"**

The trace screen is an instrument giving a reading, not a settings page. Everything around it is an ordinary Atlassian page that follows the host's light and dark themes through `--ds-*` tokens. The drama lives in one place: a sunken stage that visibly works through the paste in numbered real steps, subtracts the copies that don't match, holds a beat, then uncovers one verdict sentence with the weight of a lab result. The verdict sentence and every number in it come from the decoder, word for word.

Two voices carry the screen and never share a line. Atlassian Sans speaks the human sentences: the verdict, the banner, the lede. Atlassian Mono, uppercase and slightly tracked, speaks the machine's readouts: step names, outcomes, counts, the running label. Colour is spent once per state. While the decoder works, the only accent is discovery violet. At the reveal, violet leaves and one verdict colour arrives.

The privacy register is quiet and constant. The banner, the two switches, the view log and Delete everything sit outside the stage, in plain Atlassian surfaces, and never move. The screen rejects the category default: an instant red "MATCH" badge on a form page with a spinner. It also rejects glow, bounce, and decorative chrome.

**Key Characteristics:**
- One inset stage on a 24px hairline grid holds all motion and all accent colour.
- Sans for sentences, Mono uppercase for readouts, never both in one line.
- One accent per verdict state; violet only while scanning.
- Bracketed mono labels (`[ SCANNING ]`, `[ VERDICT ]`, `[ HOW WE KNOW ]`) are the signature device.
- Hairlines, not boxes.
- Focus is shown by type (dim italic to full roman), never by glow.
- Decoder strings are shown verbatim; the screen formats no numbers.

## Colors

A neutral Atlassian page with a single state accent that changes meaning, never two at once. Every colour is an `--lt-*` variable that resolves to an Atlassian `--ds-*` token first, and to Atlassian's own published light or dark value as the fallback, so standalone development matches the host. The frontmatter holds the light fallbacks; the dark fallbacks are in `.impeccable/design.json` (`colorMeta.*.dark`). The dark theme is the demo-video target.

### Primary
- **Action Ink** (`--lt-action` → `--ds-background-neutral-bold`): the one filled button, Trace. Neutral bold, not a brand colour, so it never competes with a verdict accent.

### State accents (the stage only)
- **Scan Violet** (`--lt-scan` / `--lt-scan-fill` → `--ds-text-discovery` / `--ds-background-discovery-bold`): the running label while scanning, the active step dot, the step progress line, the ring fill while it climbs.
- **Named Red** (`--lt-named`, `--lt-named-fill`, `--lt-named-border` → danger tokens): the named verdict.
- **Shortlist Amber** (`--lt-shortlist` / `--lt-shortlist-fill` → `--ds-text-warning` / `--ds-border-warning`): the shortlist verdict.
- **Unclear Grey** (`--lt-unclear` / `--lt-unclear-fill` → `--ds-text-subtle` / `--ds-border-bold`): the inconclusive verdict.
- **Original Green** (`--lt-original` / `--lt-original-fill` → success tokens): the matches-the-original verdict.

The stage sets `--tone` and `--tone-fill` from its `data-tone` attribute. At the reveal they paint the running label, the ring arc, the state label under "Marks read", and the mark beside each kept copy. Nothing else takes the accent.

### Neutral
- **Page** (`--lt-page` → `--ds-surface`), **Stage Sunken** (`--lt-stage` → `--ds-surface-sunken`), **Card Raised** (`--lt-card` → `--ds-surface-raised`), **Overlay** (`--lt-overlay` → `--ds-surface-overlay`).
- **Ink / Ink Subtle / Ink Faint** (`--lt-text`, `--lt-text-subtle`, `--lt-text-faint` → `--ds-text`, `--ds-text-subtle`, `--ds-text-subtlest`): sentences, secondary readouts, labels and hints.
- **Hairline / Hairline Bold** (`--lt-hairline`, `--lt-hairline-bold` → `--ds-border`, `--ds-border-bold`): every divider, the stage grid (hairline at 40% mix), field and quiet-button edges.
- **Info Wash / Info Edge** (`--lt-info-bg`, `--lt-info-border`, `--lt-info-icon` → information tokens): the privacy banner only.
- **Switch On** (`--lt-switch-on` → `--ds-background-success-bold`): an on switch.

### Named Rules
**The One Accent Rule.** The stage shows at most one accent colour at a time: violet while scanning, then the verdict's colour from the reveal on. Violet and a verdict colour never appear together.

**The Token-First Rule.** Components use only `--lt-*` variables, and every `--lt-*` variable is `var(--ds-<token>, <Atlassian fallback>)`. No raw hex in component rules.

**The Red Means Named Rule.** Inside the stage, red appears only for a named verdict. Outside the stage, the same danger tokens appear only on Delete everything and its confirm button.

## Typography

**Sans:** Atlassian Sans through `--ds-font-family-body`, falling back to the platform UI sans (`ui-sans-serif`, San Francisco, Segoe UI Variable Text, Segoe UI, Roboto, Ubuntu, Helvetica Neue). It carries every human sentence.
**Mono:** Atlassian Mono through `--ds-font-family-code`, falling back to the platform code mono (`ui-monospace`, SF Mono, Cascadia Mono, Roboto Mono, Menlo, Consolas). It carries every machine readout, uppercase.

**Fonts are not bundled.** Atlassian Sans and Mono come from the Forge host's tokens. The app ships no font files and loads nothing from a CDN. The user accepted the system fonts on 15 Dec ("Accept system fonts"): the standalone build and the demo video use the system fallbacks above, and in Forge the Atlassian fonts appear only when the host tokens supply them. The bold weight is the variable value 653, which fallback faces round to their nearest weight.

### Hierarchy
- **Readout figure** (653, 2.5rem/2.75rem, -0.02em, tabular): the marks-read count inside the ring. 2rem/2.25rem below 680px.
- **Verdict** (500, 1.75rem/2.125rem, -0.012em, `text-wrap: balance`): the decoder's verdict sentence, left-aligned and ragged. Balance, not a fixed line count, sets the wrap: at 1920 the named and shortlist sentences set as three balanced lines. The copy's name inside it is 653. 1.5rem/1.875rem below 680px.
- **Title** (653, 1.5rem/1.75rem, -0.01em): "Trace a leak". The idle prompt in the stage uses 1.25rem/1.75rem in Ink Faint, capped at 28ch.
- **Heading** (653, 1rem/1.25rem): the controls card heading. The dialog heading is 1.25rem/1.5rem; card sub-headings are 0.875rem.
- **Body** (400, 0.875rem/1.25rem, 75ch max): the banner, lede, notes, "Evidence, not proof." (653), evidence lines, table rows. Copy names use 0.8125rem/1.125rem.
- **Field label** (653, 0.75rem/1rem, Ink Subtle): form labels.
- **Readout** (Mono, 400, 0.75rem/1rem, 0.04em, uppercase, tabular): step names and outcomes, counts, captions, hints, bracketed labels, the view log.

### Named Rules
**The Two Voices Rule.** Sans for human sentences, Mono uppercase for readouts. Never both in one line. Identifiers in the view log (account IDs, versions, times) stay Mono but keep their own case.

**The Verbatim Rule.** The screen shows decoder strings verbatim and formats no numbers. The verdict, odds, evidence, gap, "more text needed", unjudged and matches-original lines, and "Evidence, not proof." are the decoder's own text. The screen may add small neutral state labels and plain integer counts taken straight from the result (marks read out of marks in total).

## Layout

A single centred column, 960px max at every width, with 24px side padding and 64px bottom padding (16px and 48px below 680px). Top to bottom: the dev bar (standalone only), the banner, title and lede, the paste area with Trace, the stage, "How we know" collapsed, then the controls card 48px below.

**The stage grid.** Two proportional columns, about 36/64 (`minmax(0, 36fr) minmax(0, 64fr)`), with a 32px gutter. The left column spans both rows and holds the numbered steps (01 to 05) on a 1px rail with the progress line, then the copies list in two columns under a hairline. The right column holds the ring row (136px ring, 24px gap, caption) above the verdict block. The stage head holds the running label at left and Skip at right.

**Narrow frames (max-width 680px).** The grid collapses to one column with a 24px gap; the step list is replaced by a single current-step line, followed by the ring row, the copies (three columns), then the verdict block. The ring shrinks to 112px. The verdict sits 16px above what follows it (its notes or "Evidence, not proof."), the same gap as the wide layout, not the 24px stack gap.

Spacing runs on a 4px base: 4, 8, 12, 16, 24, 32, 48. The stage is padded 20px 32px 28px (16px 16px 24px narrow); its grid background is 24px.

## Elevation & Depth

Mostly flat, layered by surface tone: the stage is sunken below the page, the controls card is raised, the dialog floats. Two shadows exist, both Atlassian tokens.

**Shadow Vocabulary**
- **Raised** (`--lt-shadow-raised` → `--ds-shadow-raised`, light fallback `0px 1px 1px #1e1f2140, 0px 0px 1px #1e1f214f`): the stage only.
- **Overlay** (`--lt-shadow-overlay` → `--ds-shadow-overlay`, light fallback `0px 8px 12px #1e1f2126, 0px 0px 1px #1e1f214f`): the Delete everything confirm dialog only, over the `--lt-blanket` backdrop.

### Named Rules
**The No Glow Rule.** Emphasis is never a glow, halo or coloured shadow. Focus inside the verdict is shown by type; keyboard focus is a 2px `--lt-focus` outline at 2px offset (fields use -1px).

## Shapes

Small, quiet radii: 4px for buttons, inputs and the text button; 6px for the paste box; 8px for the banner, controls card and dialog; 12px for the stage and the switch track. Step dots and the switch knob are circles; the copy mark is a 6px square. The ring is a 6px stroke on a 60px radius.

### Named Rules
**The Hairlines Not Boxes Rule.** Structure is drawn with 1px hairlines: the step rail, the copies divider, table rows, switch rows, the "How we know" rule. Only the stage, the banner, the controls card and the dialog are enclosed shapes.

## Components

**Bracketed mono label.** The signature device. Mono readout type, uppercase, wrapped in spaced square brackets: `[ READY ]`, `[ SCANNING ]`, `[ VERDICT ]`, `[ STOPPED ]` as the stage's running label (the stage's `h2`), `[ COPIES ]` above the copies list, `[ HOW WE KNOW ]` as the disclosure summary, and key hints such as `[ ENTER ] TRACE` and `[ ESC ] SKIP`. The running label is Ink Subtle when ready, Scan Violet while scanning, the tone colour once revealed.

**Stage.** Sunken surface, 1px hairline border, 12px radius, raised shadow, 24px hairline grid at 40% hairline strength, overflow hidden. Carries `data-status` (idle, scanning, done, error) and `data-tone` (named, shortlist, inconclusive, original), plus `is-revealed` and `is-settled` classes that drive every state change.

**Steps.** A numbered ordered list of five real decoder steps. Waiting steps sit at 40% opacity; active and done are full. The active dot fills violet (and pulses only while waiting for the decoder's first answer); done dots fill Ink Subtle. Each done step shows its real outcome with a drawn SVG tick.

**Copies list.** Each copy is a 6px square mark and its name. At the dim point the copies that don't match fall to 25% opacity; kept copies return to full and their mark takes the tone fill.

**Ratio ring.** Marks read out of marks in total: a hairline track, a violet arc that fills while scanning, and a tone arc that replaces it at the reveal. The count climbs in plain integers with the arc on the same out-expo curve.

**Verdict sentence.** The decoder's verdict, split into lines that rise out of a mask. A named copy's name starts dim and italic, then turns full-contrast roman last. Notes, "Evidence, not proof.", the shortlist table and actions fade in after.

**Buttons.** 32px minimum height, 6px 14px padding, 4px radius, body type at 500. Primary (Action Ink fill) is Trace alone. Quiet (transparent, Hairline Bold edge) for secondary actions, with hover and pressed fills. Danger (transparent, red text and edge) is Delete everything; Danger Bold (red fill) confirms it in the dialog. Text button (Mono readout, no border) is Skip. Disabled buttons sit at 50% opacity with a not-allowed cursor.

**Privacy banner.** Info wash, 1px info edge at 40%, 8px radius, 12px 16px padding, a 16px stroked SVG icon, body text, with a faint 0.75rem caption beneath.

**Controls card.** Raised surface, hairline border, 8px radius, 24px padding. Holds the two switch rows, the view log (Mono table), the retention line and Delete everything. The switch is a 40 by 24px outlined track with a 16px knob; on, it fills Switch On and the knob turns `--lt-on-fill`.

**Confirm dialog.** Native `dialog`, up to 440px, overlay surface and shadow, blanket backdrop, a typed-confirmation input, actions right-aligned.

### Motion

The reveal motion lives only in the stage. Elsewhere only small state changes move: button hover fills (150ms linear), the paste area dimming to 60% while a trace runs (250ms), and the "How we know" chevron turning 90 degrees (150ms). Durations are Atlassian tokens: tick 150ms (`--ds-duration-short`), step 250ms (`--ds-duration-long`), dim 400ms (`--ds-duration-xlong`). Curves: out-expo `cubic-bezier(0.16, 1, 0.3, 1)` for arrivals, in-out `cubic-bezier(0.4, 0, 0, 1)` for dims and colour, settle `cubic-bezier(0.25, 1, 0.5, 1)` for the name. The reveal runs about 2.75s from Trace (the full script is in the sidecar). The clock does not pass the first step until the decoder has answered. Skip (Esc) jumps to the result. Nothing bounces, and the reveal animates only opacity, transform and stroke offset.

**Reduced motion.** Under `prefers-reduced-motion: reduce`, or `data-motion="reduce"` on `html`, every transition and animation is cut to zero, the sequence is skipped, and the settled stage body appears with one 150ms linear fade.

**The Still Privacy Rule.** The banner, the two switches, the view log and Delete everything never animate: no transitions, no entrances, no state motion.

## Do's and Don'ts

### Do:
- **Do** route every colour, shadow, font and duration through an `--lt-*` variable that maps to a `--ds-*` token with an Atlassian fallback.
- **Do** set a verdict's colour by `data-tone` on the stage and paint it through `--tone` / `--tone-fill`.
- **Do** write readouts in Mono, uppercase, 0.75rem with 0.04em tracking and tabular figures, and wrap section and state labels in spaced brackets.
- **Do** show the decoder's strings verbatim and limit added text to neutral state labels and plain integer counts from the result.
- **Do** reveal by subtraction: dim the copies that don't match, hold a beat, then uncover the verdict.
- **Do** honour reduced motion with the result at once and a single 150ms fade.
- **Do** test at 640px wide and in dark mode at 1080p.

### Don't:
- **Don't** show violet and a verdict colour at the same time, or use violet once the verdict is revealed.
- **Don't** use red in the stage for anything but a named verdict.
- **Don't** set Sans and Mono in the same line.
- **Don't** format, round or rephrase any number or sentence the decoder returns.
- **Don't** animate the banner, the switches, the view log or Delete everything.
- **Don't** use glow, coloured shadows or bounce; show focus by type.
- **Don't** bundle font files or load fonts from a CDN.
- **Don't** add boxes where a hairline will do.
