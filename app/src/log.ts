// The author's Log tab (#43): every copy handed out, every viewer, every saved trace, and
// "Delete everything". Author only, decided here from Forge's context, never from the browser.
//
// Names: the Log shows viewers' account IDs, as the Label copies tab and trace do. No name is
// looked up or stored (see PR #87 and ADR 0002).

import { formatVersionDate, keys, listLabels, listViewers, viewerTime, type SavedTrace, type Store } from "./blocks";
import { AUTHOR_LEFT, decideRole, type BlockRecord, type CallerContext } from "./logic";
import { RETENTION_NOTICE } from "./retention";
import { sharedKey } from "./switches";

export type LogView =
  | { ok: false; reason: string }
  | {
      ok: true;
      /** "Viewing records and saved traces are deleted after 90 days." */
      retention: string;
      /** The version readers get now. */
      version: number;
      /** Label copies of every version, oldest first. Each hand-out is listed, re-issues included. */
      copies: { label: string; version: number; handedOut: string[] }[];
      /** Logged viewers of every version, newest view first. */
      viewers: { accountId: string; version: number; lastSeen: string }[];
      /** Saved traces, newest first. */
      traces: { time: string; copiesChecked: number; versions: number[] }[];
    };

export const DELETE_CONFIRM_NEEDED = "Confirm that you want to delete everything.";
export const DELETE_FAILED = "Some of it could not be deleted. Click Delete everything again to finish.";

async function authorBlock(
  store: Store,
  ctx: CallerContext,
  localId: string | undefined,
  notAuthor: string,
): Promise<{ ok: false; reason: string } | { ok: true; localId: string; block: BlockRecord }> {
  if (!ctx.accountId) return { ok: false, reason: "Sign in to see the log." };
  if (!localId) return { ok: false, reason: "This section has no id yet. Reload the page." };
  const block = await store.get<BlockRecord>(keys.record(localId));
  if (block?.authorLeft) return { ok: false, reason: AUTHOR_LEFT };
  if (decideRole(block, ctx) !== "author") return { ok: false, reason: notAuthor };
  return { ok: true, localId, block: block! };
}

/** Saved traces of one block, read back from their keys as retention.ts does. */
async function savedTraces(store: Store, localId: string): Promise<SavedTrace[]> {
  const out: SavedTrace[] = [];
  for (const { key, value } of await store.listByPrefix<SavedTrace>(keys.tracesPrefix(localId))) {
    if (typeof value?.traceId !== "string" || typeof value.time !== "string" || !Array.isArray(value.candidates)) continue;
    if (key !== keys.trace(localId, value.time, value.traceId)) continue;
    out.push(value);
  }
  return out;
}

/** The Log tab. Reads only; works whether the switches are on or off. */
export async function getLog(store: Store, ctx: CallerContext, localId: string | undefined): Promise<LogView> {
  const found = await authorBlock(store, ctx, localId, "Only the author can see the log.");
  if (!found.ok) return found;
  const { block } = found;
  const id = found.localId;
  const current = block.currentVersion!;

  const copies: { label: string; version: number; first: string; handedOut: string[] }[] = [];
  for (let n = 1; n <= current; n++) {
    for (const l of await listLabels(store, id, n)) {
      const times = l.issues.map((i) => i.time).sort();
      copies.push({ label: l.label, version: n, first: times[0] ?? "", handedOut: times.map(formatVersionDate) });
    }
  }
  copies.sort((a, b) => a.first.localeCompare(b.first));

  const viewers = (await listViewers(store, id))
    .sort((a, b) => viewerTime(b).localeCompare(viewerTime(a)))
    .map((v) => ({ accountId: v.accountId, version: v.version, lastSeen: formatVersionDate(viewerTime(v)) }));

  const traces = (await savedTraces(store, id))
    .sort((a, b) => b.time.localeCompare(a.time))
    .map((t) => ({
      time: formatVersionDate(t.time),
      copiesChecked: t.candidates.reduce((sum, c) => sum + (Array.isArray(c.ids) ? c.ids.length : 0), 0),
      versions: t.candidates.map((c) => c.version),
    }));

  return {
    ok: true,
    retention: RETENTION_NOTICE,
    version: current,
    copies: copies.map(({ label, version, handedOut }) => ({ label, version, handedOut })),
    viewers,
    traces,
  };
}

/**
 * "Delete everything" (#43, PLAN.md "Rules"): for every version, the key, the original text, the swap
 * spots and the save date; every label and its hand-outs; every viewing record; every saved trace and
 * its pasted text; the shared-section key; and any other key under `block:<id>:`. Keys go first, so
 * even a delete that stops halfway leaves no copy that can be rebuilt.
 *
 * The block record is kept without a version, holding only the page, the author and when it was
 * deleted. So the author can protect the section again, nobody else can take it over, and a trace
 * says there is nothing left to trace. The browser must send { confirm: true }.
 */
export async function deleteEverything(
  store: Store,
  ctx: CallerContext,
  localId: string | undefined,
  payload: unknown,
): Promise<{ ok: true } | { ok: false; reason: string }> {
  const found = await authorBlock(store, ctx, localId, "Only the author can delete this section.");
  if (!found.ok) return found;
  if ((payload as { confirm?: unknown } | undefined)?.confirm !== true) return { ok: false, reason: DELETE_CONFIRM_NEEDED };
  const { block } = found;
  const id = found.localId;
  // One past the current version too: a Protect that stopped before writing the record leaves that
  // version's pieces behind, and the record does not point at them.
  const versions = (block.currentVersion ?? 0) + 1;

  try {
    for (let n = 1; n <= versions; n++) await store.deleteSecret(keys.key(id, n));
    for (let n = 1; n <= versions; n++) {
      await store.deleteSecret(keys.text(id, n));
      await store.delete(keys.slots(id, n));
      await store.delete(keys.versionMeta(id, n));
      for (const { key } of await store.listByPrefix(keys.labelsPrefix(id, n))) await store.delete(key);
    }
    for (const { key } of await store.listByPrefix(keys.viewersPrefix(id))) await store.delete(key);
    // Every saved trace, including any whose value does not read back cleanly. The trace id is the
    // last part of the key.
    for (const { key } of await store.listByPrefix(keys.tracesPrefix(id))) {
      await store.deleteSecret(keys.tracePasted(id, key.slice(key.lastIndexOf(":") + 1)));
      await store.delete(key);
    }
    await store.delete(sharedKey(id));
    // Last, every other key under this section, so nothing a later change adds is left behind.
    // The record itself, `block:<id>`, has no ":" after the id, so it is not in this list.
    for (const { key } of await store.listByPrefix(`${keys.record(id)}:`)) await store.delete(key);
  } catch (e) {
    // The record still points at the versions, so clicking again picks up where this stopped.
    console.error("delete everything stopped partway", e);
    return { ok: false, reason: DELETE_FAILED };
  }

  // Last, so a retry after a failure still knows how many versions there were.
  await store.set<BlockRecord>(keys.record(id), {
    pageId: block.pageId,
    authorAccountId: block.authorAccountId,
    createdAt: block.createdAt,
    deletedAt: new Date().toISOString(),
  });
  return { ok: true };
}
