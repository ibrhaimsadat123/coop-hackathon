// Pure rules for the per-viewer block. No Forge imports, so it can be unit-tested.

// The two-page demo memo is about 5,800 characters. 20,000 is about six pages, well under KVS's 240 KB per value.
export const MAX_TEXT_LENGTH = 20_000;

export const DEFAULT_EXPECTED_AUDIENCE = 10;
export const MAX_EXPECTED_AUDIENCE = 100_000;

/**
 * The banner above every viewer's copy (#44; same words as the README's privacy section). It is
 * part of the server's viewer answer, so a copy never goes out without it. It sits outside the
 * marked text, and nothing can hide it.
 */
/** The line shown with a label copy (#42), apart from the copied text, so deleting it removes no marks. */
export const LABEL_NOTICE = "This copy is individually marked for its recipient";

export const VIEWER_BANNER =
  "This copy is marked for you. Each reader sees slightly different wording, and this app records that your account viewed this version so a leak can be traced.";

/**
 * The stored record for one block (KVS key `block:<localId>`). Each version's text, slots and key
 * are kept under their own keys (see blocks.ts). Records saved by #11 have no currentVersion.
 */
export interface BlockRecord {
  pageId: string;
  authorAccountId: string;
  /** True once Forge reported the author's account closed; authorAccountId is then "". */
  authorLeft?: boolean;
  /** The version viewers get now. Versions count up from 1 and are never overwritten. */
  currentVersion?: number;
  /** How many people the author expects to read the block. Used for the amber warning later. */
  expectedAudience?: number;
  createdAt: string;
  /** The author's switch for this section (#45). Missing means off: Leak Tracer is off by default. */
  sectionOn?: boolean;
  /**
   * Set by "Delete everything" (#43), ISO. The record is kept, without currentVersion, so the author
   * can protect the section again and a trace can say there is nothing left to trace.
   */
  deletedAt?: string;
}

/** Facts about the caller, taken only from the resolver's own context, never from the browser. */
export interface CallerContext {
  accountId: string | undefined;
  pageId: string | undefined;
}

export type View =
  | { state: "anonymous" }
  /** deletedAt: when the author used "Delete everything" (#43), shown to the author only. */
  | { state: "empty"; deletedAt?: string }
  | { state: "wrong-page" }
  | { state: "unavailable" }
  /** A switch is off (#45): no copy, nothing logged, only this plain message. */
  | { state: "off"; message: string }
  | { state: "author"; original: string }
  | { state: "viewer"; banner: string; copy: string };

export type Check = { ok: true } | { ok: false; reason: string };

/** Who the caller is for this block. The server fills in the text afterwards. */
export type Role = "anonymous" | "empty" | "wrong-page" | "unavailable" | "author" | "viewer";

export function decideRole(block: BlockRecord | undefined, ctx: CallerContext): Role {
  if (!ctx.accountId) return "anonymous";
  if (!block) return "empty";
  if (!ctx.pageId || block.pageId !== ctx.pageId) return "wrong-page";
  const isAuthor = ctx.accountId === block.authorAccountId;
  // A block saved by #11 has no version: its author may protect it again, nobody else sees it.
  if (block.currentVersion === undefined) return isAuthor ? "empty" : "unavailable";
  return isAuthor ? "author" : "viewer";
}

export const AUTHOR_LEFT = "The author of this section has left, so nobody can change or trace it yet.";

export function decideSave(block: BlockRecord | undefined, ctx: CallerContext): Check {
  if (!ctx.accountId) return { ok: false, reason: "Sign in to protect a section." };
  if (!ctx.pageId) return { ok: false, reason: "This section is not on a page." };
  if (block?.authorLeft) return { ok: false, reason: AUTHOR_LEFT };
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
    return { ok: false, reason: "Paste the text to protect." };
  }
  if (text.length > MAX_TEXT_LENGTH) {
    return { ok: false, reason: `Keep it to ${MAX_TEXT_LENGTH.toLocaleString("en-US")} characters or fewer.` };
  }
  return { ok: true };
}

/** Reads the expected audience from the browser. Missing means the default; anything else must be a whole number in range. */
export function parseExpectedAudience(value: unknown): { ok: true; value: number } | { ok: false; reason: string } {
  if (value === undefined || value === null || value === "") return { ok: true, value: DEFAULT_EXPECTED_AUDIENCE };
  const n = typeof value === "string" ? Number(value.trim()) : value;
  if (typeof n !== "number" || !Number.isInteger(n) || n < 1 || n > MAX_EXPECTED_AUDIENCE) {
    return {
      ok: false,
      reason: `Expected readers must be a whole number from 1 to ${MAX_EXPECTED_AUDIENCE.toLocaleString("en-US")}.`,
    };
  }
  return { ok: true, value: n };
}
