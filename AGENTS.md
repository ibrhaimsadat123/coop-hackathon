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
