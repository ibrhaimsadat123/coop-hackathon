import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getView, keys, protect, traceBlock, type SavedTrace, type Store } from "./blocks";
import { purgeExpired, RETENTION_NOTICE } from "./retention";

const now = new Date("2026-12-15T12:00:00Z");
const daysAgo = (days: number) => new Date(now.getTime() - days * 86400000).toISOString();

class MemoryStore implements Store {
  plain = new Map<string, unknown>();
  secret = new Map<string, unknown>();
  async get<T>(key: string) {
    return this.plain.get(key) as T | undefined;
  }
  async set<T>(key: string, value: T) {
    this.plain.set(key, value);
  }
  async getSecret<T>(key: string) {
    return this.secret.get(key) as T | undefined;
  }
  async setSecret<T>(key: string, value: T) {
    this.secret.set(key, value);
  }
  async delete(key: string) {
    this.plain.delete(key);
  }
  async deleteSecret(key: string) {
    this.secret.delete(key);
  }
  async listByPrefix<T>(prefix: string) {
    return [...this.plain.entries()]
      .filter(([key]) => key.startsWith(prefix))
      .map(([key, value]) => ({ key, value: value as T }));
  }
}

let store: MemoryStore;
beforeEach(() => {
  store = new MemoryStore();
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function save(localId: string, time: string, traceId: string) {
  const record = keys.trace(localId, time, traceId);
  const secret = keys.tracePasted(localId, traceId);
  store.plain.set(record, { time, traceId, candidates: [] });
  store.secret.set(secret, "pasted");
  return { record, secret };
}

function expectStored(trace: ReturnType<typeof save>, present: boolean) {
  expect(store.plain.has(trace.record)).toBe(present);
  expect(store.secret.has(trace.secret)).toBe(present);
}

describe("purgeExpired", () => {
  it("expires only viewers older than 90 days, including legacy records", async () => {
    const localId = "a:viewers:nested";
    for (const days of [91, 90, 89]) {
      const accountId = `acct:${days}`;
      await store.set(keys.viewer(localId, 1, accountId), { accountId, version: 1, time: daysAgo(days) });
    }
    const legacy = keys.viewer(localId, 1, "legacy");
    await store.set(legacy, { accountId: "legacy", version: 1, firstSeen: daysAgo(91) });
    const trace = save(localId, daysAgo(1), "recent");
    const other = { accountId: "acct:91", version: 1, time: daysAgo(91) };
    const untouched = [keys.label(localId, 1, "a"), keys.versionMeta(localId, 1), keys.viewer(localId, 2, "acct:91")];
    for (const key of untouched) await store.set(key, other);

    expect(await purgeExpired(store, now)).toEqual({ tracesDeleted: 0, viewersDeleted: 2 });
    expect(store.plain.has(legacy)).toBe(false);
    expect(store.plain.has(keys.viewer(localId, 1, "acct:91"))).toBe(false);
    for (const days of [90, 89]) expect(store.plain.has(keys.viewer(localId, 1, `acct:${days}`))).toBe(true);
    for (const key of untouched) expect(await store.get(key)).toEqual(other);
    expectStored(trace, true);
  });

  it("keeps invalid viewer times and continues after a failed viewer deletion", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    for (const accountId of ["invalid", "failed", "expired"]) {
      const time = accountId === "invalid" ? "invalid" : daysAgo(91);
      await store.set(keys.viewer("a", 1, accountId), { accountId, version: 1, time });
    }
    vi.spyOn(store, "delete").mockRejectedValueOnce(new Error("failed"));
    expect(await purgeExpired(store, now)).toEqual({ tracesDeleted: 0, viewersDeleted: 1 });
    expect(error).toHaveBeenCalledTimes(2);
    expect([...store.plain.keys()]).toEqual([keys.viewer("a", 1, "invalid"), keys.viewer("a", 1, "failed")]);
  });

  it("keeps a viewer as a trace candidate through their recent view", async () => {
    const author = { accountId: "author", pageId: "page" };
    const viewer = { accountId: "acct:viewer", pageId: "page" };
    const text = readFileSync(new URL("./__fixtures__/demo-memo.txt", import.meta.url), "utf8");
    vi.useFakeTimers();
    store.plain.set("settings:site", { on: true, changedAt: "2026-12-17T00:00:00.000Z" }); // #45
    vi.setSystemTime(new Date(daysAgo(100)));
    await protect(store, author, "a", { sectionOn: true, text });
    const view = await getView(store, viewer, "a");
    if (view.state !== "viewer") throw new Error("Expected a viewer copy");
    vi.setSystemTime(new Date(daysAgo(1)));
    await getView(store, viewer, "a");
    vi.setSystemTime(now);
    expect(await purgeExpired(store, now)).toEqual({ tracesDeleted: 0, viewersDeleted: 0 });
    expect(await store.get(keys.viewer("a", 1, viewer.accountId))).toMatchObject({ time: daysAgo(1) });
    expect(await traceBlock(store, author, "a", { text: view.copy })).toMatchObject({
      ok: true, result: { kind: "named", verdict: expect.stringContaining(viewer.accountId) },
    });
  });

  it("removes both parts after 91 days and keeps both after 89 days", async () => {
    const old = save("a", daysAgo(91), "old");
    const recent = save("a", daysAgo(89), "recent");
    expect(await purgeExpired(store, now)).toEqual({ tracesDeleted: 1, viewersDeleted: 0 });
    expectStored(old, false);
    expectStored(recent, true);
  });

  it("keeps a trace exactly 90 days old", async () => {
    const trace = save("a", daysAgo(90), "boundary");
    expect(await purgeExpired(store, now)).toEqual({ tracesDeleted: 0, viewersDeleted: 0 });
    expectStored(trace, true);
  });

  it("purges across blocks without changing block, label, viewer or version data", async () => {
    const localId = "a:traces:nested";
    const author = { accountId: "author", pageId: "page" };
    const viewer = { accountId: "viewer", pageId: "page" };
    const text = readFileSync(new URL("./__fixtures__/demo-memo.txt", import.meta.url), "utf8");
    vi.useFakeTimers();
    store.plain.set("settings:site", { on: true, changedAt: "2026-12-17T00:00:00.000Z" }); // #45
    vi.setSystemTime(new Date(daysAgo(91)));
    await protect(store, author, localId, { sectionOn: true, text });
    const view = await getView(store, viewer, localId);
    if (view.state !== "viewer") throw new Error("Expected a viewer copy");
    await traceBlock(store, author, localId, { text: view.copy });
    const [entry] = await store.listByPrefix<SavedTrace>(keys.tracesPrefix(localId));
    const real = { record: entry.key, secret: keys.tracePasted(localId, entry.value.traceId) };
    expectStored(real, true);
    const other = save("b", daysAgo(92), entry.value.traceId);
    vi.setSystemTime(now);
    await getView(store, viewer, localId);
    const label = keys.label(localId, 1, "label");
    await store.set(label, { issues: [] });

    expect(await purgeExpired(store, now)).toEqual({ tracesDeleted: 2, viewersDeleted: 0 });
    expectStored(real, false);
    expectStored(other, false);
    for (const key of [label, keys.record(localId), keys.viewer(localId, 1, viewer.accountId),
      keys.slots(localId, 1), keys.versionMeta(localId, 1)]) {
      expect(store.plain.has(key)).toBe(true);
    }
    expect(store.secret.get(keys.text(localId, 1))).toBe(text);
    expect(store.secret.has(keys.key(localId, 1))).toBe(true);
  });

  it("deletes the pasted secret before the record", async () => {
    const trace = save("a", daysAgo(91), "old");
    const secret = vi.spyOn(store, "deleteSecret");
    const record = vi.spyOn(store, "delete");
    await purgeExpired(store, now);
    expect(secret).toHaveBeenCalledWith(trace.secret);
    expect(record).toHaveBeenCalledWith(trace.record);
    expect(secret.mock.invocationCallOrder[0]).toBeLessThan(record.mock.invocationCallOrder[0]);
  });

  it("continues after a failed deletion and retries on the next run", async () => {
    const first = save("a", daysAgo(91), "first");
    const second = save("a", daysAgo(91), "second");
    vi.spyOn(store, "deleteSecret").mockRejectedValueOnce(new Error("failed"));
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await purgeExpired(store, now)).toEqual({ tracesDeleted: 1, viewersDeleted: 0 });
    expect(error).toHaveBeenCalledTimes(1);
    expectStored(first, true);
    expectStored(second, false);
    expect(await purgeExpired(store, now)).toEqual({ tracesDeleted: 1, viewersDeleted: 0 });
    expectStored(first, false);
  });

  it("keeps an unparseable timestamp and reports it once", async () => {
    const trace = save("a", "invalid", "old");
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await purgeExpired(store, now)).toEqual({ tracesDeleted: 0, viewersDeleted: 0 });
    expectStored(trace, true);
    expect(error).toHaveBeenCalledTimes(1);
  });

  it("ignores records whose key and stored trace disagree", async () => {
    const trace = save("a", daysAgo(91), "old");
    store.plain.set(trace.record, { traceId: "old", time: daysAgo(92) });
    expect(await purgeExpired(store, now)).toEqual({ tracesDeleted: 0, viewersDeleted: 0 });
    expectStored(trace, true);
  });
});

it("uses the agreed retention notice", () => {
  expect(RETENTION_NOTICE).toBe("Viewing records and saved traces are deleted after 90 days.");
});
