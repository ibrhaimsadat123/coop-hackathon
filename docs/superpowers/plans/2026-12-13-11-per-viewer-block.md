# Plan: #11 Per-viewer block in a real Confluence page (placeholder copy)

Ticket: https://github.com/ibrhaimsadat123/coop-hackathon/issues/11
Branch: `abdullah/11-per-viewer-block`
Owner: Abdullah (folder `app/` only)
Status: approved by Abdullah, 13 Dec 2026

## Goal

The smallest Forge Confluence macro where:
- the author's text lives only in Forge's secret store, and the page stores nothing but the macro itself;
- each signed-in viewer sees their own copy, rendered in server code (placeholder change for now);
- anonymous viewers see "sign in to view this section";
- the page id is taken from the resolver's own context on the server, never from the browser.

## Acceptance criteria (from the ticket)

- [ ] Two accounts on the same page see different copies.
- [ ] The original text never reaches the browser of a non-author (check network traffic).
- [ ] Anonymous viewers are refused.
- [ ] Code lives in `app/` only. No secrets committed.

## Design

### Where things are stored (KVS, scope `storage:app`)

| Key | API | Value |
| --- | --- | --- |
| `block:<localId>` | `kvs.set` | `{ pageId, authorAccountId, blockVersionId, createdAt }` |
| `block:<localId>:text` | `kvs.setSecret` | the original text |

- `localId` is the macro instance id that Forge passes in the resolver context. It is already part of the page, so the page stores nothing new. [unverified: that `context.localId` is present in macro resolver calls. A community post shows it in a macro context. Check on the first deploy.]
- `kvs.setSecret` values can only be read with `kvs.getSecret` and are not returned by `kvs.query` (Forge docs).

### Resolver functions (server code, `app/src/resolvers/index.ts`)

All inputs that matter come from `req.context`, never from the payload. Forge's App context security page says resolver context is "secure, unalterable, and valid to be used for authorization". Browser `getContext` is not.

1. `getView()`:
   - no `context.accountId` → `{ state: "anonymous" }`
   - read `block:<localId>`
   - no block → `{ state: "empty" }` (the panel offers "Protect a section")
   - `block.pageId !== context.extension.content.id` → `{ state: "wrong-page" }` ("This section belongs to another page")
   - caller is the author → `{ state: "author", original }`
   - anyone else → `{ state: "viewer", copy: renderPlaceholder(original, accountId) }`
2. `saveBlock({ text })`:
   - refuse anonymous;
   - refuse if a block exists and the caller is not its author;
   - refuse empty text or text over 5,000 characters;
   - store the record and the secret;
   - the caller becomes the author on first save.

### Pure logic (no Forge imports, `app/src/logic.ts`, unit-tested)

- `decideView(block, ctx)` returns the state object above.
- `renderPlaceholder(text, accountId)` returns `text + " [" + accountId.slice(0, 4) + "]"`. This will be replaced in #13 by Ibrahim's `render()` through the shared contract.
- `validateText(text)`.

### Front end (UI Kit, `app/src/frontend/index.tsx`)

- On load, `invoke("getView")`.
- States:
  - `anonymous`: show "sign in to view this section".
  - `wrong-page`: show the refusal line.
  - `empty`: show a text area and a "Protect this section" button, which calls `saveBlock`.
  - `author`: show the original plus the label "You are the author. Others see their own copy."
  - `viewer`: show the copy only.
- The front end never receives the original unless the caller is the author.

### Manifest (`app/manifest.yml`)

- One `macro` module, title "Leak Tracer block", UI Kit, with a resolver.
- `permissions.scopes: [storage:app]`.
- Anonymous access: Forge turns off unlicensed and anonymous access by default. To show the "sign in" line to anonymous viewers, add `unlicensedAccess: [anonymous]` to the macro. [unverified: confirm the exact key name on the macro module page before the first deploy.]

## Tasks

1. Scaffold:
   - `forge create` (Confluence, UI Kit macro) into a temp folder, then move it into `app/`;
   - add `@forge/kvs`, vitest and TypeScript;
   - `forge lint` passes.
2. Test-first, write `logic.ts` with vitest:
   - every state in `decideView`;
   - the placeholder differs for two account ids;
   - `validateText` limits.
3. Resolvers:
   - write `getView` and `saveBlock` using `logic.ts` and KVS;
   - `forge lint`.
4. Front end: the 5 states.
5. Deploy and install:
   - `forge deploy`, then `forge install --site <site>.atlassian.net --product confluence`;
   - add the macro to a page as account A and protect a test paragraph.
6. Check on the site, and write down what you actually see:
   - account A (author) sees the original;
   - account B sees the copy with B's 4 characters;
   - in B's browser DevTools, Network tab: search the responses for a unique word from the original. It must not appear except inside B's copy (the placeholder copy still contains the text, so use the suffix and the author-only label to tell them apart, and note this limit);
   - log out or use a private window: "sign in to view this section" (only if the space allows anonymous access; otherwise record "anonymous access off in this space");
   - copy the macro to a second page: "This section belongs to another page".
7. Finish: `superpowers:verification-before-completion`, then `finish-a-task`, then a pull request with `Closes #11` and the results.

## Calls made

- Block id = the macro's `localId`. No extra id is written into the page.
- The viewer log (ADR 0002) is not part of #11. It comes with the real copies or the log ticket. Noted so the reviewer knows it is deliberate.
- The author is the first signed-in account to save text into an empty block. Matches PLAN.md ("the account that created the block").
- Text limit of 5,000 characters, to keep one KVS value small.

## Known limit of the placeholder

The placeholder copy is the original plus a suffix. So in #11 the original wording does reach the viewer, by design. The real test, "the unmarked original never reaches the browser", only becomes meaningful with Ibrahim's real `render()` in #13, and it is what #12 checks route by route. For #11, the network check proves that the browser receives only what the resolver chose to send (copy or original), and that the browser never sends the page id.

## Risks to check on the first deploy

- `context.localId` and `context.extension.content.id` present in the resolver context for a macro.
- UI Kit macro loading on the site (one community report of a UI Kit panel stuck on its loading skeleton).
- Anonymous access setting name and behaviour.
