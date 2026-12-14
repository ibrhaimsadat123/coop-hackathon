import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it } from "vitest";
import { trace, type Slot } from "../vendor/decoder/dist/index.js";
import { Store, blockVersionId, checkText, getView, keys, listViewers, protect } from "./blocks";
import { BlockRecord, CallerContext, VIEWER_NOTICE } from "./logic";

const MEMO = readFileSync(new URL("./__fixtures__/demo-memo.txt", import.meta.url), "utf8");
const SHORT = "The test launch date is the fourth of March, and the budget is around two million rupees.";

const LOCAL = "local-1";
const author: CallerContext = { accountId: "712020:author-aaaa", pageId: "page-1" };
const omer: CallerContext = { accountId: "712020:omer-1111", pageId: "page-1" };
const sara: CallerContext = { accountId: "712020:sara-2222", pageId: "page-1" };
const anon: CallerContext = { accountId: undefined, pageId: "page-1" };

/** In-memory stand-in for Forge KVS. Plain and secret values are kept apart, as in KVS. */
class MemoryStore implements Store {
  plain = new Map<string, unknown>();
  secret = new Map<string, unknown>();
  // JSON round trip, as KVS stores JSON: a test can never pass by sharing an object with the store.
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
  async listByPrefix<T>(prefix: string) {
    return [...this.plain.entries()]
      .filter(([k]) => k.startsWith(prefix))
      .map(([key, value]) => ({ key, value: this.copy<T>(value) as T }));
  }
  get size() {
    return this.plain.size + this.secret.size;
  }
}

let store: MemoryStore;
let keyByte = 1;
const fixedKey = () => new Uint8Array(32).fill(keyByte++);

beforeEach(() => {
  store = new MemoryStore();
  keyByte = 1;
});

async function viewerCopy(ctx: CallerContext): Promise<string> {
  const view = await getView(store, ctx, LOCAL);
  if (view.state !== "viewer") throw new Error(`expected a viewer copy, got ${view.state}`);
  return view.copy;
}

describe("checkText", () => {
  it("returns the meter and the swap spots for the demo memo, and stores nothing", async () => {
    const result = await checkText(store, author, LOCAL, { text: MEMO });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.meter).toMatch(/^54 marks/);
    expect(result.slots).toHaveLength(55);
    expect(result.slots[0].context).toContain(`[${result.slots[0].forms[0]}]`);
    expect(store.size).toBe(0);
  });

  it("refuses a text too short to mark", async () => {
    expect(await checkText(store, author, LOCAL, { text: SHORT })).toEqual({ ok: false, reason: expect.any(String) });
  });

  it("refuses a bad expected audience", async () => {
    expect(await checkText(store, author, LOCAL, { text: MEMO, expectedAudience: "0" })).toEqual({
      ok: false,
      reason: expect.any(String),
    });
  });

  it("refuses anonymous callers", async () => {
    expect(await checkText(store, anon, LOCAL, { text: MEMO })).toEqual({ ok: false, reason: expect.any(String) });
  });
});

describe("protect", () => {
  it("never stores a refused block", async () => {
    expect(await protect(store, author, LOCAL, { text: SHORT }, fixedKey)).toEqual({
      ok: false,
      reason: expect.any(String),
    });
    expect(store.size).toBe(0);
    expect(await getView(store, author, LOCAL)).toEqual({ state: "empty" });
    expect(await getView(store, omer, LOCAL)).toEqual({ state: "empty" });
  });

  it("stores version 1: text and key as secrets, the slot list, and the record with the expected audience", async () => {
    expect(await protect(store, author, LOCAL, { text: MEMO, expectedAudience: "25" }, fixedKey)).toEqual({ ok: true });
    const record = store.plain.get(keys.record(LOCAL)) as BlockRecord;
    expect(record).toMatchObject({ pageId: "page-1", authorAccountId: author.accountId, currentVersion: 1, expectedAudience: 25 });
    expect(store.secret.get(keys.text(LOCAL, 1))).toBe(MEMO);
    expect(store.secret.get(keys.key(LOCAL, 1))).toBe(Buffer.from(new Uint8Array(32).fill(1)).toString("base64"));
    expect(store.plain.get(keys.slots(LOCAL, 1))).toHaveLength(55);
    // The text and the key are never in plain storage.
    expect([...store.plain.values()].some((v) => JSON.stringify(v).includes("Alder Components"))).toBe(false);
  });

  it("uses 10 expected readers when none is given", async () => {
    await protect(store, author, LOCAL, { text: MEMO }, fixedKey);
    expect((store.plain.get(keys.record(LOCAL)) as BlockRecord).expectedAudience).toBe(10);
  });

  it("stores the text exactly as sent, odd spaces and line endings included", async () => {
    const odd = MEMO.replace(/\n/g, "\r\n").replace("Recommendation", "Recommendation  ") + "  ";
    expect(await protect(store, author, LOCAL, { text: odd }, fixedKey)).toEqual({ ok: true });
    expect(store.secret.get(keys.text(LOCAL, 1))).toBe(odd);
    const copy = await viewerCopy(omer);
    expect(copy).not.toBe(odd);
  });

  it("ignores slots sent by the browser", async () => {
    await protect(store, author, LOCAL, { text: MEMO, slots: [] }, fixedKey);
    expect(store.plain.get(keys.slots(LOCAL, 1))).toHaveLength(55);
  });

  it("refuses a caller who is not the author", async () => {
    await protect(store, author, LOCAL, { text: MEMO }, fixedKey);
    expect(await protect(store, omer, LOCAL, { text: MEMO }, fixedKey)).toEqual({ ok: false, reason: expect.any(String) });
    expect((store.plain.get(keys.record(LOCAL)) as BlockRecord).currentVersion).toBe(1);
  });

  it("makes a new version on a second save after a copy exists, and keeps the old one", async () => {
    await protect(store, author, LOCAL, { text: MEMO }, fixedKey);
    const oldCopy = await viewerCopy(omer);
    const oldText = store.secret.get(keys.text(LOCAL, 1));
    const oldSlots = store.plain.get(keys.slots(LOCAL, 1));
    const oldKey = store.secret.get(keys.key(LOCAL, 1));

    const changed = MEMO.replace("Recommendation", "Our recommendation");
    expect(await protect(store, author, LOCAL, { text: changed }, fixedKey)).toEqual({ ok: true });

    expect((store.plain.get(keys.record(LOCAL)) as BlockRecord).currentVersion).toBe(2);
    expect(store.secret.get(keys.text(LOCAL, 1))).toBe(oldText);
    expect(store.plain.get(keys.slots(LOCAL, 1))).toEqual(oldSlots);
    expect(store.secret.get(keys.key(LOCAL, 1))).toBe(oldKey);
    expect(store.secret.get(keys.text(LOCAL, 2))).toBe(changed);
    expect(store.secret.get(keys.key(LOCAL, 2))).not.toBe(oldKey);

    // The old copy still traces to Omer with version 1's stored pieces.
    const result = trace(
      oldText as string,
      oldSlots as Slot[],
      oldCopy,
      new Uint8Array(Buffer.from(oldKey as string, "base64")),
      blockVersionId(LOCAL, 1),
      [
        { id: `acct:${omer.accountId}`, name: "Omer" },
        { id: `acct:${sara.accountId}`, name: "Sara" },
      ],
    );
    expect(result.named).toBe(`acct:${omer.accountId}`);
  });
});

describe("getView", () => {
  beforeEach(async () => {
    await protect(store, author, LOCAL, { text: MEMO }, fixedKey);
  });

  it("refuses anonymous viewers", async () => {
    expect(await getView(store, anon, LOCAL)).toEqual({ state: "anonymous" });
  });

  it("refuses on another page", async () => {
    expect(await getView(store, { ...omer, pageId: "page-2" }, LOCAL)).toEqual({ state: "wrong-page" });
  });

  it("shows the author the original and logs nothing", async () => {
    expect(await getView(store, author, LOCAL)).toEqual({ state: "author", original: MEMO });
    expect(await listViewers(store, LOCAL)).toEqual([]);
  });

  it("gives two viewers two different copies, neither equal to the original", async () => {
    const a = await viewerCopy(omer);
    const b = await viewerCopy(sara);
    expect(a).not.toBe(MEMO);
    expect(b).not.toBe(MEMO);
    expect(a).not.toBe(b);
    expect(await viewerCopy(omer)).toBe(a);
  });

  it("returns only the copy and the notice: no original, key or slots", async () => {
    const view = await getView(store, omer, LOCAL);
    expect(Object.keys(view).sort()).toEqual(["copy", "notice", "state"]);
    expect(view).toMatchObject({ state: "viewer", notice: VIEWER_NOTICE });
    const json = JSON.stringify(view);
    expect(json).not.toContain(store.secret.get(keys.key(LOCAL, 1)) as string);
    expect(json).not.toContain('"forms"');
  });

  it("makes the copy from the stored text, which a viewer's copy traces back to", async () => {
    const copy = await viewerCopy(sara);
    const result = trace(
      store.secret.get(keys.text(LOCAL, 1)) as string,
      store.plain.get(keys.slots(LOCAL, 1)) as Slot[],
      copy,
      new Uint8Array(Buffer.from(store.secret.get(keys.key(LOCAL, 1)) as string, "base64")),
      blockVersionId(LOCAL, 1),
      [
        { id: `acct:${omer.accountId}`, name: "Omer" },
        { id: `acct:${sara.accountId}`, name: "Sara" },
        { id: `acct:${author.accountId}`, name: "Author" },
      ],
    );
    expect(result.verdict).toBe("named");
    expect(result.named).toBe(`acct:${sara.accountId}`);
  });

  it("says unavailable instead of showing a copy when the stored pieces do not fit", async () => {
    store.secret.set(keys.text(LOCAL, 1), MEMO.replace("Recommendation", "Recommendation "));
    expect(await getView(store, omer, LOCAL)).toEqual({ state: "unavailable" });
    expect(await listViewers(store, LOCAL)).toEqual([]);
  });

  it("says unavailable when the text secret is missing", async () => {
    store.secret.delete(keys.text(LOCAL, 1));
    expect(await getView(store, omer, LOCAL)).toEqual({ state: "unavailable" });
  });
});

describe("viewer log", () => {
  it("keeps every viewer once per version, with no duplicates", async () => {
    await protect(store, author, LOCAL, { text: MEMO }, fixedKey);
    await viewerCopy(omer);
    await viewerCopy(omer);
    await viewerCopy(sara);
    const first = await listViewers(store, LOCAL);
    expect(first.map((v) => `${v.accountId}@${v.version}`).sort()).toEqual([
      `${omer.accountId}@1`,
      `${sara.accountId}@1`,
    ]);

    // A new version: Omer sees it and gets a second entry; the version 1 entries stay unchanged.
    await protect(store, author, LOCAL, { text: MEMO.replace("Recommendation", "Our recommendation") }, fixedKey);
    await viewerCopy(omer);
    const second = await listViewers(store, LOCAL);
    expect(second.map((v) => `${v.accountId}@${v.version}`).sort()).toEqual([
      `${omer.accountId}@1`,
      `${omer.accountId}@2`,
      `${sara.accountId}@1`,
    ]);
    for (const entry of first) expect(second).toContainEqual(entry);
  });

  it("keeps the first time a viewer was served", async () => {
    await protect(store, author, LOCAL, { text: MEMO }, fixedKey);
    await viewerCopy(omer);
    const [before] = await listViewers(store, LOCAL);
    await new Promise((r) => setTimeout(r, 5));
    await viewerCopy(omer);
    const [after] = await listViewers(store, LOCAL);
    expect(after.firstSeen).toBe(before.firstSeen);
  });
});

describe("blocks saved by #11", () => {
  beforeEach(() => {
    store.plain.set(keys.record(LOCAL), {
      pageId: "page-1",
      authorAccountId: author.accountId,
      blockVersionId: "old-uuid",
      createdAt: "2026-12-13T00:00:00.000Z",
    });
  });

  it("lets the author protect it again, as version 1", async () => {
    expect(await getView(store, author, LOCAL)).toEqual({ state: "empty" });
    expect(await protect(store, author, LOCAL, { text: MEMO }, fixedKey)).toEqual({ ok: true });
    expect((store.plain.get(keys.record(LOCAL)) as BlockRecord).currentVersion).toBe(1);
  });

  it("shows other viewers nothing", async () => {
    expect(await getView(store, omer, LOCAL)).toEqual({ state: "unavailable" });
  });
});
