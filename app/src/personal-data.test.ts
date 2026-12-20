import { readFileSync } from "node:fs";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { getOverview, getView, keys, issueLabel, protect, traceBlock, type SavedTrace, type Store } from "./blocks";
import { AUTHOR_LEFT } from "./logic";
import { collectAccounts, eraseAccount, reportAndErase } from "./personal-data";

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

const time = daysAgo(1);
function viewer(id: string, version = 1) {
  store.plain.set(keys.viewer("a:x", version, id), { accountId: id, version, time });
}

it("reports all sources once per account, using the latest valid instant or epoch", async () => {
  store.plain.set(keys.record("a:x"), { authorAccountId: "author", pageId: "p", createdAt: daysAgo(4) });
  viewer("v:1");
  store.plain.set(keys.label("a:x", 1, "l"), { issues: [
    { byAccountId: "issuer", time: "invalid" }, { byAccountId: "author", time },
    { byAccountId: "author", time: "invalid" }, { byAccountId: "", time },
  ] });
  store.plain.set(keys.trace("a:x", daysAgo(2), "t"), {
    time: daysAgo(2), traceId: "t", candidates: [{ version: 1, ids: ["acct:trace", "acct:v:1", "label:l"] }],
  });
  const report = vi.fn(async () => [
    { accountId: "v:1", status: "closed" as const }, { accountId: "author", status: "updated" as const },
  ]);
  expect(await reportAndErase(store, report)).toEqual({ reported: 4, closed: 1 });
  expect(report).toHaveBeenCalledExactlyOnceWith([
    { accountId: "author", updatedAt: time }, { accountId: "v:1", updatedAt: time },
    { accountId: "issuer", updatedAt: new Date(0).toISOString() },
    { accountId: "trace", updatedAt: daysAgo(2) },
  ]);
  expect(store.plain.has(keys.record("a:x"))).toBe(true);
  expect(store.plain.has(keys.viewer("a:x", 1, "v:1"))).toBe(false);
});

it("ignores mismatched keys and malformed values", () => {
  expect(collectAccounts([
    { key: keys.viewer("a", 1, "x"), value: { accountId: "y", version: 1, time } },
    { key: keys.slots("a", 1), value: { issues: [{ byAccountId: "x", time }] } },
    { key: keys.trace("a", time, "t"), value: { traceId: "t", time, candidates: [null] } },
    { key: keys.record("a"), value: null },
  ])).toEqual([]);
});

it("removes viewer references and blanks issue attribution while preserving other data", async () => {
  viewer("x", 1);
  viewer("x", 2);
  viewer("xy");
  const trace = keys.trace("a:x", time, "t");
  const pasted = keys.tracePasted("a:x", "t");
  const label = keys.label("a:x", 1, "x");
  store.secret.set(pasted, "copy");
  store.plain.set(trace, { time, traceId: "t", candidates: [
    { version: 1, ids: ["acct:x", "label:x", "acct:xy"] },
    { version: 2, ids: ["acct:x"] },
    { version: 3, ids: ["acct:z"] },
  ] });
  store.plain.set(label, { issues: [{ time, byAccountId: "x" }, { time, byAccountId: "xy" }] });
  await eraseAccount(store, "x");
  expect([...store.plain.keys()]).toEqual([keys.viewer("a:x", 1, "xy"), trace, label]);
  expect(store.plain.get(trace)).toEqual({ time, traceId: "t", candidates: [
    { version: 1, ids: ["label:x", "acct:xy"] }, { version: 3, ids: ["acct:z"] },
  ] });
  expect(store.secret.get(pasted)).toBe("copy");
  expect(store.plain.get(label)).toEqual({ issues: [{ time, byAccountId: "" }, { time, byAccountId: "xy" }] });
});

it("reports and erases legacy firstSeen viewers", async () => {
  const key = keys.viewer("a", 1, "legacy");
  store.plain.set(key, { accountId: "legacy", version: 1, firstSeen: time });
  expect(collectAccounts(await store.listByPrefix("block:"))).toEqual([{ accountId: "legacy", updatedAt: time }]);
  await eraseAccount(store, "legacy");
  expect(store.plain.has(key)).toBe(false);
});

it("preserves every version and secret when the author closes", async () => {
  const text = readFileSync(new URL("./__fixtures__/demo-memo.txt", import.meta.url), "utf8");
  store.plain.set("settings:site", { on: true, changedAt: "2026-12-17T00:00:00.000Z" }); // #45
  async function seed(id: string) {
    const author = { accountId: id, pageId: "page" };
    await protect(store, author, id, { sectionOn: true, text });
    const view = await getView(store, { accountId: "reader", pageId: "page" }, id);
    if (view.state !== "viewer") throw new Error("Expected viewer");
    expect((await issueLabel(store, author, id, { label: "Board" })).ok).toBe(true);
    await traceBlock(store, author, id, { text: view.copy });
    await protect(store, author, id, { sectionOn: true, text });
    expect(store.secret.has(keys.key(id, 2))).toBe(true);
  }
  await seed("ab");
  await seed("a:x");
  await seed("a");
  const ownView = keys.viewer("a", 1, "a");
  store.plain.set(ownView, { accountId: "a", version: 1, time });
  const [trace] = await store.listByPrefix<SavedTrace>(keys.tracesPrefix("a"));
  const plain = structuredClone(store.plain);
  const secret = structuredClone(store.secret);
  trace.value.candidates.push({ version: 2, ids: ["acct:a"] });
  plain.delete(ownView);
  Object.assign(plain.get(keys.record("a"))!, { authorAccountId: "", authorLeft: true });
  const [label] = await store.listByPrefix("block:a:labels:");
  const expected = plain.get(label.key) as { issues: { byAccountId: string }[] };
  expected.issues[0].byAccountId = "";

  await reportAndErase(store, async () => [{ accountId: "a", status: "closed" }]);
  expect(store.plain).toEqual(plain);
  expect(store.secret).toEqual(secret);
  await reportAndErase(store, async accounts => {
    expect(accounts.map(a => a.accountId).sort()).toEqual(["a:x", "ab", "reader"]);
    return [];
  });
  expect(store.plain).toEqual(plain);
  expect(store.secret).toEqual(secret);
});

it("still serves copies but refuses author actions after closure", async () => {
  const text = readFileSync(new URL("./__fixtures__/demo-memo.txt", import.meta.url), "utf8");
  const author = { accountId: "author", pageId: "page" };
  store.plain.set("settings:site", { on: true, changedAt: "2026-12-17T00:00:00.000Z" }); // #45
  const reader = { accountId: "reader", pageId: "page" };
  await protect(store, author, "a", { sectionOn: true, text });
  await eraseAccount(store, author.accountId);
  expect(await getView(store, reader, "a")).toMatchObject({ state: "viewer", copy: expect.any(String) });
  const denied = { ok: false, reason: AUTHOR_LEFT };
  for (const ctx of [author, reader]) {
    expect(await getOverview(store, ctx, "a")).toEqual(denied);
    expect(await issueLabel(store, ctx, "a", { label: "Board" })).toEqual(denied);
    expect(await traceBlock(store, ctx, "a", { text })).toEqual(denied);
  }
  expect(await protect(store, reader, "a", { text })).toEqual(denied);
});

it("keeps the author reportable until viewer deletion succeeds", async () => {
  const key = keys.record("a:x");
  store.plain.set(key, { authorAccountId: "a", createdAt: time });
  viewer("a");
  vi.spyOn(store, "delete").mockRejectedValueOnce(new Error("retry"));
  await expect(eraseAccount(store, "a")).rejects.toThrow("retry");
  expect(store.plain.get(key)).toMatchObject({ authorAccountId: "a" });
  await eraseAccount(store, "a");
  expect(store.plain.get(key)).toMatchObject({ authorAccountId: "", authorLeft: true });
  expect(collectAccounts(await store.listByPrefix("block:"))).toEqual([]);
});

it("continues after an erase failure without logging ids", async () => {
  viewer("private-id");
  viewer("second");
  vi.spyOn(store, "delete").mockRejectedValueOnce(new Error("private-id"));
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const result = await reportAndErase(store, async accounts => accounts.map(a => ({ ...a, status: "closed" })));
  expect(result).toEqual({ reported: 2, closed: 2 });
  expect(log).toHaveBeenCalledOnce();
  expect(String(log.mock.calls)).not.toContain("private-id");
  expect([...store.plain.keys()]).toEqual([keys.viewer("a:x", 1, "private-id")]);
});

it("skips empty reports", async () => {
  const report = vi.fn();
  expect(await reportAndErase(store, report)).toEqual({ reported: 0, closed: 0 });
  expect(report).not.toHaveBeenCalled();
});
