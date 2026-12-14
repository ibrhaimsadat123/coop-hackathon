# Glossary

**Block**: a protected section of a Confluence page. The page stores only its id. The original text lives in Forge's secret store.

**Block version**: a block's text as it was locked. A version locks when its first copy exists. Editing it creates a new block version, and old versions stay traceable.

**Author**: the account that created the block. Only the author sees the original, approves swaps, issues copies, traces, reads the log, or uses the Rovo actions.

**Swap pair**: two harmless wordings of the same thing ("in order to"/"to"). It is approved only if both forms come through all four test channels unchanged.

**Slot**: one place in a block version where an approved swap pair applies. Each slot carries one mark.

**Family**: all slots of one swap type (all optional commas, all optional "that"s). Families with fewer than 4 slots are ignored.

**Mark**: the choice made at one slot in one copy.

**Codeword**: a candidate's choices across all slots. It is built from the key, the candidate id and the block version id, and is balanced within each family (odd families are off by one).

**Key**: a secret, one per block version, held only in Forge's secret store. Deleting it means no copy of that version can be rebuilt again.

**Copy**: the text rendered from a block version and a codeword. The notice line is not part of a copy.

**Candidate**: anyone shown or issued a copy of a block version. `acct:<accountId>` (per-viewer path) or `label:<text>` (judge path).

**Label**: free text the author types for a judge-path copy. It may contain a real name. It is unique within a block version, checked without regard to case or spacing.

**Trace**: scoring a pasted passage against every copy ever issued for one block version (all of them are candidates). It produces a TraceResult with a verdict: `named`, `shortlist` or `inconclusive`.

**Missing slot**: a slot not found in the paste, or one belonging to a family set aside because 90% or more of its found slots came back in one state. It counts neither for nor against anyone.

**Odds of a wrong match**: the chance that an innocent copy matches the paste this well by luck, multiplied by the number of candidates. See ADR 0001.
