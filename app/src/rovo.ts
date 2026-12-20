import {
  blockVersionId, formatVersionDate, keys, viewerTime, listLabels, listViewers as readViewers,
  toTraceView, traceVersions, type SavedTrace, type Store, type VersionMeta,
} from "./blocks";
import { AUTHOR_LEFT, type BlockRecord } from "./logic";
import { RETENTION_DAYS } from "./retention";

type Caller = string | undefined;
const failure = (error: string) => ({ ok: false as const, error });
const denied = failure("Only the author of this section can see this.");
const missing = failure("This section could not be found.");
const authorLeft = failure(AUTHOR_LEFT);
const expired = failure(`This trace no longer exists. Saved traces are deleted after ${RETENTION_DAYS} days.`);

async function signedIn<T>(caller: Caller, read: (accountId: string) => Promise<T>) {
  if (!caller) return failure("Sign in to Confluence to use the Leak investigator.");
  try {
    return await read(caller);
  } catch {
    console.error("Leak investigator failed to read a section.");
    return failure("Something went wrong reading this section. Try again, or use the Trace tab.");
  }
}

export function listMyBlocks(store: Store, caller: Caller) {
  return signedIn(caller, async (accountId) => {
    const blocks = [];
    for (const { key, value } of await store.listByPrefix<BlockRecord>("block:")) {
      if (value?.authorAccountId !== accountId || typeof value.pageId !== "string") continue;
      const localId = key.slice("block:".length);
      const versions = [];
      for (let version = 1; version <= (value.currentVersion ?? 0); version++) {
        const meta = await store.get<VersionMeta>(keys.versionMeta(localId, version));
        versions.push({ blockVersionId: blockVersionId(localId, version), version, saved: meta ? formatVersionDate(meta.createdAt) : null });
      }
      blocks.push({ localId, pageId: value.pageId, versions });
    }
    return { ok: true as const, blocks };
  });
}

async function withVersion<T>(
  store: Store, caller: Caller, id: string,
  read: (localId: string, version: number, currentVersion: number) => Promise<T>,
) {
  return signedIn(caller, async (accountId) => {
    const match = /^(.+):v(\d+)$/.exec(id);
    if (!match) return failure("Provide a section version ID from list-my-blocks.");
    const localId = match[1];
    const block = await store.get<BlockRecord>(keys.record(localId));
    if (block?.authorLeft) return authorLeft;
    if (!block?.authorAccountId) return missing;
    if (block.authorAccountId !== accountId) return denied;
    const version = Number(match[2]);
    if (!block.currentVersion || version < 1 || version > block.currentVersion) {
      return failure("This section version could not be found.");
    }
    return read(localId, version, block.currentVersion);
  });
}

// Rebuild the exact key as in retention.ts. Both local IDs and timestamps can contain colons.
async function savedTraces(store: Store, section?: string) {
  const prefix = section ? keys.tracesPrefix(section) : "block:";
  const traces = [];
  for (const { key, value } of await store.listByPrefix<SavedTrace>(prefix)) {
    if (typeof value?.traceId !== "string" || typeof value.time !== "string") continue;
    const { traceId, time } = value;
    if (!traceId || traceId.includes(":") || !Number.isFinite(Date.parse(time)) || !Array.isArray(value.candidates) ||
      !value.candidates.every((c) => typeof c?.version === "number" && Array.isArray(c.ids) && c.ids.every((id) => typeof id === "string"))) continue;
    const localId = key.slice("block:".length, -`:traces:${time}:${traceId}`.length);
    if (!localId || (section && section !== localId) || key !== keys.trace(localId, time, traceId)) continue;
    traces.push({ localId, saved: value });
  }
  return traces;
}

async function replay(store: Store, localId: string, currentVersion: number, saved: SavedTrace) {
  const pasted = await store.getSecret<string>(keys.tracePasted(localId, saved.traceId));
  if (pasted === undefined) return undefined;
  const { best } = await traceVersions(store, localId, currentVersion, pasted, saved.candidates);
  return best;
}

export function getTrace(store: Store, caller: Caller, traceId: string) {
  return signedIn(caller, async (accountId) => {
    const found = (await savedTraces(store)).find(({ saved }) => saved.traceId === traceId);
    if (!found) return expired;
    const { localId, saved } = found;
    const block = await store.get<BlockRecord>(keys.record(localId));
    if (!block) return missing;
    if (block.authorLeft) return authorLeft;
    if (block.authorAccountId !== accountId) return denied;
    const best = await replay(store, localId, block.currentVersion ?? 0, saved);
    if (best === undefined) return expired;
    const info = { ok: true as const, traceId, time: formatVersionDate(saved.time) };
    if (!best) return { ...info, result: null, message: "This text could not be traced." };
    return { ...info, result: await toTraceView(store, localId, best) };
  });
}

export function listRecentTraces(store: Store, caller: Caller, id: string) {
  return withVersion(store, caller, id, async (localId, version, currentVersion) => {
    const recent = (await savedTraces(store, localId))
      .filter(({ saved }) => saved.candidates.some((entry) => entry.version === version))
      .sort((a, b) => Date.parse(b.saved.time) - Date.parse(a.saved.time));
    const traces = [];
    for (const { saved } of recent) {
      const best = await replay(store, localId, currentVersion, saved);
      if (best === undefined) continue;
      traces.push({
        traceId: saved.traceId, time: formatVersionDate(saved.time),
        kind: best?.result.verdict ?? null, verdict: best?.result.text.verdict ?? null,
      });
      if (traces.length === 10) break;
    }
    return { ok: true as const, traces };
  });
}

export function listViewers(store: Store, caller: Caller, id: string) {
  return withVersion(store, caller, id, async (localId, version) => {
    const viewers = (await readViewers(store, localId))
      .filter((viewer) => viewer.version === version)
      .map((viewer) => ({ accountId: viewer.accountId, lastSeen: formatVersionDate(viewerTime(viewer)) }));
    const labels = (await listLabels(store, localId, version))
      .map(({ label, issues }) => ({ label, timesIssued: issues.length }));
    return { ok: true as const, version, viewers, labels };
  });
}
