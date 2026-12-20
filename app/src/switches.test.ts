import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Store, getView, issueLabel, keys, listLabels, listViewers, protect, traceBlock } from "./blocks";
import { BlockRecord, CallerContext } from "./logic";
import {
  NOT_SHARED_YET,
  PAUSED,
  SETTINGS_MODULE_KEY,
  SITE_SWITCH_KEY,
  getSiteSwitch,
  getSwitches,
  hasAdminOperation,
  setSectionSwitch,
  setSiteSwitch,
} from "./switches";

const MEMO = readFileSync(new URL("./__fixtures__/demo-memo.txt", import.meta.url), "utf8");
const LOCAL = "local-45";
const author: CallerContext = { accountId: "712020:author-aaaa", pageId: "page-1" };
const omer: CallerContext = { accountId: "712020:omer-1111", pageId: "page-1" };
const anon: CallerContext = { accountId: undefined, pageId: "page-1" };

class MemoryStore implements Store {
  plain = new Map<string, unknown>();
  secret = new Map<string, unknown>();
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
const notAdmin = vi.fn(async () => false);

beforeEach(() => {
  store = new MemoryStore();
  keyByte = 1;
  admin.mockClear();
  notAdmin.mockClear();
});

async function siteOn(on: boolean) {
  expect(await setSiteSwitch(store, "712020:admin", SETTINGS_MODULE_KEY, admin, { on })).toEqual({ ok: true, on, canChange: true });
}

async function sectionOn(on: boolean) {
  expect(await setSectionSwitch(store, author, LOCAL, { on })).toMatchObject({ ok: true, section: on });
}

describe("off by default (#45)", () => {
  it("a new section gives readers a plain message, no text, and writes no viewing record", async () => {
    expect(await protect(store, author, LOCAL, { text: MEMO }, fixedKey)).toEqual({ ok: true });
    expect(await getView(store, omer, LOCAL)).toEqual({ state: "off", message: NOT_SHARED_YET });
    expect(await listViewers(store, LOCAL)).toEqual([]);
    // The author still sees the original.
    expect(await getView(store, author, LOCAL)).toEqual({ state: "author", original: MEMO });
    expect((await store.get<BlockRecord>(keys.record(LOCAL)))?.sectionOn).toBeUndefined();
  });

  it("the site switch alone is not enough", async () => {
    await siteOn(true);
    await protect(store, author, LOCAL, { text: MEMO }, fixedKey);
    expect(await getView(store, omer, LOCAL)).toEqual({ state: "off", message: NOT_SHARED_YET });
    expect(await listViewers(store, LOCAL)).toEqual([]);
  });

  it("the author's switch alone is not enough", async () => {
    await protect(store, author, LOCAL, { text: MEMO, sectionOn: true }, fixedKey);
    expect(await getView(store, omer, LOCAL)).toEqual({ state: "off", message: NOT_SHARED_YET });
    expect(await listViewers(store, LOCAL)).toEqual([]);
  });

  it("with both on, a reader gets their marked copy and a viewing record", async () => {
    await siteOn(true);
    await protect(store, author, LOCAL, { text: MEMO, sectionOn: true }, fixedKey);
    expect(await getView(store, omer, LOCAL)).toMatchObject({ state: "viewer" });
    expect((await listViewers(store, LOCAL)).map((v) => v.accountId)).toEqual([omer.accountId]);
  });

  it("no label copy is made, or recorded, unless both are on", async () => {
    await protect(store, author, LOCAL, { text: MEMO }, fixedKey);
    expect(await issueLabel(store, author, LOCAL, { label: "Board pack" })).toEqual({ ok: false, reason: expect.stringContaining("site") });
    await siteOn(true);
    expect(await issueLabel(store, author, LOCAL, { label: "Board pack" })).toEqual({ ok: false, reason: expect.stringContaining("section") });
    expect(await listLabels(store, LOCAL, 1)).toEqual([]);
    await sectionOn(true);
    expect(await issueLabel(store, author, LOCAL, { label: "Board pack" })).toMatchObject({ ok: true });
  });
});

describe("switching off pauses the section (decided on #45)", () => {
  beforeEach(async () => {
    await siteOn(true);
    await protect(store, author, LOCAL, { text: MEMO, sectionOn: true }, fixedKey);
  });

  it("readers see 'paused' and no text, nothing new is logged, and switching back on gives the same copy", async () => {
    const before = await getView(store, omer, LOCAL);
    expect(before.state).toBe("viewer");
    const record = await store.get(keys.viewer(LOCAL, 1, omer.accountId!));

    await sectionOn(false);
    expect(await getView(store, omer, LOCAL)).toEqual({ state: "off", message: PAUSED });
    expect(await getView(store, author, LOCAL)).toEqual({ state: "author", original: MEMO });
    // A reader who never had a copy gets none, and no record.
    expect(await getView(store, { accountId: "712020:sara-2222", pageId: "page-1" }, LOCAL)).toEqual({ state: "off", message: PAUSED });
    expect((await listViewers(store, LOCAL)).map((v) => v.accountId)).toEqual([omer.accountId]);
    // Copies, keys and records are kept.
    expect(await store.get(keys.viewer(LOCAL, 1, omer.accountId!))).toEqual(record);
    expect(store.secret.has(keys.key(LOCAL, 1))).toBe(true);

    await sectionOn(true);
    expect(await getView(store, omer, LOCAL)).toEqual(before);
  });

  it("the site switch pauses every section too", async () => {
    await getView(store, omer, LOCAL);
    await siteOn(false);
    expect(await getView(store, omer, LOCAL)).toEqual({ state: "off", message: PAUSED });
    expect(await getSwitches(store, author, LOCAL)).toEqual({ ok: true, site: false, section: true });
  });

  it("a section that was on but never viewed still reads 'paused'", async () => {
    await sectionOn(false);
    expect(await getView(store, omer, LOCAL)).toEqual({ state: "off", message: PAUSED });
  });

  it("the author can still trace while it is paused", async () => {
    const view = await getView(store, omer, LOCAL);
    if (view.state !== "viewer") throw new Error("expected a copy");
    await sectionOn(false);
    const result = await traceBlock(store, author, LOCAL, { text: view.copy });
    expect(result).toMatchObject({ ok: true, result: { kind: "named" } });
  });

  it("changing the text keeps the switch as it was, unless the form says otherwise", async () => {
    await protect(store, author, LOCAL, { text: MEMO.replace("Recommendation", "Our recommendation") }, fixedKey);
    expect((await store.get<BlockRecord>(keys.record(LOCAL)))?.sectionOn).toBe(true);
    await protect(store, author, LOCAL, { text: MEMO, sectionOn: false }, fixedKey);
    expect((await store.get<BlockRecord>(keys.record(LOCAL)))?.sectionOn).toBe(false);
    expect(await getView(store, omer, LOCAL)).toEqual({ state: "off", message: PAUSED });
  });
});

describe("only the author changes the section switch", () => {
  beforeEach(async () => {
    await protect(store, author, LOCAL, { text: MEMO }, fixedKey);
  });

  it("refuses readers, signed-out callers, another page and anything but true or false", async () => {
    expect(await setSectionSwitch(store, omer, LOCAL, { on: true })).toMatchObject({ ok: false });
    expect(await setSectionSwitch(store, anon, LOCAL, { on: true })).toMatchObject({ ok: false });
    expect(await setSectionSwitch(store, { ...author, pageId: "page-2" }, LOCAL, { on: true })).toMatchObject({ ok: false });
    expect(await setSectionSwitch(store, author, LOCAL, { on: "yes" })).toMatchObject({ ok: false });
    expect(await setSectionSwitch(store, author, undefined, { on: true })).toMatchObject({ ok: false });
    expect((await store.get<BlockRecord>(keys.record(LOCAL)))?.sectionOn).toBeUndefined();
    // A reader can't switch it on through the Protect form either.
    expect(await protect(store, omer, LOCAL, { text: MEMO, sectionOn: true }, fixedKey)).toMatchObject({ ok: false });
    expect((await store.get<BlockRecord>(keys.record(LOCAL)))?.sectionOn).toBeUndefined();
  });

  it("the author sees both switch states; readers see neither", async () => {
    expect(await getSwitches(store, author, LOCAL)).toEqual({ ok: true, site: false, section: false });
    await sectionOn(true);
    await siteOn(true);
    expect(await getSwitches(store, author, LOCAL)).toEqual({ ok: true, site: true, section: true });
    expect(await getSwitches(store, omer, LOCAL)).toMatchObject({ ok: false });
    expect(await getSwitches(store, anon, LOCAL)).toMatchObject({ ok: false });
  });

  it("a section whose author has left can't be switched", async () => {
    const record = await store.get<BlockRecord>(keys.record(LOCAL));
    await store.set(keys.record(LOCAL), { ...record, authorAccountId: "", authorLeft: true });
    expect(await setSectionSwitch(store, author, LOCAL, { on: true })).toMatchObject({ ok: false });
  });
});

describe("only a site admin, on the settings page, changes the site switch", () => {
  it("refuses a non-admin and stores nothing", async () => {
    expect(await setSiteSwitch(store, "712020:someone", SETTINGS_MODULE_KEY, notAdmin, { on: true })).toMatchObject({ ok: false });
    expect(store.plain.has(SITE_SWITCH_KEY)).toBe(false);
  });

  it("refuses a call from any other module, even by an admin, without asking Confluence", async () => {
    expect(await setSiteSwitch(store, "712020:admin", "leak-tracer-block", admin, { on: true })).toMatchObject({ ok: false });
    expect(await setSiteSwitch(store, "712020:admin", undefined, admin, { on: true })).toMatchObject({ ok: false });
    expect(admin).not.toHaveBeenCalled();
    expect(store.plain.has(SITE_SWITCH_KEY)).toBe(false);
  });

  it("refuses signed-out callers and anything but true or false", async () => {
    expect(await setSiteSwitch(store, undefined, SETTINGS_MODULE_KEY, admin, { on: true })).toMatchObject({ ok: false });
    expect(await setSiteSwitch(store, "712020:admin", SETTINGS_MODULE_KEY, admin, { on: 1 })).toMatchObject({ ok: false });
    expect(store.plain.has(SITE_SWITCH_KEY)).toBe(false);
  });

  it("stores only on/off and the time, never who changed it", async () => {
    await siteOn(true);
    const stored = store.plain.get(SITE_SWITCH_KEY) as Record<string, unknown>;
    expect(Object.keys(stored).sort()).toEqual(["changedAt", "on"]);
    expect(JSON.stringify(stored)).not.toContain("712020");
  });

  it("the settings page shows the state, and whether this caller may change it", async () => {
    expect(await getSiteSwitch(store, "712020:someone", notAdmin)).toEqual({ ok: true, on: false, canChange: false });
    await siteOn(true);
    expect(await getSiteSwitch(store, "712020:admin", admin)).toEqual({ ok: true, on: true, canChange: true });
    expect(await getSiteSwitch(store, undefined, admin)).toMatchObject({ ok: false });
  });
});

describe("hasAdminOperation", () => {
  it("is true only for 'administer' on 'application'", () => {
    expect(hasAdminOperation({ operations: [{ operation: "create", targetType: "page" }, { operation: "administer", targetType: "application" }] })).toBe(true);
    expect(hasAdminOperation({ operations: [{ operation: "administer", targetType: "space" }] })).toBe(false);
    expect(hasAdminOperation({ operations: [] })).toBe(false);
    expect(hasAdminOperation({})).toBe(false);
    expect(hasAdminOperation(null)).toBe(false);
    expect(hasAdminOperation({ operations: "administer" })).toBe(false);
  });
});
