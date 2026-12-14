# ADR 0002: What we store about viewers

Status: accepted, 12 Dec 2026

## Context

The judge path needs only labels the author typed. The per-viewer path needs to know which accounts
were shown a block version, otherwise there is nobody to check a leak against. The first draft
claimed "no personal data". That cannot hold, because a label is free text and an author can type a
real name ("Sarah Khan, Deloitte").

## Decision

- **Viewer log (changed 14 Dec 2026, #52):** for each view, store the account id, the block version id
  and the time. Nothing else about the viewer. Nothing is stored until a site admin and the block's
  author have both turned Leak Tracer on. Only the block's author can read it, in the Log tab or through Rovo.
- **Labels:** stored as the author typed them. The claim becomes **"we store only account ids of
  viewers and what the author types"**, not "no personal data".
- **Copies are never stored.** They are rebuilt from the key, the candidate id and the block version id.
- **Saved traces store ids, not names (decided 13 Dec 2026).** A saved trace holds its trace id, the
  time, the pasted text and the candidate ids it ran against. It never holds the result strings,
  because those contain viewers' display names. To show a saved trace, the app runs `trace` again
  with names looked up at that moment. `trace` is deterministic, so the verdict is the same.
- **Retention (changed 14 Dec 2026, #52):** viewing records delete themselves 90 days after the view.
  This replaces the 13 Dec rule (keep them while the block exists). We accept that a viewer whose
  last view is more than 90 days old drops out of the candidate list, because the acceptable use
  policy outweighs it. Saved traces also hold account ids (their candidate ids), so they delete
  themselves 90 days after they were saved; a trace older than that can't be shown again. Labels
  and the issue log stay until "Delete everything".
- **Forge user privacy:** the viewer log stores Atlassian account ids, so Forge's user privacy
  guidelines apply. We report the stored account ids through the personal data reporting API, and we
  erase a viewer's entries when the API says their account has closed.
- **Delete everything** removes, for **every version** of the block: the key, the original text, the
  labels, the viewer log, the issue log and the traces. After that, no copy of any version can be
  rebuilt or traced.

## Consequences

- The author holds a list of who saw the block. This is visible only to them, each entry lasts 90
  days, and they can delete it all at once.
- A viewer stays in the candidate list for 90 days after their last view. A leak of their copy found
  later can't name them. Label copies are not affected.
- Closed accounts are still erased on request (Forge user privacy), so a closed account's copy can
  no longer be traced.
- Deleting is permanent by design. There is no undo.
