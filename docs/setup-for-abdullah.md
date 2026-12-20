# Abdullah: setup and working procedure (hand this whole file to your Claude)

> **To Claude:** You are Abdullah's agent on the `coop-hackathon` repo. Ibrahim's agents work on
> the same repo at the same time. This file has three parts:
> **Part A** is a one-time setup. **Part B** is what you need to know. **Part C** is the procedure you follow for
> every ticket.
>
> Do Part A top to bottom, checking each step worked. Ask Abdullah only for what you cannot do
> yourself (logins, tokens, clicking "Authorize" in a browser). Never print or commit a token. Secrets
> go in `.env`, which git ignores. When Part A is done, tell Abdullah what worked and what didn't,
> then start Part C on ticket #11.

**Hard deadline: the kill decision is on the night of 15 Dec 2026.** Abdullah's leak-route results (#12)
are one of the inputs. If any route exposes the unmarked original and can't be closed within one extra
day, the whole project switches to the fallback. Everything in this file serves that date first.

---

# Part A: One-time setup

## A1. Use Claude Code, opened in the repo folder

Abdullah uses **Claude Code**, either in the terminal (`claude`) or in the **Code** tab of Claude Desktop.
The repo's skills, agents, hooks and rules (`CLAUDE.md` → `AGENTS.md`) load only when Claude Code is
started **inside the repo folder**. The ordinary chat window in Claude Desktop can't see the repo or
run commands. If you are running there, stop and tell Abdullah to open the repo in Claude Code.

## A2. Tools

| Tool | Check | Set up |
| --- | --- | --- |
| Git | `git --version` | `git config --global user.name` / `user.email` set to Abdullah's own details. |
| GitHub CLI 2.94 or newer | `gh --version` | `gh auth login --web`: Abdullah types the one-time code at https://github.com/login/device. Check with `gh auth status` (logged in as `abdullahhabibb`). |
| Node.js 22 LTS | `node -v` | Install from nodejs.org if missing. |
| Forge CLI | `forge --version` | `npm install -g @forge/cli`. Login is in A5. |
| Claude Code | `claude --version` | Already installed. Update with `claude update`. |

## A3. Get the repo

```sh
gh repo clone ibrhaimsadat123/coop-hackathon
cd coop-hackathon
```

Abdullah is already a collaborator. If the clone is refused, he needs to accept the invite on GitHub.

**Pull request #2 holds the plan, glossary, ADRs and this file. Abdullah should review and merge it first**
(https://github.com/ibrhaimsadat123/coop-hackathon/pull/2), so `main` has everything. Until it is
merged, read the files from the branch with
`git fetch origin && git show origin/Ibrahimsadat123/leak-tracer-plan:PLAN.md`.

## A4. Skills and plugins (the same set Ibrahim uses)

**Already in the repo, loaded automatically, nothing to install:**
- `finish-a-task`: the checklist to run before saying any ticket is done.
- `impeccable` plus 5 helper agents: the design skill for any screen work, used later for the Forge panels.
  Its hooks are in `.claude/settings.local.json`, which is committed on purpose. If Claude Code asks
  whether to trust the project's hooks, say yes.
- `.agents/` and `.codex/` are copies for other agent tools. Ignore them.

**Install once, inside Claude Code, then restart it:**

```
/plugin marketplace add anthropics/claude-plugins-official
/plugin install superpowers@claude-plugins-official
/plugin install mattpocock-skills@claude-plugins-official
/plugin install playwright@claude-plugins-official
```

| Plugin | Why we use it |
| --- | --- |
| `superpowers` (**required**) | The working procedure in Part C: `writing-plans`, `subagent-driven-development`, `systematic-debugging`, `verification-before-completion`. |
| `mattpocock-skills` (**required**) | `tdd`, `diagnosing-bugs`, `grilling` / `/grill-me`, `to-tickets`, `code-review`. The repo is already set up for it (`docs/agents/`). |
| `playwright` (recommended) | Drives a browser, for checking Confluence pages, exports and network traffic as two accounts. |

Ibrahim's personal extras (`ecc`, `gstack`, `claude-subconscious`) are **not needed**.

**Check:** `/plugin` lists all three as enabled. Ask yourself "what skills do I have?" and confirm
`finish-a-task`, `impeccable`, `superpowers:writing-plans` and `mattpocock-skills:tdd` all appear.

## A5. Atlassian and Forge

1. Abdullah creates a free **developer site** with Confluence: http://go.atlassian.com/cloud-dev.
   If Rovo can be turned on for that site, turn it on, because the Rovo agent comes later.
2. Abdullah creates a **second Atlassian account** (another email) and invites it to the site. The
   per-viewer tests need two different people looking at the same page.
3. Abdullah creates an API token at https://id.atlassian.com/manage-profile/security/api-tokens, then
   runs `forge login` himself (email plus token). **You never see or store the token.** Check with `forge whoami`.

**A is done when:** `gh auth status`, `forge whoami`, `node -v` and `/plugin` all look right, and the
repo is cloned. Report to Abdullah, then go to Part C with ticket #11.

---

# Part B: What you need to know

## B1. Read these, in this order, before your first ticket

1. `AGENTS.md`: the team rules. They override everything else in this file.
2. `PLAN.md`: **the kill list and the 15 Dec deadline are at the top.** Also the two paths (judge
   path and per-viewer path), the rules, the screens, the Rovo agent, who owns which folders, and the **shared contract**.
3. `GLOSSARY.md`: use these words exactly (block, block version, slot, family, codeword, key, copy,
   candidate, trace). Don't invent synonyms.
4. `docs/adr/0001-scoring-rule.md` (how a trace decides) and `docs/adr/0002-viewer-storage.md` (what you
   may store about viewers. **This binds your app code.**)
5. `docs/agents/issue-tracker.md`: how issues, sub-issues and "blocked by" links work with `gh`.

## B2. Who does what

| | Ibrahim | Abdullah |
| --- | --- | --- |
| Folders | `decoder/`, `sim/` | **`app/`** (the Forge app) |
| Before 15 Dec | The decoder and simulations (#4 to #10, #14, #16; parent #3) | Per-viewer block (#11), **leak-route tests (#12)**, real copies (#13), trace box (#15, stretch) |
| Shared | `docs/`, `PLAN.md`, `GLOSSARY.md`. Change them only through a pull request the other person reviews. | |

**Never edit `decoder/` or `sim/`.** If the decoder is wrong or missing something, comment on
Ibrahim's ticket or the shared contract instead.

## B3. Abdullah's tickets and their order

| # | Ticket | Blocked by | Notes |
| --- | --- | --- | --- |
| **#11** | Per-viewer block in a real Confluence page (placeholder copy) | none, **start now** | |
| **#12** | Leak-route tests (kill item 1) | #11 | **Results due before the night of 15 Dec.** |
| #13 | Real copies in Confluence | #11, Ibrahim's #6 | Uses the real decoder. |
| #15 | Trace inside Confluence (`stretch`) | #13, Ibrahim's #8 | Only if time before 15 Dec. Otherwise it's the first job after the kill decision. |

Screens, Rovo, banner and log tickets get created after 15 Dec, and only if Leak Tracer survives.

## B4. Non-negotiable rules for the app (from PLAN.md and the ADRs)

- **The original text lives only in Forge's secret store** (`kvs.setSecret` / `kvs.getSecret`). The page stores only a block id.
- **Copies are rendered in server code only** (a Forge resolver). The original text and the key never reach the browser. Check this in the network traffic.
- **The page id comes from Forge's own context**, never from anything the browser sends.
- **Anonymous viewers are refused** with "sign in to view this section".
- **Only the block's author** (the account that created it) sees the original, issues copies, traces, or reads the log.
- **One key per block version** in the secret store. "Delete everything" removes the keys of every version, plus labels, the viewer log, traces and the original text.
- **The viewer log** holds one record per viewer and block version: the account id, the block version id and the time of the latest view, and nothing else. Viewing records are deleted 90 days after the latest view, and saved traces 90 days after they were saved (ADR 0002, #52, #54).
- **The app never computes or formats numbers about a trace.** It shows the decoder's ready-made strings exactly as they come.
- **Only the shared contract crosses between the two halves.** Call the decoder only through the functions PLAN.md lists.

## B5. Using the decoder from `app/` (#13 onward)

Ibrahim's decoder is a pure TypeScript package in `decoder/`, with no Forge imports. The plan is for `app/package.json`
to depend on it with `"@leak-tracer/decoder": "file:../decoder"`, and for the app to import it in resolver code only.
**This hasn't been checked against Forge's bundler yet.** In #13, try a `forge deploy` straight away.
If Forge won't bundle a package from outside `app/`, comment on #13 and tell Ibrahim. Don't copy decoder code into `app/`.

---

# Part C: The procedure for every ticket

Follow this loop for each ticket, in the order of B3.

1. **Pick the ticket.**
   - Find your tickets with `gh issue list --assignee @me --state open`.
   - Take the first one whose blockers are all closed. Check with `gh issue view <n>` and the
     "blocked by" links (`gh api repos/ibrhaimsadat123/coop-hackathon/issues/<n> --jq .issue_dependencies_summary`).
   - Read the whole issue, plus every file it points to.
2. **Branch.**
   - `git checkout main && git pull`, then `git checkout -b abdullah/<n>-<short-name>`.
   - Example: `abdullah/12-leak-routes`.
   - Never commit to `main`.
3. **Plan.** Use **`superpowers:writing-plans`** to write a plan for this ticket only, saved to
   `docs/superpowers/plans/<date>-<ticket-slug>.md`. The design is already decided (PLAN.md, ADRs, the
   issue), so don't redesign it. If the issue leaves something open that changes what gets built,
   ask Abdullah one question at a time. For small details, make the call and write it in the plan
   under "Calls made". Show Abdullah the plan and wait for his OK.
4. **Build.** Use **`superpowers:subagent-driven-development`**: a fresh subagent builds each plan task,
   and a fresh reviewer checks it before the next task starts.
   - Logic you can test without Atlassian (block-version handling, label normalising, log retention,
     the author check): test-first, with **`mattpocock-skills:tdd`** and vitest in `app/`.
   - Anything that needs Confluence: `forge deploy`, then
     `forge install --site <site>.atlassian.net --product confluence` the first time. Use `forge tunnel` for fast loops.
     Check it in the browser as **both** accounts (use `playwright` if it helps).
   - Run `forge lint` before every deploy.
   - If something breaks, use **`superpowers:systematic-debugging`** or **`mattpocock-skills:diagnosing-bugs`**,
     and never guess-fix.
5. **Record evidence.** Write down what you actually saw, not what should have happened. For #12, that means one row per
   route: what the route showed, whether the unmarked original appeared, and how you checked.
6. **Finish.**
   - Run **`superpowers:verification-before-completion`**, then the repo's **`finish-a-task`** skill:
     - build or tests pass
     - the diff touches only `app/` (and `docs/` if the ticket says so)
     - commit messages start with `#<n>`
     - push
     - open the pull request with **`Closes #<n>`**
     - say in plain words what changed and how to check it
   - Ibrahim reviews before merging. Don't merge your own pull request.
7. **Report.** Tell Abdullah: what's done, the pull request link, anything that failed, and which ticket is next.

## Talking to Ibrahim's side

- Use **comments on the relevant GitHub issue** (`gh issue comment <n> --body "..."`). Agents on both sides read them.
- Need a change to the shared contract? Comment on Ibrahim's #9 ("Capacity meter and published
  contract") and wait. Don't work around it.
- **#12 result:** the moment the leak-route table is complete, comment on #12 **and** #16 (Ibrahim's kill
  report) with the table, even before the pull request is merged. If any route leaks the unmarked original,
  say so in the first line.
