# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Forge Custom UI for Confluence: React and the app's own CSS, mapped to Atlassian design tokens (`--ds-*`) so it follows the host's light and dark themes. The trace itself runs in the Forge backend (the decoder needs Node's `crypto`); the screen calls it through `invoke`. In standalone development (`ui/trace-screen/`), a small local stand-in for the resolver runs the real decoder against the demo memo.

## Users

- **Primary: the author of a protected Confluence section** — the person who sent a confidential document to outsiders (board members, lawyers, a deal counterparty). They have found a leaked passage and paste it in to learn which reader's copy it came from.
- **Secondary: the hackathon judges** (Atlassian Codegeist), who mostly see the screen in a demo video of under 3 minutes and may try a live site.
- **Readers (viewers)** never see the trace screen. They see only the banner saying their copy is marked.

## Product Purpose

Leak Tracer shows each reader of a protected section a copy worded slightly differently, with the same meaning. When a passage leaks, the author pastes it into the trace screen. The app then names the copy it came from with the odds of a wrong match, gives a shortlist, or says "inconclusive". It never guesses. Success means the author knows, in one plain sentence, what the evidence says and how strong it is.

## Positioning

The marking happens inside Confluence, per reader, at view time, and every result carries exact odds against all copies ever issued (it names a copy only below 1 in 100,000, with the next copy at least 100 times less likely). It is "a visible deterrent that viewers are told about": it makes leaking risky, and catches the verbatim leak. Prior art (EchoMark, for email) is named openly.

## Operating Context

- The trace screen lives inside a Confluence page or macro frame, which is often narrow (test at 640px wide).
- It runs after a leak is found, which is rare and high-stakes for the author. The result may be shown to a lawyer or a manager, so it has to be calm, exact and defensible.
- It is recorded for the demo video: in dark mode, at 1080p, with the verdict reveal as the star moment.

## Capabilities and Constraints

- **Decoder strings only** (confirmed 15 Dec, and #46's rule). Every sentence on the result — the verdict, the odds, the evidence, the gap to the next copy, "more text needed", "N viewers can't be judged", "matches the original so far" and "Evidence, not proof." — is the decoder's own text, shown verbatim. The screen formats no numbers itself. It may add small neutral state labels and plain integer counts that come straight from the result (for example marks read out of marks in total).
- **Four verdicts:** named, shortlist (up to 5 copies), inconclusive and original. A copy is named only when at least 10 marks were read, the odds of a wrong match are below 1 in 100,000, and the next copy is at least 100 times less likely.
- **Staged scan, real steps** (confirmed 15 Dec). The reveal may be staged at a set pace (about 2.5 s), but every step names work the decoder really does and shows its real result. It has a Skip button, and reduced motion shows the result at once.
- **Privacy pieces can't be cut and never animate:**
  - the always-shown banner, with the decided text: "This copy is marked for you. Each reader sees slightly different wording, and this app records that your account viewed this version so a leak can be traced.";
  - the two switches (a site admin turns Leak Tracer on, then the author turns it on per section);
  - the view log (account ID, version and time per view only);
  - Delete everything.
  - Viewing records and saved traces are deleted after 90 days.
- English only. Only copy-paste leaks are claimed: never screenshots, retyping or rewriting. A section needs roughly 40 sentences of ordinary prose before a leak of it can be traced.

## Brand Commitments

- **Name:** Leak Tracer. Wording rule: "a visible deterrent that viewers are told about", never hidden tracking or surveillance.
- **Voice:** short, plain, declarative sentences. Never "guilty", "culprit" or "caught": the product names a source copy, not a motive. Every result says "Evidence, not proof."
- **Binding visual brief** (user, 15 Dec): follow `docs/leak-tracer-orca-pack/ui-reference/UI.md`, "the evidence instrument". That means:
  - its round 2 changes: reveal by fading out the copies that don't match, focus shown by type rather than glow, and nothing bounces;
  - its rules against the AI look.
  - Where UI.md's sample copy or numbers conflict with the facts above, the facts win.

## Evidence on Hand

- `sim/fixtures/demo-memo.txt` — the two-page demo memo: 67 sentences, 56 usable marks once #72 and #74 are merged.
- The real decoder in `decoder/`, which produces every `TraceResult`.
- The kill report, `docs/kill-report.md`: at the 1.2% channel bound, the leaker is named in 99.82% of 100,000 runs, and no innocent was named.
- Demo viewers are synthetic and must be labelled as demo data. There are no real customers, testimonials or usage numbers; don't invent any.

## Product Principles

1. **Evidence, not proof.** Show exactly what the marks say and how strong it is; never claim more.
2. **Calm privacy, clear verdict.** The privacy register is quiet and constant; any drama lives only in the verdict.
3. **Honest machinery.** Every step and number on screen is real work and a real result.
4. **Plain words for non-experts.** An author should be able to repeat the result out loud.

## Accessibility & Inclusion

WCAG AA contrast in both themes (4.5:1 for text under 24px, 3:1 for large text and UI). `prefers-reduced-motion` is honoured. Everything works by keyboard (Enter to trace, Esc to skip), and the verdict is announced to screen readers.
