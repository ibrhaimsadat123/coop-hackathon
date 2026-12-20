// Server-side flow for one block: check, protect, and show. Storage goes through the Store
// interface, so tests can use an in-memory store; the resolver passes Forge KVS.
//
// Rules from the #13 plan:
// - The original text of a version is stored once and always passed back unchanged to the decoder.
// - The slot list of a version is stored once and never recomputed with findSlots.
// - Every save makes a new version. Old versions keep their text, slots and key, so old copies stay traceable.
// - A viewer response never holds the original, the key or the slots.

import { createHash, randomBytes, randomUUID } from "node:crypto";
import { candidateIdForLabel, capacity, codeword, findSlots, render, trace, type Candidate, type CandidateId, type Slot, type TraceResult } from "../vendor/decoder/dist/index.js";
import { normalize } from "../vendor/decoder/dist/normalize.js";
import {
  AUTHOR_LEFT,
  BlockRecord,
  DEFAULT_EXPECTED_AUDIENCE,
  CallerContext,
  Check,
  View,
  LABEL_NOTICE,
  VIEWER_BANNER,
  decideRole,
  decideSave,
  parseExpectedAudience,
  validateText,
} from "./logic";
import { bothOn, markShared, offMessage, siteIsOn } from "./switches";

export interface Store {
  get<T>(key: string): Promise<T | undefined>;
  set<T>(key: string, value: T): Promise<void>;
  /** Delete a plain value. */
  delete(key: string): Promise<void>;
  getSecret<T>(key: string): Promise<T | undefined>;
  setSecret<T>(key: string, value: T): Promise<void>;
  /** Delete a secret value. */
  deleteSecret(key: string): Promise<void>;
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
  /** When the version was saved, shown with a trace result. */
  versionMeta: (localId: string, n: number) => `block:${localId}:v:${n}:meta`,
  // One key per label and version. KVS keys allow only some characters, so the key holds a hash of the label id.
  labelsPrefix: (localId: string, n: number) => `block:${localId}:labels:${n}:`,
  label: (localId: string, n: number, labelId: string) =>
    `block:${localId}:labels:${n}:${createHash("sha256").update(labelId).digest("hex").slice(0, 32)}`,
  tracesPrefix: (localId: string) => `block:${localId}:traces:`,
  /** The time comes first, so traces list oldest first. */
  trace: (localId: string, time: string, traceId: string) => `block:${localId}:traces:${time}:${traceId}`,
  tracePasted: (localId: string, traceId: string) => `block:${localId}:trace:${traceId}:pasted`,
};

/** The id the decoder uses for one version. It includes the block id, so two blocks never share one. */
export const blockVersionId = (localId: string, n: number) => `${localId}:v${n}`;

export interface VersionMeta {
  createdAt: string;
  /**
   * The spots the author unticked for this version, each as the SHA-256 (hex) of its preview context
   * ("words [spot] words"). Only hashes: the meta is plain storage, and the author's text lives only
   * in the secret store. Missing on versions saved before #41, which carry nothing over.
   */
  untickedHashes?: string[];
}

/** A label copy issued by the author, for one version. */
export interface LabelEntry {
  labelId: CandidateId;
  /** The label as the author first typed it. It is the name trace shows. */
  label: string;
  version: number;
  /** Every time this label's copy was handed out, the first one included. */
  issues: { time: string; byAccountId: string }[];
}

export interface ViewerEntry {
  accountId: string;
  version: number;
  /** The latest view, ISO. Moves forward at most once a day. */
  time: string;
}

export function viewerTime(e: ViewerEntry | { firstSeen?: string; time?: string }): string {
  return e.time ?? ("firstSeen" in e ? e.firstSeen : undefined) ?? "";
}

/** What the author sees about one swap spot before protecting. */
export interface SlotPreview {
  id: number;
  family: string;
  /** The author's own wording first. */
  forms: [string, string];
  context: string;
  /** Ticked spots are swapped in the copies. An unticked spot keeps the author's wording in every copy. */
  ticked: boolean;
}

export type CheckResult =
  | { ok: false; reason: string }
  | {
      ok: true;
      meter: string;
      /** "refuse" only when the author's unticking leaves too few spots; re-ticking fixes it. */
      level: "ok" | "warn" | "refuse";
      warning: string | null;
      slots: SlotPreview[];
    };

interface TextPayload {
  text?: unknown;
  expectedAudience?: unknown;
  /** Ids of the swap spots the author unticked. Missing on the first check of a text. */
  excludedSlots?: unknown;
  /** The author's switch for this section (#45), from the Protect form. Missing keeps it as it was. */
  sectionOn?: unknown;
}

/** Most spots the browser may untick in one call. Far more than any text the app accepts has. */
const MAX_EXCLUDED = 5_000;

type Measured =
  | { ok: false; reason: string }
  | {
      ok: true;
      text: string;
      expectedAudience: number;
      /** Every spot findSlots found, ticked or not. */
      allSlots: Slot[];
      /** The ticked spots: the list a protect stores. */
      kept: Slot[];
      meter: string;
      level: "ok" | "warn" | "refuse";
      warning: string | null;
    };

/** Reads the unticked spot ids from the browser. Ids findSlots did not find are dropped. */
function parseExcluded(value: unknown): { ok: true; ids: Set<number> } | { ok: false; reason: string } {
  if (!Array.isArray(value) || value.length > MAX_EXCLUDED || !value.every((v) => Number.isInteger(v))) {
    return { ok: false, reason: "The list of unticked swap spots was not understood. Check the text again." };
  }
  return { ok: true, ids: new Set(value as number[]) };
}

/** SHA-256 (hex) of a spot's preview context, so unticked spots can be matched without storing text. */
function contextHash(text: string, slot: Slot): string {
  return createHash("sha256").update(preview(text, slot).context).digest("hex");
}

/**
 * When the author changes the text of a protected section, the spots they unticked last time start
 * unticked again. A spot counts as the same when its wording and the words around it are unchanged.
 * Only used when the browser sends no list (the first check of the new text).
 */
async function carriedOver(store: Store, localId: string, block: BlockRecord | undefined, text: string, slots: Slot[]): Promise<Set<number>> {
  const out = new Set<number>();
  const n = block?.currentVersion;
  if (!n) return out;
  // Only what the author unticked is carried over. A version saved before #41, or with an older
  // decoder that found fewer spots, records nothing here, so nothing starts unticked by mistake.
  const meta = await store.get<VersionMeta>(keys.versionMeta(localId, n));
  const unticked = new Set(meta?.untickedHashes ?? []);
  if (unticked.size === 0) return out;
  for (const s of slots) if (unticked.has(contextHash(text, s))) out.add(s.id);
  return out;
}

/** Checks who may save, then runs findSlots and capacity on the ticked spots. Stores nothing. */
async function measure(store: Store, ctx: CallerContext, localId: string | undefined, payload: unknown): Promise<Measured> {
  if (!localId) return { ok: false, reason: "This section has no id yet. Reload the page." };
  const block = await store.get<BlockRecord>(keys.record(localId));
  const allowed = decideSave(block, ctx);
  if (!allowed.ok) return allowed;

  const { text, expectedAudience, excludedSlots } = (payload ?? {}) as TextPayload;
  const valid = validateText(text);
  if (!valid.ok) return valid;
  const audience = parseExpectedAudience(expectedAudience);
  if (!audience.ok) return audience;

  let allSlots: Slot[];
  let full: ReturnType<typeof capacity>;
  try {
    allSlots = findSlots(text as string);
    full = capacity(text as string, allSlots, audience.value);
  } catch (e) {
    console.error("measure failed", e);
    return { ok: false, reason: "This text could not be checked." };
  }
  // A text that can't be marked even with every spot ticked is refused outright, as before.
  if (full.refused !== null || full.level === "refuse") {
    return { ok: false, reason: full.refused ?? full.text.warning ?? "This text cannot be marked." };
  }

  let excluded: Set<number>;
  if (excludedSlots === undefined) {
    excluded = await carriedOver(store, localId, block, text as string, allSlots);
  } else {
    const parsed = parseExcluded(excludedSlots);
    if (!parsed.ok) return parsed;
    excluded = parsed.ids;
  }
  const kept = allSlots.filter((s) => !excluded.has(s.id));

  let report = full;
  if (kept.length !== allSlots.length) {
    try {
      report = capacity(text as string, kept, audience.value);
    } catch (e) {
      console.error("measure failed", e);
      return { ok: false, reason: "This text could not be checked." };
    }
  }
  const refused = report.refused !== null || report.level === "refuse";
  return {
    ok: true,
    text: text as string,
    expectedAudience: audience.value,
    allSlots,
    kept,
    meter: report.text.meter,
    level: refused ? "refuse" : report.level,
    warning: refused ? (report.refused ?? report.text.warning ?? "Too few swap spots are ticked to mark this text.") : report.text.warning,
  };
}

function preview(text: string, slot: Slot, ticked = true): SlotPreview {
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
    ticked,
  };
}

/** "Check this text": the meter and the proposed swap spots. Stores nothing. */
export async function checkText(store: Store, ctx: CallerContext, localId: string | undefined, payload: unknown): Promise<CheckResult> {
  const m = await measure(store, ctx, localId, payload);
  if (!m.ok) return m;
  const kept = new Set(m.kept.map((s) => s.id));
  return {
    ok: true,
    meter: m.meter,
    level: m.level,
    warning: m.warning,
    slots: m.allSlots.map((s) => preview(m.text, s, kept.has(s.id))),
  };
}

/**
 * "Protect": checks again on the server, then stores a new version. A refused text stores nothing.
 * The slot list is computed here from the text being stored, never taken from the browser. The
 * browser only says which spot ids the author unticked; those are left out of the stored list (#41).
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
  if (m.level === "refuse") return { ok: false, reason: m.warning ?? "Too few swap spots are ticked to mark this text." };
  const id = localId as string;

  const block = await store.get<BlockRecord>(keys.record(id));
  const n = (block?.currentVersion ?? 0) + 1;

  // Version pieces first, record last, so the record never points at a version that is not all there.
  await store.setSecret(keys.text(id, n), m.text);
  await store.set(keys.slots(id, n), m.kept);
  await store.setSecret(keys.key(id, n), Buffer.from(newKey()).toString("base64"));
  const kept = new Set(m.kept.map((s) => s.id));
  const untickedHashes = m.allSlots.filter((s) => !kept.has(s.id)).map((s) => contextHash(m.text, s));
  await store.set<VersionMeta>(keys.versionMeta(id, n), {
    createdAt: new Date().toISOString(),
    ...(untickedHashes.length > 0 ? { untickedHashes } : {}),
  });

  const record: BlockRecord = {
    pageId: block?.pageId ?? ctx.pageId!,
    authorAccountId: block?.authorAccountId ?? ctx.accountId!,
    currentVersion: n,
    expectedAudience: m.expectedAudience,
    createdAt: block?.createdAt ?? new Date().toISOString(),
    ...(block?.sectionOn !== undefined ? { sectionOn: block.sectionOn } : {}),
  };
  // The Protect form's tick box sets the author's switch. Anything but true or false keeps it as it was.
  const asked = (payload as TextPayload | undefined)?.sectionOn;
  if (typeof asked === "boolean") record.sectionOn = asked;
  await store.set(keys.record(id), record);
  if (record.sectionOn === true && (await siteIsOn(store))) await markShared(store, id);
  return { ok: true };
}

/** Refresh the viewer's entry at most once per 24 hours. */
async function logViewer(store: Store, localId: string, n: number, accountId: string): Promise<void> {
  const key = keys.viewer(localId, n, accountId);
  const existing = await store.get<ViewerEntry>(key);
  const now = new Date();
  if (existing && now.getTime() - Date.parse(viewerTime(existing)) < 24 * 60 * 60 * 1000) return;
  await store.set<ViewerEntry>(key, { accountId, version: n, time: now.toISOString() });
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
  // #43: after "Delete everything" the author starts again with an empty section, and is told why.
  if (role === "empty" && block?.deletedAt && ctx.accountId === block.authorAccountId) {
    return { state: "empty", deletedAt: formatVersionDate(block.deletedAt) };
  }
  if (role !== "author" && role !== "viewer") return { state: role };

  const n = block!.currentVersion!;
  const original = await store.getSecret<string>(keys.text(localId, n));
  if (original === undefined) return { state: "unavailable" };
  if (role === "author") return { state: "author", original };

  // #45: until the site admin and the author have both switched it on, a reader gets a plain
  // message, no copy, and nothing is written to the viewing records.
  if (!bothOn(await siteIsOn(store), block)) return { state: "off", message: await offMessage(store, localId) };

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
  await markShared(store, localId);
  return { state: "viewer", banner: VIEWER_BANNER, copy };
}

/** The meter colour: red on refuse, amber on warn or when issued copies pass the expected audience. */
export type MeterColour = "green" | "amber" | "red";

/** What the author sees about who holds a copy. No original, key or slots. */
export type Overview =
  | { ok: false; reason: string }
  | {
      ok: true;
      version: number;
      meter: { colour: MeterColour; text: string; reason: string | null };
      /** Copies of the current version handed out so far: logged viewers plus labels. */
      issued: number;
      expectedAudience: number;
      /** Labels of the current version, oldest first. */
      labels: { label: string; timesIssued: number; firstIssued: string }[];
      /** Logged viewers of any version, oldest first by the latest view, formatted with formatVersionDate. */
      viewers: { accountId: string; version: number; lastSeen: string }[];
    };

/**
 * The candidate count for the meter and for trace: the copies issued so far, or the expected
 * audience if larger. One function, so trace's sentence figure always matches the meter's (#37).
 */
export function meterCandidateCount(issued: number, expectedAudience: number): number {
  return Math.max(issued, expectedAudience);
}

/**
 * The meter colour and the line under it. capacity's own strings are shown as they are; only the
 * audience line is the app's. Pure, so it can be tested on its own.
 */
export function meterColour(
  level: "ok" | "warn" | "refuse",
  issued: number,
  expectedAudience: number,
): { colour: MeterColour; overAudience: boolean } {
  const overAudience = issued > expectedAudience;
  if (level === "refuse") return { colour: "red", overAudience };
  return { colour: level === "warn" || overAudience ? "amber" : "green", overAudience };
}

/**
 * "Copies" overview, author only: the meter for the current version, its labels with how often each
 * was handed out, and every logged viewer. The meter's candidate count is the issued copies or the
 * expected audience, whichever is larger, as for the meter in #37. Trace's count is not changed here.
 */
export async function getOverview(store: Store, ctx: CallerContext, localId: string | undefined): Promise<Overview> {
  if (!ctx.accountId) return { ok: false, reason: "Sign in to see who holds a copy." };
  if (!localId) return { ok: false, reason: "This section has no id yet. Reload the page." };
  const block = await store.get<BlockRecord>(keys.record(localId));
  if (block?.authorLeft) return { ok: false, reason: AUTHOR_LEFT };
  if (decideRole(block, ctx) !== "author") return { ok: false, reason: "Only the author can see who holds a copy." };

  const n = block!.currentVersion!;
  const text = await store.getSecret<string>(keys.text(localId, n));
  const slots = await store.get<Slot[]>(keys.slots(localId, n));
  if (text === undefined || !slots) return { ok: false, reason: "This section could not be loaded." };

  const labels = (await listLabels(store, localId, n)).sort((a, b) => a.issues[0].time.localeCompare(b.issues[0].time));
  const viewers = (await listViewers(store, localId)).sort((a, b) => viewerTime(a).localeCompare(viewerTime(b)));
  const issued = labels.length + viewers.filter((v) => v.version === n).length;
  const expectedAudience = block!.expectedAudience ?? DEFAULT_EXPECTED_AUDIENCE;

  let report: ReturnType<typeof capacity>;
  try {
    report = capacity(text, slots, meterCandidateCount(issued, expectedAudience));
  } catch (e) {
    console.error("overview capacity failed", e);
    return { ok: false, reason: "This section could not be measured." };
  }
  const { colour, overAudience } = meterColour(report.level, issued, expectedAudience);
  const reason =
    colour === "red"
      ? (report.refused ?? report.text.warning)
      : [
          report.level === "warn" ? report.text.warning : null,
          overAudience ? `${issued} copies are out, more than the ${expectedAudience} readers expected.` : null,
        ]
          .filter((x): x is string => !!x)
          .join(" ") || null;

  return {
    ok: true,
    version: n,
    meter: { colour, text: report.text.meter, reason },
    issued,
    expectedAudience,
    labels: labels.map((l) => ({ label: l.label, timesIssued: l.issues.length, firstIssued: formatVersionDate(l.issues[0].time) })),
    viewers: viewers.map((v) => ({ accountId: v.accountId, version: v.version, lastSeen: formatVersionDate(viewerTime(v)) })),
  };
}

export const MAX_LABEL_LENGTH = 100;

export const LABEL_SITE_OFF = "Leak Tracer is off for this site. A site admin can turn it on in the Leak Tracer settings page in Confluence admin.";
export const LABEL_SECTION_OFF = "Turn Leak Tracer on for this section first, at the top of the Text tab.";

export type LabelResponse =
  | { ok: false; reason: string }
  | { ok: true; label: string; copy: string; notice: string; version: number; reissued: boolean; timesIssued: number };

/** Every label issued for one version. */
export async function listLabels(store: Store, localId: string, n: number): Promise<LabelEntry[]> {
  return (await store.listByPrefix<LabelEntry>(keys.labelsPrefix(localId, n))).map((e) => e.value);
}

/**
 * "Label copy": author only. Makes the copy for a label of the current version, such as "Board pack",
 * for the author to paste elsewhere. The same label again, ignoring case and spacing, gives the
 * same copy and logs a re-issue. The issue is logged before the copy is returned. The response
 * never holds the original, the key or the slots.
 */
export async function issueLabel(
  store: Store,
  ctx: CallerContext,
  localId: string | undefined,
  payload: unknown,
): Promise<LabelResponse> {
  if (!ctx.accountId) return { ok: false, reason: "Sign in to make a label copy." };
  if (!localId) return { ok: false, reason: "This section has no id yet. Reload the page." };
  const block = await store.get<BlockRecord>(keys.record(localId));
  if (block?.authorLeft) return { ok: false, reason: AUTHOR_LEFT };
  if (decideRole(block, ctx) !== "author") return { ok: false, reason: "Only the author can make label copies." };
  // #45: a label copy is a marked copy, so it needs both switches on too.
  if (!(await siteIsOn(store))) return { ok: false, reason: LABEL_SITE_OFF };
  if (block!.sectionOn !== true) return { ok: false, reason: LABEL_SECTION_OFF };

  const typed = (payload as { label?: unknown } | undefined)?.label;
  if (typeof typed !== "string" || typed.trim() === "") return { ok: false, reason: "Type a label, for example Board pack." };
  const label = typed.trim().replace(/\s+/g, " ");
  if (label.length > MAX_LABEL_LENGTH) return { ok: false, reason: `Keep the label to ${MAX_LABEL_LENGTH} characters or fewer.` };

  const n = block!.currentVersion!;
  const text = await store.getSecret<string>(keys.text(localId, n));
  const slots = await store.get<Slot[]>(keys.slots(localId, n));
  const key64 = await store.getSecret<string>(keys.key(localId, n));
  if (text === undefined || !slots || !key64) return { ok: false, reason: "This section could not be loaded." };

  const labelId = candidateIdForLabel(label);
  let copy: string;
  try {
    const key = new Uint8Array(Buffer.from(key64, "base64"));
    copy = render(text, slots, codeword(key, labelId, blockVersionId(localId, n), slots));
  } catch (e) {
    console.error("label render failed", e);
    return { ok: false, reason: "This section could not be loaded." };
  }

  const entryKey = keys.label(localId, n, labelId);
  const existing = await store.get<LabelEntry>(entryKey);
  const issue = { time: new Date().toISOString(), byAccountId: ctx.accountId };
  const entry: LabelEntry = existing
    ? { ...existing, issues: [...existing.issues, issue] }
    : { labelId, label, version: n, issues: [issue] };
  await store.set<LabelEntry>(entryKey, entry);
  await markShared(store, localId);
  return { ok: true, label: entry.label, copy, notice: LABEL_NOTICE, version: n, reissued: existing !== undefined, timesIssued: entry.issues.length };
}

/** "14 Dec 2026, 09:30 UTC". Written on the server, so every author sees the same text. */
export function formatVersionDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const hh = String(d.getUTCHours()).padStart(2, "0");
  const mm = String(d.getUTCMinutes()).padStart(2, "0");
  return `${d.getUTCDate()} ${months[d.getUTCMonth()]} ${d.getUTCFullYear()}, ${hh}:${mm} UTC`;
}

/** #43: what a trace says once the author has used "Delete everything". */
export const NOTHING_TO_TRACE = "Everything in this section was deleted, so there is nothing to trace.";

/** Longest paste accepted for a trace: a leak may carry more around it than the block itself. */
export const MAX_PASTE_LENGTH = 50_000;

/** The strings the author sees for one trace. Only the decoder's own strings, as they are. */
export interface TraceView {
  version: number;
  /** When that version was saved, as formatVersionDate writes it; null for versions saved before dates were kept. */
  versionSaved: string | null;
  /** The decoder's verdict kind. Only "named" names someone. */
  kind: "named" | "original" | "shortlist" | "inconclusive";
  verdict: string;
  evidence: string;
  gap: string;
  moreText: string;
  disclaimer: string;
  /** "N viewers can't be judged from this paste.", or null. */
  unjudged: string | null;
  /** Said when every mark read matches the original but too few were read to call it the original; else null. */
  matchesOriginal: string | null;
  rows: { name: string; matched: string; odds: string }[];
}

export type TraceResponse =
  | { ok: false; reason: string }
  | { ok: true; traceId: string; result: TraceView | null; message: string | null };

/** A saved trace holds ids only (ADR 0002). Names are looked up again when it is shown. */
export interface SavedTrace {
  traceId: string;
  time: string;
  /** The candidate ids each version was traced against. The pasted text is a secret under keys.tracePasted. */
  candidates: { version: number; ids: string[] }[];
}

/**
 * named beats original beats shortlist beats inconclusive. "original" (the paste is the author's own
 * text) is a firm answer, so it beats a guess, but a version that names a copy still wins.
 */
const VERDICT_RANK: Record<TraceResult["verdict"], number> = { named: 3, original: 2, shortlist: 1, inconclusive: 0 };

/** True when a is a stronger verdict than b, by VERDICT_RANK, then more marks found. */
function stronger(a: TraceResult, b: TraceResult): boolean {
  if (VERDICT_RANK[a.verdict] !== VERDICT_RANK[b.verdict]) return VERDICT_RANK[a.verdict] > VERDICT_RANK[b.verdict];
  return a.slots.found > b.slots.found;
}


/**
 * "Trace": author only. For each version of the block, runs trace against every logged viewer of
 * that version and every issued label, never a subset, and returns the strongest verdict. Saves
 * the trace with ids only. The response never holds the original, the key or the slots.
 */
export async function traceBlock(
  store: Store,
  ctx: CallerContext,
  localId: string | undefined,
  payload: unknown,
): Promise<TraceResponse> {
  const run = await runTrace(store, ctx, localId, (payload as { text?: unknown } | undefined)?.text);
  if (!run.ok) return run;
  if (!run.best) return { ok: true, traceId: run.traceId, result: null, message: run.message };
  return { ok: true, traceId: run.traceId, message: null, result: await toTraceView(store, run.localId, run.best) };
}

/** What the trace screen (#46) gets: the decoder's own result, the copies compared and the paste's length. */
export type TraceScreenResponse =
  | { error: string }
  | {
      result: TraceResult;
      /** The name of every copy the result was compared against: a label as typed, or an account ID. Never a looked-up name. */
      copies: string[];
      /** Characters in the paste after the decoder's normalise step. */
      pastedCharacters: number;
    };

/**
 * The trace screen's one call (#46): the same checks, trace and saved trace as traceBlock, but the
 * decoder's TraceResult as it is. The payload is { pasted }.
 */
export async function traceForScreen(
  store: Store,
  ctx: CallerContext,
  localId: string | undefined,
  payload: unknown,
): Promise<TraceScreenResponse> {
  const pasted = (payload as { pasted?: unknown } | undefined)?.pasted;
  const run = await runTrace(store, ctx, localId, pasted);
  if (!run.ok) return { error: run.reason };
  if (!run.best) return { error: run.message };
  return { result: run.best.result, copies: run.best.copies, pastedCharacters: normalize(pasted as string).length };
}

/** Who may trace, the paste check, the trace itself and the saved trace: shared by traceBlock and traceForScreen. */
async function runTrace(
  store: Store,
  ctx: CallerContext,
  localId: string | undefined,
  pasted: unknown,
): Promise<
  | { ok: false; reason: string }
  | { ok: true; localId: string; traceId: string; best: TracedVersion; message: null }
  | { ok: true; localId: string; traceId: string; best: null; message: string }
> {
  if (!ctx.accountId) return { ok: false, reason: "Sign in to trace." };
  if (!localId) return { ok: false, reason: "This section has no id yet. Reload the page." };
  const block = await store.get<BlockRecord>(keys.record(localId));
  if (block?.authorLeft) return { ok: false, reason: AUTHOR_LEFT };
  if (block?.deletedAt && block.currentVersion === undefined && ctx.accountId === block.authorAccountId) {
    return { ok: false, reason: NOTHING_TO_TRACE };
  }
  if (decideRole(block, ctx) !== "author") return { ok: false, reason: "Only the author can trace this section." };

  if (typeof pasted !== "string" || pasted.trim() === "") return { ok: false, reason: "Paste the leaked text to trace." };
  if (pasted.length > MAX_PASTE_LENGTH) {
    return { ok: false, reason: `Keep the pasted text to ${MAX_PASTE_LENGTH.toLocaleString("en-US")} characters or fewer.` };
  }

  const { best, candidatesUsed } = await traceVersions(store, localId, block!.currentVersion!, pasted);

  const traceId = randomUUID();
  const time = new Date().toISOString();
  // Record first, pasted text second. Secrets cannot be listed, so a pasted text with no record
  // pointing at it could never be found again by Delete everything or the 90-day clean-up.
  await store.set<SavedTrace>(keys.trace(localId, time, traceId), { traceId, time, candidates: candidatesUsed });
  await store.setSecret(keys.tracePasted(localId, traceId), pasted);

  if (!best) {
    const message =
      candidatesUsed.length === 0
        ? "No copies of this section have been shown to anyone yet, so there is nobody to trace against."
        : "This text could not be traced.";
    return { ok: true, localId, traceId, best: null, message };
  }
  return { ok: true, localId, traceId, best, message: null };
}

/** The strongest version's result, and the names of the copies of that version it was compared against. */
export interface TracedVersion {
  version: number;
  result: TraceResult;
  copies: string[];
}

export async function traceVersions(
  store: Store,
  localId: string,
  currentVersion: number,
  pasted: string,
  only?: SavedTrace["candidates"],
): Promise<{ best: TracedVersion | null; candidatesUsed: SavedTrace["candidates"] }> {
  const viewers = only ? [] : await listViewers(store, localId);
  const block = await store.get<BlockRecord>(keys.record(localId));
  const expectedAudience = block?.expectedAudience ?? DEFAULT_EXPECTED_AUDIENCE;
  const candidatesUsed: SavedTrace["candidates"] = [];
  let best: TracedVersion | null = null;

  for (let n = 1; n <= currentVersion; n++) {
    const saved = only?.find((entry) => entry.version === n);
    if (only && !saved) continue;
    // Id -> the name the author sees. Viewers: the account id for now (no Confluence read scope yet;
    // later the display name, looked up then and never stored). Labels: the label as typed.
    const names = new Map<string, string>();
    const labels = await listLabels(store, localId, n);
    if (saved) {
      const byId = new Map<string, string>(labels.map((l) => [l.labelId, l.label]));
      for (const id of saved.ids) names.set(id, id.startsWith("acct:") ? id.slice(5) : byId.get(id) ?? id);
    } else {
      for (const v of viewers) if (v.version === n) names.set(`acct:${v.accountId}`, v.accountId);
      for (const l of labels) names.set(l.labelId, l.label);
    }
    const ids = new Set(names.keys());
    if (ids.size === 0) continue; // No copy of this version was ever issued.

    const text = await store.getSecret<string>(keys.text(localId, n));
    const slots = await store.get<Slot[]>(keys.slots(localId, n));
    const key64 = await store.getSecret<string>(keys.key(localId, n));
    if (text === undefined || !slots || !key64) {
      if (only) continue;
      console.error(`trace: version ${n} of ${localId} is missing a stored piece`);
      continue;
    }
    const candidates = [...names].map(([id, name]) => ({ id, name }) as Candidate);
    // The same count as the meter, so trace's "more sentences" figure matches the meter's (#37).
    const candidateCount = meterCandidateCount(ids.size, expectedAudience);
    candidatesUsed.push({ version: n, ids: [...ids] });
    try {
      const key = new Uint8Array(Buffer.from(key64, "base64"));
      const result = trace(text, slots, pasted, key, blockVersionId(localId, n), candidates, { candidateCount });
      // Versions go oldest to newest, and a later version wins a tie. So when no version does better
      // than another (a paste that matches nothing), the result and copies are the newest version's.
      if (!best || !stronger(best.result, result)) best = { version: n, result, copies: [...names.values()] };
    } catch (e) {
      // A re-run skips a failing version quietly, as the first run did, so a saved trace stays readable.
      if (only) continue;
      console.error(`trace failed for version ${n}`, e);
    }
  }

  return { best, candidatesUsed };
}

export async function toTraceView(
  store: Store,
  localId: string,
  best: { version: number; result: TraceResult },
): Promise<TraceView> {
  const r = best.result;
  const meta = await store.get<VersionMeta>(keys.versionMeta(localId, best.version));
  return {
    version: best.version,
    versionSaved: meta ? formatVersionDate(meta.createdAt) : null,
    kind: r.verdict,
    verdict: r.text.verdict,
    evidence: r.text.evidence,
    gap: r.text.gap,
    moreText: r.text.moreText,
    disclaimer: r.text.disclaimer,
    unjudged: r.text.unjudged,
    matchesOriginal: r.text.matchesOriginal,
    rows: r.candidates.map((c) => ({ name: c.name, matched: c.text.matched, odds: c.text.odds })),
  };
}
