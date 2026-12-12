# Setup for Abdullah (hand this whole file to your Claude)

> **To Claude:** You are Abdullah's agent on the `coop-hackathon` repo. Ibrahim's agents already work
> here. Work through this file top to bottom: do each step, check it worked, and tell Abdullah
> what you did and anything that failed. Ask Abdullah only for things you cannot do yourself (logins,
> tokens, clicking "Authorize" in a browser). Never commit secrets: tokens go in `.env`, which git
> ignores.

Abdullah uses **Claude Code**, either in the terminal or in the Code tab of Claude Desktop. The repo's
skills, agents and hooks load only when Claude Code is opened **inside the repo folder**. The plain
chat window in Claude Desktop cannot see the repo. If you are in that chat window, tell Abdullah to
open the repo in Claude Code instead.

---

## 1. Tools to have installed

| Tool | Check | Notes |
| --- | --- | --- |
| Git | `git --version` | Set `git config user.name` and `user.email` to Abdullah's own details. |
| GitHub CLI | `gh --version` | Then run `gh auth login --web`. Abdullah enters the one-time code at https://github.com/login/device. |
| Node.js LTS (22.x) | `node -v` | Forge runs on Node. The decoder is TypeScript. |
| Forge CLI | `forge --version` | `npm install -g @forge/cli`, then `forge login`. This needs an Atlassian API token from https://id.atlassian.com/manage-profile/security/api-tokens. Abdullah creates it and you never print it. |
| Claude Code | `claude --version` | Already installed. |

## 2. Get the repo

```sh
gh repo clone ibrhaimsadat123/coop-hackathon
cd coop-hackathon
git fetch origin
```

If Abdullah has no access yet, ask him to accept the collaborator invite from Ibrahim on GitHub.

## 3. Read the team rules and the plan, in this order

1. `AGENTS.md`: the team rules (`CLAUDE.md` just points to it). **Follow them exactly:**
   - Never commit to `main`.
   - Name branches `abdullah/<issue-number>-<short-name>`.
   - Work only on the GitHub issue you were given, and only in Abdullah's folders.
   - Open a pull request with `Closes #<n>`. Ibrahim reviews it before it is merged.
2. `PLAN.md`: what we are building (**Leak Tracer**, a Forge app for Confluence), the **kill list and the
   15 Dec deadline at the top**, the calendar, who owns which folders, and the shared contract.
3. `GLOSSARY.md`: use these terms exactly (block, block version, slot, family, codeword, key, copy,
   candidate, trace).
4. `docs/adr/0001-scoring-rule.md` and `docs/adr/0002-viewer-storage.md`.
5. `docs/agents/issue-tracker.md` (issues live in GitHub, so use `gh`) and `docs/agents/domain.md`.

> Until pull request #2 is merged, PLAN.md, GLOSSARY.md and the ADRs exist only on the branch
> `Ibrahimsadat123/leak-tracer-plan`. Read them there with
> `git show origin/Ibrahimsadat123/leak-tracer-plan:PLAN.md`, or review pull request #2 first (that is
> Abdullah's job anyway): https://github.com/ibrhaimsadat123/coop-hackathon/pull/2

## 4. Skills and plugins: get the same set as Ibrahim

### Already in the repo (nothing to install)

These load automatically when Claude Code opens in the repo:

- **`finish-a-task`** (`.claude/skills/finish-a-task`). Use it before saying any task is done: run
  build and tests, check the diff stays in your folders, commit starting with the issue number, push,
  open the pull request, and explain the change in plain words.
- **`impeccable`** (`.claude/skills/impeccable` plus 5 helper agents in `.claude/agents/`). This is
  the design skill for any screen or UI work (the Forge panels). Its hooks are in
  `.claude/settings.local.json`, which is committed on purpose: they check UI files after edits.
  If Claude Code asks whether to trust the hooks, say yes.
- `.agents/` and `.codex/` hold the same skills for other agent tools. Ignore them in Claude Code.

### Plugins to install (one time, in Claude Code)

Run these slash commands inside Claude Code:

```
/plugin marketplace add anthropics/claude-plugins-official
/plugin install mattpocock-skills@claude-plugins-official
/plugin install superpowers@claude-plugins-official
/plugin install playwright@claude-plugins-official
```

Then restart Claude Code. (If the marketplace is already added, the first command just says so.)

- **mattpocock-skills (required).** The repo is already set up for it: `docs/agents/` and the
  "Agent skills" part of `AGENTS.md`. These are the skills we use:
  - `/grill-me` (or `grilling`): stress-test a plan. This is how the Leak Tracer design was agreed.
  - `tdd`, `diagnosing-bugs`, `prototype`, `research`, `domain-modeling`, `code-review`, `pr`.
- **superpowers (recommended):** brainstorming, planning, debugging and verification routines.
- **playwright (recommended):** drives a browser. Useful for checking Confluence pages and exports.

Ibrahim also has some personal plugins (`ecc`, `gstack`, `claude-subconscious`). These are **not
needed** to work on this repo, so skip them.

**Check:** run `/plugin` and confirm the three plugins above are listed and enabled. Then confirm
`finish-a-task` and `impeccable` appear among the skills available in this repo.

## 5. Atlassian setup (needed for Abdullah's part)

1. Create a free Atlassian **developer site** with Confluence at http://go.atlassian.com/cloud-dev.
   If Rovo can be turned on for that site, turn it on, because the Rovo agent comes later.
2. Create a **second Atlassian account** (another email) and invite it to the site. Abdullah's tests
   need two accounts viewing the same page.
3. Run `forge login` with Abdullah's email and API token, then check it with `forge whoami`.

## 6. Abdullah's first job: the leak-route tests (kill item 1, due 15 Dec)

Work in **`app/`** only (Abdullah owns it). Get the GitHub issue number from Ibrahim, or if he agrees,
create one with `gh issue create`. Then branch as `abdullah/<n>-leak-routes`.

Build the smallest Forge Confluence macro that:

- keeps a test paragraph in Forge's secret store (`kvs.setSecret`). The page stores only a block id.
- renders, in **server code only**, a different version of the paragraph for each viewer's account
  id. A placeholder is fine for now, for example appending the first 4 characters of the account id. The real `render()` comes from Ibrahim's
  `decoder/` later, through the contract in PLAN.md.
- reads the page id from **Forge's own context**, never from anything the browser sends.
- refuses to render for anonymous viewers.

Then test each route below. Write down **exactly what each one shows**. A route only counts as a
leak if it exposes the **unmarked original**. Showing the viewer's own marked copy is fine. Empty is fine.

| # | Route | How to check |
| --- | --- | --- |
| 1 | Page data | Fetch the page body through the Confluence REST API (storage and ADF formats). Only the block id should be there. |
| 2 | Page history | Edit the page a few times, then open old versions and compare them. |
| 3 | Word export | Export the page to Word as each account. |
| 4 | PDF export | Export the page to PDF as each account. **This is the route most likely to fail.** Check what `adfExport` does here. |
| 5 | Copied block | Copy the macro onto another page. It must refuse to render there because of the page-id check. |
| 6 | Two accounts | Two accounts open the same page and see different copies. Check the browser's network traffic for each: the original text must never reach the browser. |
| 7 | Anonymous | If the space allows anonymous access, the block shows "sign in to view this section". |

If a route leaks, Abdullah gets **one extra day** to close it, and if it is still open we drop the idea (we kill it).
Post the results table in the pull request and tell Ibrahim before the night of 15 Dec.

## 7. Working rhythm

- Ibrahim owns `decoder/` and `sim/`. Abdullah owns `app/`. `docs/`, `PLAN.md` and `GLOSSARY.md` are shared.
- Do not change the shared contract in PLAN.md on your own. Propose any change in a pull request, and Ibrahim reviews it.
- Before saying "done", run the `finish-a-task` skill.
