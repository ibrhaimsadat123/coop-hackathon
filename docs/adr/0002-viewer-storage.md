# ADR 0002: What we store about viewers

Status: accepted, 12 Dec 2026

## Context

The judge path needs only labels the author typed. The per-viewer path needs to know which accounts
were shown a block version, otherwise there is nobody to check a leak against. The first draft
claimed "no personal data". That cannot hold, because a label is free text and an author can type a
real name ("Sarah Khan, Deloitte").

## Decision

- **Viewer log:** one record per viewer and block version: the account id, the block version id and
  the time of their latest view (rewritten at most once a day, #54). Nothing else. Nothing is stored until a site admin and the block's
  author have both turned Leak Tracer on (#52). Only the block's author can read it, in the Log tab or through Rovo.
- **Labels:** stored as the author typed them. The claim becomes **"we store only account ids of
  viewers and what the author types"**, not "no personal data".
- **Copies are never stored.** They are rebuilt from the key, the candidate id and the block version id.
- **Saved traces store ids, not names (decided 13 Dec 2026).** A saved trace holds its trace id, the
  time, the pasted text and the candidate ids it ran against. It never holds the result strings,
  because those contain viewers' names. To show a saved trace, the app runs `trace` again, and
  viewers show as account IDs. `trace` is deterministic, so the verdict is the same.
- **Retention (changed 14 Dec 2026, #54):** viewing records are deleted 90 days after the viewer's
  latest view, and saved traces 90 days after they were saved, by a daily job. They are no longer kept
  for as long as the block exists. The cost: a viewer whose latest view is more than 90 days old is
  no longer a candidate in a trace. Label copies are not affected: labels and the issue log stay until "Delete everything".
- **Forge user privacy:** the viewer log stores Atlassian account ids, so Forge's user privacy
  guidelines apply. We report the stored account ids through the personal data reporting API, and we
  erase a viewer's entries when the API says their account has closed.
- **Delete everything** removes, for **every version** of the block: the key, the original text, the
  labels, the viewer log, the issue log and the traces. After that, no copy of any version can be
  rebuilt or traced.

## Consequences

- The author holds a list of who saw the block. This is visible only to them, each record is deleted
  90 days after that viewer's latest view (#54), and they can delete all of it sooner.
- A viewer stays in the candidate list for 90 days after their latest view. After that, or once the
  block is deleted, their copy can no longer be traced to them.
- Closed accounts are still erased on request (Forge user privacy), so a closed account's copy can
  no longer be traced.
- Deleting is permanent by design. There is no undo.
