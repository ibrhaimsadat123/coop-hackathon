# Codegeist 2026: what the submission needs

Read on 16 Dec 2026 from the official pages:

- Rules: https://codegeist2026.devpost.com/rules
- Overview ("What to submit", judging): https://codegeist2026.devpost.com/

The "Enter a Submission" form itself needs a Devpost login, so its exact field list was not read.
Items marked [CHECK] come from how Devpost forms usually look, not from this hackathon's pages.

## Deadline

- Submission period: 27 Oct 2026, 9:00 am PT, to **Tue 22 Dec 2026, 12:00 pm PT** (Wed 23 Dec, 1:00 am
  Pakistan time). After that the submission can't be changed.
- Our own internal deadline: night of 21 Dec (#50).
- Judging: 5 Jan to 3 Feb 2027.

## Required by the rules

| # | Item | Rule text (short) | Where we have it |
| --- | --- | --- | --- |
| 1 | **A Forge app** that works with at least one of Jira, Confluence, JSM, Bitbucket, Teamwork Graph or Rovo | "build an app using Atlassian's Forge platform and integrate with at least one Atlassian product" | Confluence macro on Forge (`app/`) |
| 2 | **A category** | Software Teams, Business Teams or Specialized Industries | Business Teams (PLAN.md) |
| 3 | **Bonus prizes chosen, with any write-up the bonus needs** | "Select the Category and Bonus Prizes ... Provide any applicable write-up" | Best Agents (Rovo), only if the agent is deployed. See WRITEUP.md |
| 4 | **Demo video** | "should be less than five (5) minutes. Judges are not required to watch beyond five minutes"; must show the project "functioning on the device for which it was built"; "must be uploaded to and made publicly visible on YouTube"; no third-party trademarks or copyrighted music without permission | VIDEO-SCRIPT.md and SHOT-LIST.md (aim: under 3:00) |
| 5 | **Installation link** for judges | "Provide access to an installation link ... follow the instructions to start sharing your app" (developer.atlassian.com/platform/forge/distribute-your-apps/#start-sharing-your-app) | Not made yet. Only the app's owner in the developer console can make it |
| 6 | **Setup instructions for judges** | "Detailed instructions must be provided for all configuration steps ... and any integrations" | Testing instructions in WRITEUP.md, from README "Install and try it" |
| 7 | **Text description** of features and functionality | "Include a text description that should explain the features and functionality" | WRITEUP.md |
| 8 | **How it meets the main technology requirement** | "Explain how your project meets the main technology requirement" | WRITEUP.md, "How we built it on Forge" |
| 9 | **Original work, owned by us** | Open source is allowed if we build on it and follow its licence | Yes. No third-party code besides npm packages |
| 10 | **English** | All materials in English, or with a translation | Yes |
| 11 | **Team representative** | A team must name one person to submit for it | [CHECK] Ibrahim or Abdullah? |

## The app must also

- **Install from the link in a judge's site** and "run consistently".
- **Work as shown in the video and the text.** "It must function as depicted in the video and/or
  expressed in the text description." So nothing planned may be shown or described as working.
- Be new, or updated on Forge after 27 Oct 2026, with a Forge manifest and at least one Forge module.
  Ours is new.

## Usual Devpost form fields [CHECK]

These are on most Devpost forms. Confirm when we open the form.

- Project name and a short tagline (about 200 characters).
- "About the project" in Markdown. Devpost suggests: Inspiration, What it does, How we built it,
  Challenges we ran into, Accomplishments, What we learned, What's next.
- "Built with" tags.
- "Try it out" links (repo, installation link).
- Image gallery (screenshots).
- Video link (YouTube).
- Hackathon-specific questions. We expect at least: category, bonus prizes, installation link,
  testing instructions, the technology requirement. There may be more.

## Judging

**Stage one (pass/fail):** "the Project reasonably fits the theme and reasonably applies the required
APIs/SDKs".

**Stage two: five criteria, 20% each.** Ties are broken by criteria in this order.

| Criterion | Question the judges ask (verbatim) |
| --- | --- |
| Technological Implementation | "Does the app feel like a genuine, working, non-trivial implementation when tested, not just a shallow wrapper or a single hardcoded demo path?" |
| Design | "Does the project deliver a complete, coherent product experience — not just a technical proof of concept?" |
| Potential Impact | "Does the project make a credible, specific case for solving a real problem for a real audience — and does the solution actually address that problem based on what's demonstrated?" |
| Innovation/Idea | "How creative and novel is the concept and does the project differ from existing concepts?" |
| Presentation | "Does the video clearly demonstrate the project working end-to-end? Does the pitch communicate what problem is solved, who it's for, and why it matters? Is the overall presentation easy to follow?" |

What this means for us:

- **Technological Implementation:** judges will install it and test it. Any text a judge pastes must
  give an honest answer, not only our demo memo.
- **Design:** without the privacy screens (banner, switches, Log tab) it may read as a proof of
  concept. They are Abdullah's #43, #44 and #45.
- **Potential Impact:** the board-pack-to-outsiders story, and saying who it is for.
- **Innovation:** we name EchoMark ourselves and say how we differ.
- **Presentation:** it must work end to end in the video. That is why the script shows only what
  works on the site.

## Prizes

| Prize | Amount | Count |
| --- | --- | --- |
| 1st, 2nd, 3rd place | $15,000 / $8,000 / $5,000 | one each per category |
| Best Agents (Rovo/Assignable agents) | $1,500 | 6 |
| Best app with Atlassian MCP | $1,500 | 6 |
| Best apps with Teamwork Graph integration | $1,500 | 6 |
| Best Marketplace published app | $1,500 | 6 |
| Participation (swag pack) | | first 300 eligible, max 4 per submission |

One submission can win at most one grand prize and one bonus prize.

**Best Agents** requires "a Forge app that uses the rovo:agent module, the rovo:agentConnector module,
or apps with reusable rovo:skill rovo:action that other agents can invoke as tools". Our `rovo:agent`
and four `action` modules (PRs #83 and #84) were merged into `abdullah/13-real-copies` on 16 Dec, so
they are in the manifest of the build on the site (4.3.0, 19 Dec). **Not checked yet:** whether Rovo
runs on his site at all (it's a Confluence Standard trial), and the #40 test conversations. The
video is planned to work without Rovo. (Updated 19 Dec.)

We qualify for no other bonus: no `rovo:mcp` module, no Teamwork Graph, not on the Marketplace.

## Open questions for Ibrahim

1. **Who is the team representative** who submits on Devpost: you or Abdullah?
2. **Installation link.** Only the app's owner in the developer console can make it. Is that
   Abdullah? It has to come from the final deployed version before 22 Dec.
3. **Best Agents bonus.** #81 to #84 are merged now. Enter only if Abdullah confirms Rovo runs on his
   site after deploy and the test conversations pass, by 21 Dec. Do you agree?
4. **Repo visibility.** The rules don't ask for a repo link, but the README is our testing guide. Will
   the repo be public on submission day? If not, the testing instructions must stand on their own.
5. **Acceptable use.** PLAN.md said we would ask the organizers whether the per-viewer path fits
   Atlassian's acceptable use policy. #51 was closed because they didn't answer. Do you want a line
   about it in the write-up, or leave it to the privacy section?
