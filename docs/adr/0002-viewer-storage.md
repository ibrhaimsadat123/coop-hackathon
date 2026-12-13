# ADR 0002: What we store about viewers

Status: accepted, 12 Dec 2026

## Context

The judge path needs only labels the author typed. The per-viewer path needs to know which accounts
were shown a block version, otherwise there is nobody to check a leak against. The first draft
claimed "no personal data". That cannot hold, because a label is free text and an author can type a
real name ("Sarah Khan, Deloitte").

## Decision

- **Viewer log:** for each viewer, store the account id, the block version id and the time they first
  saw it. Nothing else. Only the block's author can read it, in the Log tab or through Rovo.
- **Labels:** stored as the author typed them. The claim becomes **"we store only account ids of
  viewers and what the author types"**, not "no personal data".
- **Copies are never stored.** They are rebuilt from the key, the candidate id and the block version id.
- **Saved traces store ids, not names (decided 13 Dec 2026).** A saved trace holds its trace id, the
  time, the pasted text and the candidate ids it ran against. It never holds the result strings,
  because those contain viewers' display names. To show a saved trace, the app runs `trace` again
  with names looked up at that moment. `trace` is deterministic, so the verdict is the same.
- **Retention (decided 13 Dec 2026, was 90 days):** viewer log entries are kept for as long as the
  block exists, and deleted when the block is deleted. Every trace runs against every copy ever
  issued (ADR 0001), so a time limit would drop real candidates.
- **Forge user privacy:** the viewer log stores Atlassian account ids, so Forge's user privacy
  guidelines apply. We report the stored account ids through the personal data reporting API, and we
  erase a viewer's entries when the API says their account has closed.
- **Delete everything** removes, for **every version** of the block: the key, the original text, the
  labels, the viewer log, the issue log and the traces. After that, no copy of any version can be
  rebuilt or traced.

## Consequences

- The author holds a list of who saw the block. This is visible only to them, lasts only as long as
  the block, and they can delete it.
- A viewer stays in the candidate list for as long as the block exists. Once the block is deleted,
  its copies can no longer be traced to anyone.
- Closed accounts are still erased on request (Forge user privacy), so a closed account's copy can
  no longer be traced.
- Deleting is permanent by design. There is no undo.
