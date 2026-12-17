import { readFileSync } from "node:fs";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { getView, keys, protect, traceBlock, issueLabel, type Store } from "./blocks";
import { purgeExpired } from "./retention";
import { getTrace, listMyBlocks, listRecentTraces, listViewers } from "./rovo";

import { getTraceAction, listMyBlocksAction, listRecentTracesAction, listViewersAction } from "./rovo-actions";

vi.mock("./resolvers/index", () => ({ get store() { return store; } }));

const now = new Date("2026-12-15T12:00:00Z");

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
  // #45: a live section needs the site switch on; each author protect turns on the section switch.
  store.plain.set("settings:site", { on: true, changedAt: "2026-12-17T00:00:00.000Z" });
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const text = readFileSync(new URL("./__fixtures__/demo-memo.txt", import.meta.url), "utf8");
const localId = "section:traces:inner:v2";
const v1 = localId + ":v1";
const author = { accountId: "author", pageId: "page" };
const caller = author.accountId;
const viewer = { ...author, accountId: "reader" };

beforeEach(async () => {
  vi.useFakeTimers();
  vi.setSystemTime(now);
  expect(await protect(store, author, localId, { sectionOn: true, text })).toEqual({ ok: true });
});

async function save() {
  const view = await getView(store, viewer, localId);
  if (view.state !== "viewer") throw Error("Expected viewer copy");
  const saved = await traceBlock(store, author, localId, { text: view.copy });
  if (!saved.ok || !saved.result) throw Error("Expected a trace result");
  return { ...saved, pasted: view.copy };
}

it("requires sign-in and keeps other authors' sections private", async () => {
  const { traceId } = await save();
  await store.deleteSecret(keys.tracePasted(localId, traceId));
  for (const id of [undefined, "reader"]) {
    const expected = { ok: false, error: id ? "Only the author of this section can see this." : "Sign in to Confluence to use the Leak investigator." };
    expect(await listMyBlocks(store, id)).toEqual(id ? { ok: true, blocks: [] } : expected);
    expect(await getTrace(store, id, traceId)).toEqual(expected);
    expect(await listRecentTraces(store, id, v1)).toEqual(expected);
    expect(await listViewers(store, id, localId + ":v99")).toEqual(expected);
  }
});

it("lists only authored blocks and handles missing version dates", async () => {
  await protect(store, viewer, "other", { text });
  await protect(store, author, localId, { sectionOn: true, text });
  await store.delete(keys.versionMeta(localId, 1));
  expect(await listMyBlocks(store, caller)).toEqual({ ok: true, blocks: [{
    localId, pageId: "page", versions: [
      { blockVersionId: v1, version: 1, saved: null },
      { blockVersionId: localId + ":v2", version: 2, saved: "15 Dec 2026, 12:00 UTC" },
    ],
  }] });
});

it("replays the original candidate set and returns exactly the Trace tab strings without either text", async () => {
  await issueLabel(store, author, localId, { label: "Board" });
  const { traceId, result, pasted } = await save();
  await store.delete(keys.viewer(localId, 1, viewer.accountId));
  await issueLabel(store, author, localId, { label: "Later" });
  await protect(store, author, localId, { sectionOn: true, text });
  await getView(store, viewer, localId);
  const response = await getTrace(store, caller, traceId);
  expect(response).toEqual({ ok: true, traceId, time: "15 Dec 2026, 12:00 UTC", result });
  for (const secret of [pasted, text]) expect(JSON.stringify(response)).not.toContain(JSON.stringify(secret.slice(100, 400)).slice(1, -1));
});

it("reports missing secrets and purged records with the retention period", async () => {
  const { traceId } = await save();
  const expected = { ok: false, error: "This trace no longer exists. Saved traces are deleted after 90 days." };
  expect(await purgeExpired(store, new Date(now.getTime() + 91 * 86400000))).toMatchObject({ tracesDeleted: 1 });
  expect(await getTrace(store, caller, traceId)).toEqual(expected);
  const next = await save();
  await store.deleteSecret(keys.tracePasted(localId, next.traceId));
  expect(await getTrace(store, caller, next.traceId)).toEqual(expected);
});

it("returns at most ten matching traces newest first", async () => {
  const ids = [];
  for (let i = 0; i < 11; i++) {
    vi.setSystemTime(now.getTime() + i * 60000);
    ids.unshift((await save()).traceId);
  }
  await protect(store, author, localId, { sectionOn: true, text });
  const second = localId + ":v2";
  expect(await listRecentTraces(store, caller, second)).toEqual({ ok: true, traces: [] });
  const recent = await listRecentTraces(store, caller, v1);
  if (!recent.ok) throw Error(recent.error);
  expect(recent.traces.map(t => t.traceId)).toEqual(ids.slice(0, 10));
  const latest = await save();
  expect(await listRecentTraces(store, caller, second)).toMatchObject({ ok: true, traces: [
    { traceId: latest.traceId, kind: latest.result?.kind, verdict: latest.result?.verdict },
  ] });
});

it("uses the final version suffix for viewers and label counts", async () => {
  await getView(store, viewer, localId);
  for (let i = 0; i < 2; i++) await issueLabel(store, author, localId, { label: "Board" });
  await protect(store, author, localId, { sectionOn: true, text });
  expect(await listViewers(store, caller, v1)).toEqual({
    ok: true, version: 1, viewers: [{ accountId: "reader", lastSeen: "15 Dec 2026, 12:00 UTC" }],
    labels: [{ label: "Board", timesIssued: 2 }],
  });
  expect(await listViewers(store, caller, localId + ":v2")).toEqual({ ok: true, version: 2, viewers: [], labels: [] });
});

it("keeps exception details out of responses and logs", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(store, "get").mockRejectedValue(new Error(text));
  expect(await listViewers(store, caller, v1)).toEqual({
    ok: false, error: "Something went wrong reading this section. Try again, or use the Trace tab.",
  });
  expect(log.mock.calls).toEqual([["Leak investigator failed to read a section."]]);
});

it("uses only Forge identity and rejects non-string action inputs", async () => {
  const forged = { accountId: caller, traceId: (await save()).traceId, blockVersionId: v1 };
  const context = { principal: { accountId: viewer.accountId } };
  expect(await listMyBlocksAction(forged, context)).toEqual({ ok: true, blocks: [] });
  for (const action of [getTraceAction, listRecentTracesAction, listViewersAction]) {
    expect(await action(forged, context)).toEqual({ ok: false, error: "Only the author of this section can see this." });
    expect(await action(forged)).toEqual({ ok: false, error: "Sign in to Confluence to use the Leak investigator." });
    expect(await action({ traceId: 42, blockVersionId: [v1] }, { principal: author })).toMatchObject({
      ok: false, error: expect.stringContaining("string"),
    });
  }
});

it("returns a null result when the saved trace had no candidates", async () => {
  const saved = await traceBlock(store, author, localId, { text });
  if (!saved.ok) throw Error(saved.reason);
  await getView(store, viewer, localId);
  expect(await getTrace(store, caller, saved.traceId)).toMatchObject({
    ok: true, result: null, message: "This text could not be traced.",
  });
});

it("says the author has left once the author's account is closed", async () => {
  const { traceId } = await save();
  const { eraseAccount } = await import("./personal-data");
  await eraseAccount(store, author.accountId);
  const left = { ok: false, error: "The author of this section has left, so nobody can change or trace it yet." };
  for (const id of ["author", "reader"]) {
    expect(await listViewers(store, id, v1)).toEqual(left);
    expect(await listRecentTraces(store, id, v1)).toEqual(left);
    expect(await getTrace(store, id, traceId)).toEqual(left);
    expect(await listMyBlocks(store, id)).toEqual({ ok: true, blocks: [] });
  }
});
