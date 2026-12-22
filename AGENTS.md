# coop-hackathon team rules

Two humans work on this repo, Ibrahim and Abdullah, each with their own AI agents.

## How we split work
- PLAN.md says what we are building and who owns which folders. Read it first.
- Every task is a GitHub issue. Only work on the issue you were given.
- Only touch files in your owner's folders unless the issue says otherwise.

## Branches and merging
- Never commit to main. Work on a branch named <person>/<issue-number>-<short-name>, for example abdullah/7-login-page.
- When done, push the branch and open a pull request with "Closes #<issue-number>" in the description.
- The other person reviews the pull request before it is merged.

## Quality
- Before saying done: run the build or tests for what you changed and fix anything that fails.
- In the pull request, write what changed and how to check it, in plain words.
- Never commit secrets. Keys and passwords go in .env, which is git-ignored.

## Coordination
- GitHub is how Ibrahim and Abdullah coordinate. Nobody relays messages by hand.
- Before starting work, run `gh issue view 3 --comments` and read the latest comments.
- Post decisions, findings that change the plan, and PRs that need review as a comment on issue #3,
  tagging the other person (@abdullahhabibb or @ibrhaimsadat123). Say what changed, why, and what
  they need to do, if anything.

## Agent skills

### Issue tracker

Issues live in GitHub Issues for this repo (`gh` CLI). See `docs/agents/issue-tracker.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.

## Current decisions

Agreed by Ibrahim and posted on #3. Newest first. Change these only by a new decision on #3.

- **Devpost entry** (20 Dec 2026, #3, #95).
  - **Ibrahim is the team representative** and submits the entry. Abdullah accepts the Devpost team invite.
  - **We enter Rovo for the Best Agents bonus**, as well as Apps for Business Teams, if it works on the demo site by 21 Dec. Abdullah checks that the agent and its 4 actions run on the deployed version; Ibrahim runs the #40 conversations. If it doesn't work by 21 Dec, we drop the Rovo parts of the write-up.
  - **The repo goes public** after a scan of the whole git history finds no secrets.
- **Visibly opt-in and transparent by design** (14 Dec 2026, #52). Atlassian's Acceptable Use Policy bans using its services to "track, monitor, or surveil others" and collecting others' account names, with no consent exception, and Atlassian alone interprets it. The Codegeist rules ban "spyware". We can't reach the organizers. So:
  - **Off by default.** A site admin turns it on, then each author turns it on per section. Nothing is marked or logged until both are on (#45).
  - **Banner above every marked section, always shown:** "This copy is marked for you. Each reader sees slightly different wording, and this app records that your account viewed this version so a leak can be traced." (#44)
  - **Per view, store only account ID, version and time.** Nothing else about the viewer (#53).
  - **Viewing records and saved traces delete themselves after 90 days**, plus "Delete everything" (#54, #43). A viewing record counts from the view, a saved trace from when it was saved. This replaces the 13 Dec "keep while the block exists" rule.
  - **Stored account IDs are reported through Forge's personal data reporting** and deleted when an account is closed (#55).
  - **The README has a privacy section:** what's stored, who sees it, how long, how to delete it (#56).
  - **Wording:** Leak Tracer is "a visible deterrent that viewers are told about", never hidden tracking. The video's responsible-by-design screen shows the banner, both switches, the log and Delete everything (#57).
- **Kill test passed at the measured flip rate** (14 Dec 2026). The 4-channel pair test (Slack, Gmail, Google Docs, phone photo) changed 0 of 248 sentences. At the 1.2% upper bound: 99.85% named per run, about 99.96% for 19 of 20, 0 innocents in 100,000. The pass rests on that bound. Deliberate rewording is not covered: at 5% the chance of 19 of 20 is about 57%. See `docs/kill-report.md` (PR #35).
- **Pitch line:** "makes leaking risky, and catches the verbatim leak". Never "catches every leak".
- **No swaps inside quotation marks**, in any family. A quote is someone's exact words.
- **Saved traces keep only ids and the pasted text** (trace id, time, pasted text, candidate ids). A trace shown again is re-run, and viewers show as account IDs; names are never looked up (ADR 0002, #87).
- **Swap list:** all 31 rules survived all four channels; none dropped (#5).
- **Kill item 2** counts only runs with the leaker among the candidates. The rate with the leaker left out (about 1 in 100,000) is reported next to it, not as a kill item.
- **After the kill test, not before:** #32, #33, #34.
