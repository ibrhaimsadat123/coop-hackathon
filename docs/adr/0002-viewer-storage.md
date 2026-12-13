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
- **Retention:** viewer log entries are deleted after 90 days.
- **Forge user privacy:** the viewer log stores Atlassian account ids, so Forge's user privacy
  guidelines apply. We report the stored account ids through the personal data reporting API, and we
  erase a viewer's entries when the API says their account has closed.
- **Delete everything** removes, for **every version** of the block: the key, the original text, the
  labels, the viewer log, the issue log and the traces. After that, no copy of any version can be
  rebuilt or traced.

## Consequences

- The author holds a list of who saw the block. This is visible only to them, has a time limit, and
  they can delete it.
- After 90 days a viewer drops out of the candidate list, so a leak from that copy can no longer be
  traced to them.
- Deleting is permanent by design. There is no undo.
