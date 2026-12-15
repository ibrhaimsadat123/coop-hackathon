import { keys, type Store, type ViewerEntry, type LabelEntry, type SavedTrace } from "./blocks";
import type { BlockRecord } from "./logic";

type Entry = { key: string; value: unknown };
type Account = { accountId: string; updatedAt: string };
const prefix = "block:";

function isBlock(key: string, value: unknown): value is BlockRecord {
  const b = value as Partial<BlockRecord> | null;
  return /^block:.+$/.test(key) && typeof b?.authorAccountId === "string" &&
    typeof b.createdAt === "string" && (b.currentVersion === undefined || Number.isSafeInteger(b.currentVersion));
}

function isViewer(key: string, value: unknown): value is ViewerEntry {
  const v = value as Partial<ViewerEntry> | null;
  if (!v?.accountId || typeof v.accountId !== "string" || typeof v.firstSeen !== "string" ||
      typeof v.version !== "number") return false;
  const suffix = `:viewers:${v.version}:${v.accountId}`;
  return key.startsWith(prefix) && key.endsWith(suffix) && key.length > prefix.length + suffix.length;
}

function isLabel(key: string, value: unknown): value is Pick<LabelEntry, "issues"> {
  const label = value as Partial<LabelEntry> | null;
  return /^block:.+:labels:\d+:[^:]+$/.test(key) && Array.isArray(label?.issues) &&
    label.issues.every(i => typeof i?.byAccountId === "string" && typeof i.time === "string");
}

function isTrace(key: string, value: unknown): value is SavedTrace {
  const t = value as Partial<SavedTrace> | null;
  if (typeof t?.traceId !== "string" || !t.traceId || t.traceId.includes(":") ||
      typeof t.time !== "string" || !t.time || !Array.isArray(t.candidates)) return false;
  const localId = key.slice(prefix.length, -`:traces:${t.time}:${t.traceId}`.length);
  return !!localId && key === keys.trace(localId, t.time, t.traceId) &&
    t.candidates.every(c => typeof c?.version === "number" && Array.isArray(c.ids) &&
      c.ids.every((id: unknown) => typeof id === "string"));
}

export function collectAccounts(entries: Entry[]): Account[] {
  const latest = new Map<string, number>();
  function add(id: string, time: string) {
    if (!id) return;
    const ms = Date.parse(time);
    const previous = latest.get(id) ?? -Infinity;
    latest.set(id, ms > previous ? ms : previous);
  }

  for (const { key, value } of entries) {
    if (isBlock(key, value)) add(value.authorAccountId, value.createdAt);
    else if (isViewer(key, value)) add(value.accountId, value.firstSeen);
    else if (isLabel(key, value)) {
      for (const issue of value.issues) add(issue.byAccountId, issue.time);
    } else if (isTrace(key, value)) {
      for (const { ids } of value.candidates) {
        for (const id of ids) if (id.startsWith("acct:")) add(id.slice(5), value.time);
      }
    }
  }
  return Array.from(latest, ([accountId, ms]) => ({
    accountId, updatedAt: new Date(Number.isFinite(ms) ? ms : 0).toISOString(),
  }));
}

async function eraseBlock(store: Store, localId: string, versions: number, entries: Entry[]) {
  for (let n = 1; n <= versions; n++) {
    await store.deleteSecret(keys.text(localId, n));
    await store.deleteSecret(keys.key(localId, n));
    await store.delete(keys.slots(localId, n));
    await store.delete(keys.versionMeta(localId, n));
  }
  for (const { key, value } of entries) {
    if (key.startsWith(keys.viewersPrefix(localId)) || key.startsWith(`${keys.record(localId)}:labels:`)) {
      await store.delete(key);
    } else if (key.startsWith(keys.tracesPrefix(localId)) && isTrace(key, value) &&
               key === keys.trace(localId, value.time, value.traceId)) {
      await store.deleteSecret(keys.tracePasted(localId, value.traceId));
      await store.delete(key);
    }
  }
  await store.delete(keys.record(localId));
}

export async function eraseAccount(store: Store, accountId: string): Promise<void> {
  const entries = await store.listByPrefix<unknown>(prefix);
  const owned = new Map<string, number>();
  for (const { key, value } of entries) {
    if (isBlock(key, value) && value.authorAccountId === accountId) {
      owned.set(key.slice(prefix.length), value.currentVersion ?? 0);
    }
  }

  const target = `acct:${accountId}`;
  for (const { key, value } of entries) {
    if (isViewer(key, value) && value.accountId === accountId) {
      if (owned.has(key.slice(prefix.length, -`:viewers:${value.version}:${accountId}`.length))) continue;
      await store.delete(key);
    } else if (isTrace(key, value) && value.candidates.some(c => c.ids.includes(target))) {
      if (owned.has(key.slice(prefix.length, -`:traces:${value.time}:${value.traceId}`.length))) continue;
      const candidates = value.candidates
        .map(c => ({ ...c, ids: c.ids.filter(id => id !== target) }))
        .filter(c => c.ids.length);
      await store.set(key, { ...value, candidates });
    } else if (isLabel(key, value) && value.issues.some(i => i.byAccountId === accountId)) {
      if (owned.has(key.slice(prefix.length, key.lastIndexOf(":labels:")))) continue;
      const issues = value.issues.map(i => i.byAccountId === accountId ? { ...i, byAccountId: "" } : i);
      await store.set(key, { ...value, issues });
    }
  }
  for (const [localId, versions] of owned) {
    await eraseBlock(store, localId, versions, entries);
  }
}

export async function reportAndErase(
  store: Store,
  report: (accounts: Account[]) => Promise<{ accountId: string; status: "updated" | "closed" }[]>,
): Promise<{ reported: number; closed: number }> {
  const accounts = collectAccounts(await store.listByPrefix<unknown>(prefix));
  if (!accounts.length) return { reported: 0, closed: 0 };
  const updates = await report(accounts);
  let closed = 0;
  for (const update of updates) {
    if (update.status !== "closed") continue;
    closed++;
    try {
      await eraseAccount(store, update.accountId);
    } catch {
      console.error("Failed to erase a closed account.");
    }
  }
  return { reported: accounts.length, closed };
}
