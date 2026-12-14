// Server-side flow for one block: check, protect, and show. Storage goes through the Store
// interface, so tests can use an in-memory store; the resolver passes Forge KVS.
//
// Rules from the #13 plan:
// - The original text of a version is stored once and always passed back unchanged to the decoder.
// - The slot list of a version is stored once and never recomputed with findSlots.
// - Every save makes a new version. Old versions keep their text, slots and key, so old copies stay traceable.
// - A viewer response never holds the original, the key or the slots.

import { randomBytes } from "node:crypto";
import { capacity, codeword, findSlots, render, type Slot } from "../vendor/decoder/dist/index.js";
import {
  BlockRecord,
  CallerContext,
  Check,
  View,
  VIEWER_NOTICE,
  decideRole,
  decideSave,
  parseExpectedAudience,
  validateText,
} from "./logic";

export interface Store {
  get<T>(key: string): Promise<T | undefined>;
  set<T>(key: string, value: T): Promise<void>;
  getSecret<T>(key: string): Promise<T | undefined>;
  setSecret<T>(key: string, value: T): Promise<void>;
  /** Every entry whose key starts with prefix. */
  listByPrefix<T>(prefix: string): Promise<{ key: string; value: T }[]>;
}

export const keys = {
  record: (localId: string) => `block:${localId}`,
  text: (localId: string, n: number) => `block:${localId}:v:${n}:text`,
  slots: (localId: string, n: number) => `block:${localId}:v:${n}:slots`,
  key: (localId: string, n: number) => `block:${localId}:v:${n}:key`,
  // One key per viewer and version, so two viewers arriving at once can never overwrite each other.
  viewersPrefix: (localId: string) => `block:${localId}:viewers:`,
  viewer: (localId: string, n: number, accountId: string) => `block:${localId}:viewers:${n}:${accountId}`,
};

/** The id the decoder uses for one version. It includes the block id, so two blocks never share one. */
export const blockVersionId = (localId: string, n: number) => `${localId}:v${n}`;

export interface ViewerEntry {
  accountId: string;
  version: number;
  firstSeen: string;
}

/** What the author sees about one swap spot before protecting. */
export interface SlotPreview {
  id: number;
  family: string;
  /** The author's own wording first. */
  forms: [string, string];
  context: string;
}

export type CheckResult =
  | { ok: false; reason: string }
  | { ok: true; meter: string; level: "ok" | "warn"; warning: string | null; slots: SlotPreview[] };

interface TextPayload {
  text?: unknown;
  expectedAudience?: unknown;
}

type Measured =
  | { ok: false; reason: string }
  | { ok: true; text: string; expectedAudience: number; slots: Slot[]; meter: string; level: "ok" | "warn"; warning: string | null };

/** Checks who may save, then runs findSlots and capacity. Stores nothing. */
async function measure(store: Store, ctx: CallerContext, localId: string | undefined, payload: unknown): Promise<Measured> {
  if (!localId) return { ok: false, reason: "This section has no id yet. Reload the page." };
  const block = await store.get<BlockRecord>(keys.record(localId));
  const allowed = decideSave(block, ctx);
  if (!allowed.ok) return allowed;

  const { text, expectedAudience } = (payload ?? {}) as TextPayload;
  const valid = validateText(text);
  if (!valid.ok) return valid;
  const audience = parseExpectedAudience(expectedAudience);
  if (!audience.ok) return audience;

  let slots: Slot[];
  let report: ReturnType<typeof capacity>;
  try {
    slots = findSlots(text as string);
    report = capacity(text as string, slots, audience.value);
  } catch (e) {
    console.error("measure failed", e);
    return { ok: false, reason: "This text could not be checked." };
  }
  if (report.refused !== null || report.level === "refuse") {
    return { ok: false, reason: report.refused ?? report.text.warning ?? "This text cannot be marked." };
  }
  return {
    ok: true,
    text: text as string,
    expectedAudience: audience.value,
    slots,
    meter: report.text.meter,
    level: report.level,
    warning: report.text.warning,
  };
}

function preview(text: string, slot: Slot): SlotPreview {
  // About 30 characters each side, cut at a space so no word is split.
  const start = Math.max(0, slot.start - 30);
  const before = text.slice(start, slot.start).replace(start > 0 ? /^\S*\s/ : /^/, "");
  const after = text.slice(slot.end, slot.end + 30).replace(slot.end + 30 < text.length ? /\s\S*$/ : /$/, "");
  const mine = text.slice(slot.start, slot.end);
  const other = slot.forms[1 - slot.original];
  return {
    id: slot.id,
    family: slot.family,
    forms: [mine, other],
    context: `${before}[${mine}]${after}`.replace(/\s+/g, " ").trim(),
  };
}

/** "Check this text": the meter and the proposed swap spots. Stores nothing. */
export async function checkText(store: Store, ctx: CallerContext, localId: string | undefined, payload: unknown): Promise<CheckResult> {
  const m = await measure(store, ctx, localId, payload);
  if (!m.ok) return m;
  return { ok: true, meter: m.meter, level: m.level, warning: m.warning, slots: m.slots.map((s) => preview(m.text, s)) };
}

/**
 * "Protect": checks again on the server, then stores a new version. A refused text stores nothing.
 * The slot list is computed here from the text being stored, never taken from the browser.
 */
export async function protect(
  store: Store,
  ctx: CallerContext,
  localId: string | undefined,
  payload: unknown,
  newKey: () => Uint8Array = () => randomBytes(32),
): Promise<Check> {
  const m = await measure(store, ctx, localId, payload);
  if (!m.ok) return m;
  const id = localId as string;

  const block = await store.get<BlockRecord>(keys.record(id));
  const n = (block?.currentVersion ?? 0) + 1;

  // Version pieces first, record last, so the record never points at a version that is not all there.
  await store.setSecret(keys.text(id, n), m.text);
  await store.set(keys.slots(id, n), m.slots);
  await store.setSecret(keys.key(id, n), Buffer.from(newKey()).toString("base64"));

  const record: BlockRecord = {
    pageId: block?.pageId ?? ctx.pageId!,
    authorAccountId: block?.authorAccountId ?? ctx.accountId!,
    currentVersion: n,
    expectedAudience: m.expectedAudience,
    createdAt: block?.createdAt ?? new Date().toISOString(),
  };
  await store.set(keys.record(id), record);
  return { ok: true };
}

/** Adds the viewer to the log for this version, unless they are already in it. */
async function logViewer(store: Store, localId: string, n: number, accountId: string): Promise<void> {
  const key = keys.viewer(localId, n, accountId);
  if ((await store.get<ViewerEntry>(key)) !== undefined) return;
  await store.set<ViewerEntry>(key, { accountId, version: n, firstSeen: new Date().toISOString() });
}

/** Every viewer ever served a copy of this block, one entry per account and version. */
export async function listViewers(store: Store, localId: string): Promise<ViewerEntry[]> {
  const entries = await store.listByPrefix<ViewerEntry>(keys.viewersPrefix(localId));
  return entries.map((e) => e.value);
}

/**
 * What this caller sees. Nothing from the browser is used: the text, slots and key all come from
 * storage, and the caller from Forge's context.
 */
export async function getView(store: Store, ctx: CallerContext, localId: string | undefined): Promise<View> {
  if (!ctx.accountId) return { state: "anonymous" };
  if (!localId) return { state: "unavailable" };

  const block = await store.get<BlockRecord>(keys.record(localId));
  const role = decideRole(block, ctx);
  if (role !== "author" && role !== "viewer") return { state: role };

  const n = block!.currentVersion!;
  const original = await store.getSecret<string>(keys.text(localId, n));
  if (original === undefined) return { state: "unavailable" };
  if (role === "author") return { state: "author", original };

  const slots = await store.get<Slot[]>(keys.slots(localId, n));
  const key64 = await store.getSecret<string>(keys.key(localId, n));
  if (!slots || !key64) return { state: "unavailable" };

  let copy: string;
  try {
    const key = new Uint8Array(Buffer.from(key64, "base64"));
    copy = render(original, slots, codeword(key, `acct:${ctx.accountId}`, blockVersionId(localId, n), slots));
  } catch (e) {
    // The stored pieces do not fit together. Never show a copy made from the wrong pieces.
    console.error("render failed", e);
    return { state: "unavailable" };
  }
  // Log before showing, so no copy goes out without an entry a trace can find.
  await logViewer(store, localId, n, ctx.accountId);
  return { state: "viewer", copy, notice: VIEWER_NOTICE };
}
