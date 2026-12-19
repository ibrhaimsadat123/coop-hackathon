import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NOTHING_TO_TRACE, Store, getView, issueLabel, keys, protect, traceBlock } from "./blocks";
import { BlockRecord, CallerContext } from "./logic";
import { DELETE_CONFIRM_NEEDED, DELETE_FAILED, deleteEverything, getLog } from "./log";
import { RETENTION_NOTICE } from "./retention";
import { SETTINGS_MODULE_KEY, SITE_SWITCH_KEY, setSectionSwitch, setSiteSwitch } from "./switches";

const MEMO = readFileSync(new URL("./__fixtures__/demo-memo.txt", import.meta.url), "utf8");
const LOCAL = "local-43";
const author: CallerContext = { accountId: "712020:author-aaaa", pageId: "page-1" };
const omer: CallerContext = { accountId: "712020:omer-1111", pageId: "page-1" };
const sara: CallerContext = { accountId: "712020:sara-2222", pageId: "page-1" };
const anon: CallerContext = { accountId: undefined, pageId: "page-1" };

class MemoryStore implements Store {
  plain = new Map<string, unknown>();
  secret = new Map<string, unknown>();
  failDeleteOn: string | null = null;
  private copy = <T>(v: unknown) => (v === undefined ? undefined : (JSON.parse(JSON.stringify(v)) as T));
  async get<T>(key: string) {
    return this.copy<T>(this.plain.get(key));
  }
  async set<T>(key: string, value: T) {
    this.plain.set(key, this.copy(value));
  }
  async getSecret<T>(key: string) {
    return this.copy<T>(this.secret.get(key));
  }
  async setSecret<T>(key: string, value: T) {
    this.secret.set(key, this.copy(value));
  }
  async delete(key: string) {
    if (this.failDeleteOn && key.includes(this.failDeleteOn)) {
      this.failDeleteOn = null;
      throw new Error("KVS unavailable");
    }
    this.plain.delete(key);
  }
  async deleteSecret(key: string) {
    this.secret.delete(key);
  }
  async listByPrefix<T>(prefix: string) {
    return [...this.plain.entries()].filter(([k]) => k.startsWith(prefix)).map(([key, value]) => ({ key, value: this.copy<T>(value) as T }));
  }
}

let store: MemoryStore;
let keyByte = 1;
const fixedKey = () => new Uint8Array(32).fill(keyByte++);
const admin = vi.fn(async () => true);

beforeEach(() => {
  store = new MemoryStore();
  keyByte = 1;
  vi.spyOn(console, "error").mockImplementation(() => {});
});

/** A shared section with two versions, two viewers, a label copy handed out twice, and one trace. */
async function busySection(): Promise<string> {
  expect(await setSiteSwitch(store, "712020:admin", SETTINGS_MODULE_KEY, admin, { on: true })).toMatchObject({ ok: true });
  expect(await protect(store, author, LOCAL, { text: MEMO, sectionOn: true }, fixedKey)).toEqual({ ok: true });
  const v1 = await getView(store, omer, LOCAL);
  expect(v1.state).toBe("viewer");
  expect(await issueLabel(store, author, LOCAL, { label: "Board pack" })).toMatchObject({ ok: true });
  expect(await issueLabel(store, author, LOCAL, { label: "board  pack" })).toMatchObject({ ok: true, reissued: true });
  expect(await protect(store, author, LOCAL, { text: MEMO + "\n\nOne more closing line for the second version.", sectionOn: true }, fixedKey)).toEqual({ ok: true });
  expect((await getView(store, sara, LOCAL)).state).toBe("viewer");
  const leaked = (v1 as { copy: string }).copy;
  const traced = await traceBlock(store, author, LOCAL, { text: leaked });
  expect(traced).toMatchObject({ ok: true });
  return leaked;
}

describe("Log tab (#43)", () => {
  it("shows the 90-day line, every label hand-out, every viewer and every saved trace", async () => {
    await busySection();
    const log = await getLog(store, author, LOCAL);
    if (!log.ok) throw new Error(log.reason);
    expect(log.retention).toBe(RETENTION_NOTICE);
    expect(log.retention).toBe("Viewing records and saved traces are deleted after 90 days.");
    expect(log.version).toBe(2);
    expect(log.copies).toHaveLength(1);
    expect(log.copies[0]).toMatchObject({ label: "Board pack", version: 1 });
    expect(log.copies[0].handedOut).toHaveLength(2);
    expect(log.viewers.map((v) => [v.accountId, v.version])).toEqual([
      [sara.accountId, 2],
      [omer.accountId, 1],
    ]);
    expect(log.traces).toHaveLength(1);
    // Version 1: Omer and Board pack. Version 2: Sara.
    expect(log.traces[0]).toMatchObject({ copiesChecked: 3, versions: [1, 2] });
  });

  it("shows account IDs and nothing about the viewer beyond them", async () => {
    await busySection();
    const text = JSON.stringify(await getLog(store, author, LOCAL));
    expect(text).toContain(omer.accountId);
    expect(text).not.toMatch(/displayName|email/i);
  });

  it("is author only", async () => {
    await busySection();
    expect(await getLog(store, omer, LOCAL)).toEqual({ ok: false, reason: "Only the author can see the log." });
    expect(await getLog(store, anon, LOCAL)).toMatchObject({ ok: false });
    expect(await getLog(store, { ...author, pageId: "page-2" }, LOCAL)).toMatchObject({ ok: false });
    expect(await getLog(store, author, undefined)).toMatchObject({ ok: false });
  });

  it("still works while a switch is off", async () => {
    await busySection();
    expect(await setSectionSwitch(store, author, LOCAL, { on: false })).toMatchObject({ ok: true });
    expect(await getLog(store, author, LOCAL)).toMatchObject({ ok: true, version: 2 });
  });
});

describe("Delete everything (#43)", () => {
  it("does nothing without the confirmation", async () => {
    await busySection();
    const before = [store.plain.size, store.secret.size];
    expect(await deleteEverything(store, author, LOCAL, {})).toEqual({ ok: false, reason: DELETE_CONFIRM_NEEDED });
    expect(await deleteEverything(store, author, LOCAL, { confirm: "yes" })).toEqual({ ok: false, reason: DELETE_CONFIRM_NEEDED });
    expect([store.plain.size, store.secret.size]).toEqual(before);
  });

  it("only the author can do it", async () => {
    await busySection();
    const before = [store.plain.size, store.secret.size];
    expect(await deleteEverything(store, omer, LOCAL, { confirm: true })).toEqual({ ok: false, reason: "Only the author can delete this section." });
    expect(await deleteEverything(store, anon, LOCAL, { confirm: true })).toMatchObject({ ok: false });
    expect(await deleteEverything(store, { ...author, pageId: "page-2" }, LOCAL, { confirm: true })).toMatchObject({ ok: false });
    expect([store.plain.size, store.secret.size]).toEqual(before);
  });

  it("removes keys, texts, labels, viewing records and traces of every version, and keeps only a bare record", async () => {
    await busySection();
    expect(await deleteEverything(store, author, LOCAL, { confirm: true })).toEqual({ ok: true });

    expect([...store.secret.keys()]).toEqual([]);
    const left = [...store.plain.keys()].filter((k) => k !== SITE_SWITCH_KEY);
    expect(left).toEqual([keys.record(LOCAL)]);
    const record = (await store.get<BlockRecord>(keys.record(LOCAL)))!;
    expect(Object.keys(record).sort()).toEqual(["authorAccountId", "createdAt", "deletedAt", "pageId"]);
    expect(record.authorAccountId).toBe(author.accountId);
    expect(record.currentVersion).toBeUndefined();
  });

  it("leaves no key under block:<id> but the bare record, including the shared key and half-saved pieces", async () => {
    await busySection();
    const prefix = keys.record(LOCAL);
    // The section was shared, so its shared key is there before the delete.
    expect(store.plain.get(`${prefix}:shared`)).toBe(true);
    // Leftovers a failed write could leave: a Protect that stopped before the record (version 3),
    // and a saved trace whose value does not read back.
    await store.setSecret(keys.text(LOCAL, 3), "half-saved text");
    await store.setSecret(keys.key(LOCAL, 3), "half-saved key");
    await store.set(keys.slots(LOCAL, 3), []);
    await store.set(keys.trace(LOCAL, "2026-12-01T00:00:00.000Z", "broken-trace"), { nonsense: true });
    await store.setSecret(keys.tracePasted(LOCAL, "broken-trace"), "pasted");

    expect(await deleteEverything(store, author, LOCAL, { confirm: true })).toEqual({ ok: true });

    const underBlock = [...store.plain.keys(), ...store.secret.keys()].filter((k) => k === prefix || k.startsWith(`${prefix}:`));
    expect(underBlock).toEqual([prefix]);
    expect(store.plain.get(prefix)).toMatchObject({ deletedAt: expect.any(String) });
  });

  it("a trace afterwards says there is nothing to trace", async () => {
    const leaked = await busySection();
    expect(await deleteEverything(store, author, LOCAL, { confirm: true })).toEqual({ ok: true });
    expect(await traceBlock(store, author, LOCAL, { text: leaked })).toEqual({ ok: false, reason: NOTHING_TO_TRACE });
  });

  it("readers get no text, and the author starts again with an empty section", async () => {
    const leaked = await busySection();
    expect(await deleteEverything(store, author, LOCAL, { confirm: true })).toEqual({ ok: true });
    expect(await getView(store, omer, LOCAL)).toEqual({ state: "unavailable" });
    const mine = await getView(store, author, LOCAL);
    expect(mine).toMatchObject({ state: "empty" });
    expect((mine as { deletedAt?: string }).deletedAt).toMatch(/UTC$/);

    // Nobody else can take the section over.
    expect(await protect(store, omer, LOCAL, { text: MEMO, sectionOn: true }, fixedKey)).toMatchObject({ ok: false });

    // The author protects it again. It is a fresh start: the old leak names nobody.
    expect(await protect(store, author, LOCAL, { text: MEMO, sectionOn: true }, fixedKey)).toEqual({ ok: true });
    expect((await store.get<BlockRecord>(keys.record(LOCAL)))?.deletedAt).toBeUndefined();
    const fresh = await getView(store, omer, LOCAL);
    expect(fresh.state).toBe("viewer");
    expect((fresh as { copy: string }).copy).not.toBe(leaked);
    const again = await traceBlock(store, author, LOCAL, { text: leaked });
    if (!again.ok) throw new Error(again.reason);
    expect(again.result?.kind).not.toBe("named");
    const log = await getLog(store, author, LOCAL);
    expect(log).toMatchObject({ ok: true, version: 1, copies: [], traces: [{ copiesChecked: 1 }] });
  });

  it("a delete that stops partway can be finished by clicking again", async () => {
    await busySection();
    store.failDeleteOn = ":viewers:";
    expect(await deleteEverything(store, author, LOCAL, { confirm: true })).toEqual({ ok: false, reason: DELETE_FAILED });
    // The keys went first, so no copy can be rebuilt even now.
    expect([...store.secret.keys()].filter((k) => k.endsWith(":key"))).toEqual([]);
    expect(await deleteEverything(store, author, LOCAL, { confirm: true })).toEqual({ ok: true });
    expect([...store.secret.keys()]).toEqual([]);
    expect([...store.plain.keys()].filter((k) => k !== SITE_SWITCH_KEY)).toEqual([keys.record(LOCAL)]);
  });

  it("leaves other sections alone", async () => {
    await busySection();
    expect(await protect(store, author, "other-block", { text: MEMO, sectionOn: true }, fixedKey)).toEqual({ ok: true });
    expect(await deleteEverything(store, author, LOCAL, { confirm: true })).toEqual({ ok: true });
    expect(await getView(store, author, "other-block")).toEqual({ state: "author", original: MEMO });
  });
});
