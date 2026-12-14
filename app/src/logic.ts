// Pure rules for the per-viewer block. No Forge imports, so it can be unit-tested.

export const MAX_TEXT_LENGTH = 5000;

/** The stored record for one block (KVS key `block:<localId>`). The text is kept apart, as a secret. */
export interface BlockRecord {
  pageId: string;
  authorAccountId: string;
  blockVersionId: string;
  createdAt: string;
}

/** Facts about the caller, taken only from the resolver's own context, never from the browser. */
export interface CallerContext {
  accountId: string | undefined;
  pageId: string | undefined;
}

export type View =
  | { state: "anonymous" }
  | { state: "empty" }
  | { state: "wrong-page" }
  | { state: "unavailable" }
  | { state: "author"; original: string }
  | { state: "viewer"; copy: string };

export type Check = { ok: true } | { ok: false; reason: string };

/**
 * Placeholder copy until #13 swaps in the decoder's render().
 * Uses the last 4 characters: real Atlassian ids share the "712020:" prefix.
 */
export function renderPlaceholder(text: string, accountId: string): string {
  return `${text} [${accountId.slice(-4)}]`;
}

export function decideView(
  block: BlockRecord | undefined,
  original: string | undefined,
  ctx: CallerContext,
): View {
  if (!ctx.accountId) return { state: "anonymous" };
  if (!block) return { state: "empty" };
  if (!ctx.pageId || block.pageId !== ctx.pageId) return { state: "wrong-page" };
  if (original === undefined) return { state: "unavailable" };
  if (ctx.accountId === block.authorAccountId) return { state: "author", original };
  return { state: "viewer", copy: renderPlaceholder(original, ctx.accountId) };
}

export function decideSave(block: BlockRecord | undefined, ctx: CallerContext): Check {
  if (!ctx.accountId) return { ok: false, reason: "Sign in to protect a section." };
  if (!ctx.pageId) return { ok: false, reason: "This section is not on a page." };
  if (block && block.authorAccountId !== ctx.accountId) {
    return { ok: false, reason: "Only the author can change this section." };
  }
  if (block && block.pageId !== ctx.pageId) {
    return { ok: false, reason: "This section belongs to another page." };
  }
  return { ok: true };
}

export function validateText(text: unknown): Check {
  if (typeof text !== "string" || text.trim() === "") {
    return { ok: false, reason: "Type the text to protect." };
  }
  if (text.length > MAX_TEXT_LENGTH) {
    return { ok: false, reason: `Keep it to ${MAX_TEXT_LENGTH.toLocaleString("en-US")} characters or fewer.` };
  }
  return { ok: true };
}
