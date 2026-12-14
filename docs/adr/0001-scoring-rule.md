# ADR 0001: Scoring rule for traces

Status: accepted, 12 Dec 2026

## Context

Each slot carries one mark. Copy channels flip marks, and they do not flip them at random: Gmail or phone
text recognition can push a whole family one way (for example, drop every optional comma). With
plain random codes, an innocent copy that happens to share that lean would match far above chance,
so a biased channel could produce a **wrong** naming, not just a weaker one.

## Decision

1. **Balanced codewords.** Within each family, every codeword has exactly half its slots in each
   state. In a family with an odd number of slots, the key decides which state gets the extra slot.
   A uniform push then adds the same matches to every candidate, so it carries no information and
   no bias.
2. **Tiny families are ignored.** Families with fewer than 4 slots are skipped, in both the capacity
   meter and the decoder.
3. **Missing, not mismatched.** A slot not found in the paste is missing. If a family has 5 or more
   found slots and 90% or more of them are in one state, the whole family is treated as missing.
   With fewer than 5 found slots an honest copy is often uniform, and marks are too scarce to throw
   away (decided 13 Dec 2026).
4. **Exact odds.** For each candidate, the chance that an innocent balanced codeword matches at
   least this well is calculated exactly, family by family (a counting formula per family, then the
   families combined), covering both splits of odd families. That chance is multiplied by the number
   of candidates. The candidates are always every copy ever issued for the block version (every label
   and every logged viewer), so the leaker is always among them.
5. **Naming rule.** Name a candidate only if (a) that multiplied figure is below 1 in 100,000 and
   (b) the runner-up's figure is at least 100 times worse. Otherwise show a ranked shortlist labelled
   "not enough evidence", or "inconclusive" if nothing stands out.
6. **One maths.** The capacity meter and `trace` use the same code. The measured flip rate affects
   how much text is needed, never the naming rule.
7. **One source of numbers.** `trace` returns ready-made strings. The panel and Rovo never calculate
   or round.

## Consequences

- **Why 1 in 100,000 (decided 13 Dec 2026, was 1 in 1,000).** If the leaker is not a candidate, the line
  is roughly how often an innocent gets named per trace: simulations showed about 60 in 100,000 at
  1 in 1,000, against about 0.5 in 100,000 at 1 in 100,000. Tracing against every issued copy keeps the
  leaker in the list. The cost is about 10 more sentences of leaked text, so the target is a page.
- Slightly harder maths than the 50/50 coin model, all inside `decoder/`.
- A biased channel costs capacity (families get set aside) but cannot frame an innocent. The
  biased-channel simulation on the kill list checks this.
- **Four families (decided 13 Dec 2026).** Content-word swaps are split into two families by
  alternating slots in document order, so one biased channel sets aside about half the content marks
  instead of all of them. In simulation this raised naming on the biased two-page document from about
  92.6% to 98.4% per run (about a 96% chance of passing 19 of 20), with no innocents named. A channel that pushes both content families
  together is not yet measured.
- The model still treats families as independent of each other. Correlation between families (for
  example, a channel that rewrites both commas and "that"s) is measured in the real copy tests and fed
  into the simulations.
