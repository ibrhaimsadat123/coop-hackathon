import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ORIGINAL_VERDICT, capacity, findSlots, trace, type Slot } from "../vendor/decoder/dist/index.js";
import {
  LabelEntry,
  SavedTrace,
  Store,
  blockVersionId,
  checkText,
  formatVersionDate,
  getOverview,
  getView,
  meterCandidateCount,
  meterColour,
  issueLabel,
  keys,
  listLabels,
  listViewers,
  protect,
  traceBlock,
  traceForScreen,
} from "./blocks";
import { BlockRecord, CallerContext, LABEL_NOTICE, VIEWER_BANNER } from "./logic";
import { copyToClipboard } from "./frontend/clipboard";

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
  async delete(key: string) {
    this.plain.delete(key);
  }
  async deleteSecret(key: string) {
    this.secret.delete(key);
  }
  async listByPrefix<T>(prefix: string) {
    return [...this.plain.entries()]
      .filter(([k]) => k.startsWith(prefix))
      .map(([key, value]) => ({ key, value: this.copy<T>(value) as T }));
  }
  /** Everything stored, not counting the site switch that beforeEach turns on. */
  get size() {
    return this.plain.size + this.secret.size - (this.plain.has("settings:site") ? 1 : 0);
  }
}

let store: MemoryStore;
let keyByte = 1;
const fixedKey = () => new Uint8Array(32).fill(keyByte++);

beforeEach(() => {
  store = new MemoryStore();
  keyByte = 1;
  // #45: these tests are about a live section, so the site switch starts on. The author's switch is
  // turned on by sectionOn in each protect. switches.test.ts covers the switched-off cases.
  store.plain.set("settings:site", { on: true, changedAt: "2026-12-17T00:00:00.000Z" });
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
    // The decoder's own figures for the demo memo (56 spots and 56 marks at da12aa5).
    expect(result.meter).toBe(capacity(MEMO, findSlots(MEMO), 10).text.meter);
    expect(result.meter).toMatch(/^\d+ marks/);
    expect(result.slots).toHaveLength(findSlots(MEMO).length);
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
    expect(await protect(store, author, LOCAL, { sectionOn: true, text: SHORT }, fixedKey)).toEqual({
      ok: false,
      reason: expect.any(String),
    });
    expect(store.size).toBe(0);
    expect(await getView(store, author, LOCAL)).toEqual({ state: "empty" });
    expect(await getView(store, omer, LOCAL)).toEqual({ state: "empty" });
  });

  it("stores version 1: text and key as secrets, the slot list, and the record with the expected audience", async () => {
    expect(await protect(store, author, LOCAL, { sectionOn: true, text: MEMO, expectedAudience: "25" }, fixedKey)).toEqual({ ok: true });
    const record = store.plain.get(keys.record(LOCAL)) as BlockRecord;
    expect(record).toMatchObject({ pageId: "page-1", authorAccountId: author.accountId, currentVersion: 1, expectedAudience: 25 });
    expect(store.secret.get(keys.text(LOCAL, 1))).toBe(MEMO);
    expect(store.secret.get(keys.key(LOCAL, 1))).toBe(Buffer.from(new Uint8Array(32).fill(1)).toString("base64"));
    expect(store.plain.get(keys.slots(LOCAL, 1))).toEqual(findSlots(MEMO));
    // The text and the key are never in plain storage.
    expect([...store.plain.values()].some((v) => JSON.stringify(v).includes("Alder Components"))).toBe(false);
  });

  it("uses 10 expected readers when none is given", async () => {
    await protect(store, author, LOCAL, { sectionOn: true, text: MEMO }, fixedKey);
    expect((store.plain.get(keys.record(LOCAL)) as BlockRecord).expectedAudience).toBe(10);
  });

  it("stores the text exactly as sent, odd spaces and line endings included", async () => {
    const odd = MEMO.replace(/\n/g, "\r\n").replace("Recommendation", "Recommendation  ") + "  ";
    expect(await protect(store, author, LOCAL, { sectionOn: true, text: odd }, fixedKey)).toEqual({ ok: true });
    expect(store.secret.get(keys.text(LOCAL, 1))).toBe(odd);
    const copy = await viewerCopy(omer);
    expect(copy).not.toBe(odd);
  });

  it("ignores slots sent by the browser", async () => {
    await protect(store, author, LOCAL, { sectionOn: true, text: MEMO, slots: [] }, fixedKey);
    expect(store.plain.get(keys.slots(LOCAL, 1))).toEqual(findSlots(MEMO));
  });

  it("refuses a caller who is not the author", async () => {
    await protect(store, author, LOCAL, { sectionOn: true, text: MEMO }, fixedKey);
    expect(await protect(store, omer, LOCAL, { text: MEMO }, fixedKey)).toEqual({ ok: false, reason: expect.any(String) });
    expect((store.plain.get(keys.record(LOCAL)) as BlockRecord).currentVersion).toBe(1);
  });

  it("makes a new version on a second save after a copy exists, and keeps the old one", async () => {
    await protect(store, author, LOCAL, { sectionOn: true, text: MEMO }, fixedKey);
    const oldCopy = await viewerCopy(omer);
    const oldText = store.secret.get(keys.text(LOCAL, 1));
    const oldSlots = store.plain.get(keys.slots(LOCAL, 1));
    const oldKey = store.secret.get(keys.key(LOCAL, 1));

    const changed = MEMO.replace("Recommendation", "Our recommendation");
    expect(await protect(store, author, LOCAL, { sectionOn: true, text: changed }, fixedKey)).toEqual({ ok: true });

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

describe("tick box per swap spot (#41)", () => {
  const all = () => findSlots(MEMO);

  it("ticks every spot on the first check", async () => {
    const result = await checkText(store, author, LOCAL, { text: MEMO });
    if (!result.ok) throw new Error(result.reason);
    expect(result.slots.every((s) => s.ticked)).toBe(true);
  });

  it("unticking a spot leaves it unticked and the meter is the decoder's for the ticked spots only", async () => {
    const gone = all()[0].id;
    const result = await checkText(store, author, LOCAL, { text: MEMO, excludedSlots: [gone] });
    if (!result.ok) throw new Error(result.reason);
    expect(result.slots).toHaveLength(all().length);
    expect(result.slots.find((s) => s.id === gone)?.ticked).toBe(false);
    expect(result.slots.filter((s) => !s.ticked)).toHaveLength(1);
    const kept = all().filter((s) => s.id !== gone);
    expect(result.meter).toBe(capacity(MEMO, kept, 10).text.meter);
    expect(result.meter).not.toBe(capacity(MEMO, all(), 10).text.meter);
    expect(store.size).toBe(0);
  });

  it("protect leaves unticked spots out of the stored slot list, and copies still trace", async () => {
    const gone = [all()[0].id, all()[3].id];
    expect(await protect(store, author, LOCAL, { sectionOn: true, text: MEMO, excludedSlots: gone }, fixedKey)).toEqual({ ok: true });
    const stored = store.plain.get(keys.slots(LOCAL, 1)) as Slot[];
    expect(stored).toEqual(all().filter((s) => !gone.includes(s.id)));

    const copy = await viewerCopy(omer);
    await viewerCopy(sara);
    const traced = await traceBlock(store, author, LOCAL, { text: copy });
    if (!traced.ok || !traced.result) throw new Error("trace failed");
    expect(traced.result.kind).toBe("named");
    expect(traced.result.rows[0].name).toBe(omer.accountId);
  });

  it("an unticked spot keeps the author's wording in every copy", async () => {
    const spot = all()[0];
    await protect(store, author, LOCAL, { sectionOn: true, text: MEMO, excludedSlots: [spot.id] }, fixedKey);
    const mine = MEMO.slice(spot.start, spot.end);
    const before = MEMO.slice(Math.max(0, spot.start - 20), spot.start);
    for (const who of [omer, sara]) {
      const copy = await viewerCopy(who);
      // Everything before the first spot is untouched, so the author's wording sits at the same place.
      expect(copy.slice(spot.start - before.length, spot.end)).toBe(before + mine);
    }
  });

  it("unticking too many spots shows red with a reason, keeps the list, and protect stores nothing", async () => {
    const every = all().map((s) => s.id);
    const result = await checkText(store, author, LOCAL, { text: MEMO, excludedSlots: every });
    if (!result.ok) throw new Error(result.reason);
    expect(result.level).toBe("refuse");
    expect(result.warning).toEqual(expect.any(String));
    expect(result.slots).toHaveLength(all().length);
    expect(result.slots.every((s) => !s.ticked)).toBe(true);

    expect(await protect(store, author, LOCAL, { sectionOn: true, text: MEMO, excludedSlots: every }, fixedKey)).toEqual({
      ok: false,
      reason: expect.any(String),
    });
    expect(store.size).toBe(0);
  });

  it("ignores spot ids that are not in the text", async () => {
    await protect(store, author, LOCAL, { sectionOn: true, text: MEMO, excludedSlots: [99_999] }, fixedKey);
    expect(store.plain.get(keys.slots(LOCAL, 1))).toEqual(all());
  });

  it("refuses a list it does not understand", async () => {
    for (const bad of ["1,2", [1.5], [{ id: 1 }], null]) {
      expect(await checkText(store, author, LOCAL, { text: MEMO, excludedSlots: bad })).toEqual({
        ok: false,
        reason: expect.any(String),
      });
    }
    expect(await protect(store, author, LOCAL, { sectionOn: true, text: MEMO, excludedSlots: "all" }, fixedKey)).toEqual({
      ok: false,
      reason: expect.any(String),
    });
    expect(store.size).toBe(0);
  });

  it("changing the text starts with last time's unticked spots unticked again", async () => {
    const spot = all()[all().length - 1];
    await protect(store, author, LOCAL, { sectionOn: true, text: MEMO, excludedSlots: [spot.id] }, fixedKey);
    // A change far from that spot.
    const changed = MEMO.replace("Recommendation", "Our recommendation");
    const result = await checkText(store, author, LOCAL, { text: changed });
    if (!result.ok) throw new Error(result.reason);
    const unticked = result.slots.filter((s) => !s.ticked);
    expect(unticked).toHaveLength(1);
    expect(unticked[0].forms[0]).toBe(MEMO.slice(spot.start, spot.end));
    // Once the author sends their own list, it wins.
    const reticked = await checkText(store, author, LOCAL, { text: changed, excludedSlots: [] });
    if (!reticked.ok) throw new Error(reticked.reason);
    expect(reticked.slots.every((s) => s.ticked)).toBe(true);
  });

  it("a version saved before tick boxes, with fewer stored spots, carries nothing over", async () => {
    // As on the real site: version 1 stored by an older decoder that found one spot fewer.
    await protect(store, author, LOCAL, { sectionOn: true, text: MEMO }, fixedKey);
    store.plain.set(keys.slots(LOCAL, 1), all().slice(1));
    const result = await checkText(store, author, LOCAL, { text: MEMO });
    if (!result.ok) throw new Error(result.reason);
    expect(result.slots.every((s) => s.ticked)).toBe(true);
  });

  it("the version meta, in plain storage, holds no part of the author's text", async () => {
    const gone = [all()[0].id, all()[3].id, all()[7].id];
    expect(await protect(store, author, LOCAL, { text: MEMO, excludedSlots: gone }, fixedKey)).toEqual({ ok: true });
    const meta = JSON.stringify(store.plain.get(keys.versionMeta(LOCAL, 1)));
    expect(meta).toContain("untickedHashes");
    // No run of 12 characters from the text appears in the meta.
    for (let i = 0; i + 12 <= MEMO.length; i++) expect(meta).not.toContain(MEMO.slice(i, i + 12));
    // The unticked spots still come back unticked when the text changes.
    const result = await checkText(store, author, LOCAL, { text: MEMO.replace("Recommendation", "Our recommendation") });
    if (!result.ok) throw new Error(result.reason);
    expect(result.slots.filter((s) => !s.ticked).length).toBeGreaterThanOrEqual(2);
  });

  it("a block saved with every spot ticked carries nothing over", async () => {
    await protect(store, author, LOCAL, { sectionOn: true, text: MEMO }, fixedKey);
    const result = await checkText(store, author, LOCAL, { text: MEMO.replace("Recommendation", "Our recommendation") });
    if (!result.ok) throw new Error(result.reason);
    expect(result.slots.every((s) => s.ticked)).toBe(true);
  });
});

describe("getView", () => {
  beforeEach(async () => {
    await protect(store, author, LOCAL, { sectionOn: true, text: MEMO }, fixedKey);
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

  it("returns only the banner and the copy: no original, key or slots", async () => {
    const view = await getView(store, omer, LOCAL);
    expect(Object.keys(view).sort()).toEqual(["banner", "copy", "state"]);
    expect(view).toMatchObject({ state: "viewer", banner: VIEWER_BANNER });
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
    await protect(store, author, LOCAL, { sectionOn: true, text: MEMO }, fixedKey);
    await viewerCopy(omer);
    await viewerCopy(omer);
    await viewerCopy(sara);
    const first = await listViewers(store, LOCAL);
    expect(first.map((v) => `${v.accountId}@${v.version}`).sort()).toEqual([
      `${omer.accountId}@1`,
      `${sara.accountId}@1`,
    ]);

    // A new version: Omer sees it and gets a second entry; the version 1 entries stay unchanged.
    await protect(store, author, LOCAL, { sectionOn: true, text: MEMO.replace("Recommendation", "Our recommendation") }, fixedKey);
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
    await protect(store, author, LOCAL, { sectionOn: true, text: MEMO }, fixedKey);
    await viewerCopy(omer);
    const [before] = await listViewers(store, LOCAL);
    await new Promise((r) => setTimeout(r, 5));
    await viewerCopy(omer);
    const [after] = await listViewers(store, LOCAL);
    expect(after.time).toBe(before.time);
  });

  describe("latest view", () => {
    const start = "2026-12-01T12:00:00.000Z";
    const later = "2026-12-02T13:00:00.000Z";
    const key = keys.viewer(LOCAL, 1, omer.accountId!);
    const identity = { accountId: omer.accountId, version: 1 };

    beforeEach(async () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date(start));
      await protect(store, author, LOCAL, { sectionOn: true, text: MEMO }, fixedKey);
    });
    afterEach(() => {
      vi.useRealTimers();
      vi.restoreAllMocks();
    });

    it("stores only accountId, version and time", async () => {
      await viewerCopy(omer);
      expect(await store.get(key)).toStrictEqual({ ...identity, time: start });
    });

    it("skips writes within 24 hours even across midnight", async () => {
      await viewerCopy(omer);
      const write = vi.spyOn(store, "set");
      vi.setSystemTime(new Date("2026-12-02T11:00:00Z"));
      await viewerCopy(omer);
      expect(write).not.toHaveBeenCalled();
    });

    it("refreshes time after 25 hours", async () => {
      await viewerCopy(omer);
      vi.setSystemTime(new Date(later));
      await viewerCopy(omer);
      expect(await store.get(key)).toStrictEqual({ ...identity, time: later });
    });

    it("shows legacy firstSeen and replaces it on the next eligible view", async () => {
      await store.set(key, { ...identity, firstSeen: start });
      vi.setSystemTime(new Date(later));
      expect(await getOverview(store, author, LOCAL)).toMatchObject({
        ok: true, viewers: [{ ...identity, lastSeen: formatVersionDate(start) }],
      });
      await viewerCopy(omer);
      expect(await store.get(key)).toStrictEqual({ ...identity, time: later });
    });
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
    expect(await protect(store, author, LOCAL, { sectionOn: true, text: MEMO }, fixedKey)).toEqual({ ok: true });
    expect((store.plain.get(keys.record(LOCAL)) as BlockRecord).currentVersion).toBe(1);
  });

  it("shows other viewers nothing", async () => {
    expect(await getView(store, omer, LOCAL)).toEqual({ state: "unavailable" });
  });
});

describe("traceBlock", () => {
  const UNRELATED = [
    "The garden committee met on Tuesday to plan the spring planting.",
    "Volunteers agreed to bring their own tools and gloves to each session.",
    "The tomatoes will go along the south wall, where the sun is strongest.",
    "Beans and peas will share the long bed near the shed, as they did last year.",
    "Anyone who wants a plot of their own should write to the secretary before April.",
    "The water butt by the gate leaks, and two members offered to fix it next week.",
    "Tea and cake will be served after the work, weather permitting.",
  ].join(" ");

  beforeEach(async () => {
    await protect(store, author, LOCAL, { sectionOn: true, text: MEMO }, fixedKey);
  });

  it("names the right viewer from their copy", async () => {
    const omerCopy = await viewerCopy(omer);
    const saraCopy = await viewerCopy(sara);
    for (const [copy, who] of [[omerCopy, omer], [saraCopy, sara]] as const) {
      const response = await traceBlock(store, author, LOCAL, { text: copy });
      expect(response.ok).toBe(true);
      if (!response.ok || !response.result) throw new Error("expected a result");
      expect(response.result.kind).toBe("named");
      expect(response.result.verdict).toContain(who.accountId!);
      expect(response.result.rows[0].name).toBe(who.accountId);
      expect(response.result.disclaimer).toBe("Evidence, not proof.");
    }
  });

  it("does not name anyone for an unrelated text", async () => {
    await viewerCopy(omer);
    await viewerCopy(sara);
    const response = await traceBlock(store, author, LOCAL, { text: UNRELATED });
    expect(response.ok).toBe(true);
    if (!response.ok) return;
    expect(response.result?.kind ?? "inconclusive").not.toBe("named");
  });

  it("does not name a viewer for the author's own original", async () => {
    await viewerCopy(omer);
    await viewerCopy(sara);
    const response = await traceBlock(store, author, LOCAL, { text: MEMO });
    if (!response.ok || !response.result) throw new Error("expected a result");
    expect(response.result.kind).not.toBe("named");
  });

  it("never returns the original, the key or the slots", async () => {
    const copy = await viewerCopy(omer);
    const response = await traceBlock(store, author, LOCAL, { text: copy });
    const json = JSON.stringify(response);
    const key64 = store.secret.get(keys.key(LOCAL, 1)) as string;
    expect(json).not.toContain(key64);
    expect(json).not.toContain(MEMO.slice(0, 200));
    expect(json).not.toContain("Alder Components");
    expect(json).not.toContain('"forms"');
    expect(json).not.toContain('"start"');
  });

  it("checks every version and shows the strongest verdict: an old copy names its viewer", async () => {
    const oldCopy = await viewerCopy(omer);
    await protect(store, author, LOCAL, { sectionOn: true, text: MEMO.replace("Recommendation", "Our recommendation") }, fixedKey);
    await viewerCopy(sara);
    const response = await traceBlock(store, author, LOCAL, { text: oldCopy });
    if (!response.ok || !response.result) throw new Error("expected a result");
    expect(response.result.version).toBe(1);
    expect(response.result.kind).toBe("named");
    expect(response.result.verdict).toContain(omer.accountId!);
  });

  it("saves the trace with ids only: trace id, time, candidate ids, and the pasted text as a secret", async () => {
    await viewerCopy(omer);
    const copy = await viewerCopy(sara);
    const response = await traceBlock(store, author, LOCAL, { text: copy });
    if (!response.ok) throw new Error("expected ok");
    const saved = await store.listByPrefix<SavedTrace>(keys.tracesPrefix(LOCAL));
    expect(saved).toHaveLength(1);
    const entry = saved[0].value;
    expect(Object.keys(entry).sort()).toEqual(["candidates", "time", "traceId"]);
    expect(entry.traceId).toBe(response.traceId);
    expect(entry.candidates).toEqual([{ version: 1, ids: expect.arrayContaining([`acct:${omer.accountId}`, `acct:${sara.accountId}`]) }]);
    expect(entry.candidates[0].ids).toHaveLength(2);
    expect(store.secret.get(keys.tracePasted(LOCAL, response.traceId))).toBe(copy);
    expect(JSON.stringify(entry)).not.toContain("Evidence");
  });

  it("says which version matched, with the date it was saved", async () => {
    const copy = await viewerCopy(omer);
    const response = await traceBlock(store, author, LOCAL, { text: copy });
    if (!response.ok || !response.result) throw new Error("expected a result");
    expect(response.result.version).toBe(1);
    expect(response.result.versionSaved).toMatch(/^\d{1,2} [A-Z][a-z]{2} \d{4}, \d{2}:\d{2} UTC$/);
  });

  it("says so when no copy has been shown yet", async () => {
    const response = await traceBlock(store, author, LOCAL, { text: MEMO });
    expect(response).toMatchObject({ ok: true, result: null, message: expect.stringContaining("No copies") });
  });

  it("refuses anyone but the author", async () => {
    const copy = await viewerCopy(omer);
    expect(await traceBlock(store, omer, LOCAL, { text: copy })).toEqual({ ok: false, reason: expect.any(String) });
    expect(await traceBlock(store, anon, LOCAL, { text: copy })).toEqual({ ok: false, reason: expect.any(String) });
    expect(await traceBlock(store, { ...author, pageId: "page-2" }, LOCAL, { text: copy })).toEqual({
      ok: false,
      reason: expect.any(String),
    });
    expect(await store.listByPrefix(keys.tracesPrefix(LOCAL))).toEqual([]);
  });

  it("refuses an empty paste", async () => {
    expect(await traceBlock(store, author, LOCAL, { text: "  " })).toEqual({ ok: false, reason: expect.any(String) });
  });
});

describe("label copies", () => {
  beforeEach(async () => {
    await protect(store, author, LOCAL, { sectionOn: true, text: MEMO }, fixedKey);
  });

  async function labelCopy(label: string): Promise<string> {
    const response = await issueLabel(store, author, LOCAL, { label });
    if (!response.ok) throw new Error(response.reason);
    return response.copy;
  }

  it("gives the author a reworded copy for a label and stores the label for the current version", async () => {
    const response = await issueLabel(store, author, LOCAL, { label: "  Board   pack " });
    expect(response).toMatchObject({ ok: true, label: "Board pack", version: 1, reissued: false, timesIssued: 1 });
    if (!response.ok) return;
    expect(response.copy).not.toBe(MEMO);
    const labels = await listLabels(store, LOCAL, 1);
    expect(labels).toEqual([
      { labelId: "label:board pack", label: "Board pack", version: 1, issues: [{ time: expect.any(String), byAccountId: author.accountId }] },
    ]);
  });

  it("gives the same copy for the same label, ignoring case and spacing, and logs a re-issue", async () => {
    const first = await labelCopy("Board pack");
    const again = await issueLabel(store, author, LOCAL, { label: "board   PACK" });
    expect(again).toMatchObject({ ok: true, label: "Board pack", reissued: true, timesIssued: 2, copy: first });
    const labels = await listLabels(store, LOCAL, 1);
    expect(labels).toHaveLength(1);
    expect(labels[0].issues).toHaveLength(2);
  });

  it("gives different labels different copies", async () => {
    expect(await labelCopy("Board pack")).not.toBe(await labelCopy("Investor deck"));
  });

  it("traces a label copy to that label, named as typed", async () => {
    await viewerCopy(omer);
    await viewerCopy(sara);
    const copy = await labelCopy("Board pack");
    await labelCopy("Investor deck");
    const response = await traceBlock(store, author, LOCAL, { text: copy });
    if (!response.ok || !response.result) throw new Error("expected a result");
    expect(response.result.kind).toBe("named");
    expect(response.result.verdict).toContain("Board pack");
    expect(response.result.rows[0].name).toBe("Board pack");
    const saved = await store.listByPrefix<SavedTrace>(keys.tracesPrefix(LOCAL));
    expect(saved[0].value.candidates[0].ids.sort()).toEqual(
      ["label:board pack", "label:investor deck", `acct:${omer.accountId}`, `acct:${sara.accountId}`].sort(),
    );
  });

  it("tells labels and viewers apart, even when a label is typed like an account id", async () => {
    const omerCopy = await viewerCopy(omer);
    const lookalike = await labelCopy(omer.accountId!);
    expect(lookalike).not.toBe(omerCopy);

    const fromLabel = await traceBlock(store, author, LOCAL, { text: lookalike });
    const fromViewer = await traceBlock(store, author, LOCAL, { text: omerCopy });
    if (!fromLabel.ok || !fromLabel.result || !fromViewer.ok || !fromViewer.result) throw new Error("expected results");
    expect(fromLabel.result.kind).toBe("named");
    expect(fromViewer.result.kind).toBe("named");
    // Both rows carry the same text as a name, so check which copy each verdict named through the stored ids.
    const ids = (await store.listByPrefix<SavedTrace>(keys.tracesPrefix(LOCAL))).map((e) => e.value.candidates[0].ids.sort());
    expect(ids[0]).toEqual(["acct:712020:omer-1111", "label:712020:omer-1111"]);
    // The label's copy is the label's codeword, not Omer's.
    const key = new Uint8Array(Buffer.from(store.secret.get(keys.key(LOCAL, 1)) as string, "base64"));
    const named = (pasted: string) =>
      trace(MEMO, store.plain.get(keys.slots(LOCAL, 1)) as Slot[], pasted, key, blockVersionId(LOCAL, 1), [
        { id: `acct:${omer.accountId}`, name: "viewer" },
        { id: `label:${omer.accountId!.toLowerCase()}`, name: "label" },
      ]).named;
    expect(named(lookalike)).toBe(`label:${omer.accountId}`);
    expect(named(omerCopy)).toBe(`acct:${omer.accountId}`);
  });

  it("issues labels for the current version, and an old version's label still traces", async () => {
    const oldCopy = await labelCopy("Board pack");
    await protect(store, author, LOCAL, { sectionOn: true, text: MEMO.replace("Recommendation", "Our recommendation") }, fixedKey);
    const newCopy = await labelCopy("Board pack");
    expect(newCopy).not.toBe(oldCopy);
    expect(await listLabels(store, LOCAL, 1)).toHaveLength(1);
    expect(await listLabels(store, LOCAL, 2)).toHaveLength(1);

    const response = await traceBlock(store, author, LOCAL, { text: oldCopy });
    if (!response.ok || !response.result) throw new Error("expected a result");
    expect(response.result.kind).toBe("named");
    expect(response.result.version).toBe(1);
    expect(response.result.verdict).toContain("Board pack");
  });

  it("never returns the original, the key or the slots", async () => {
    const response = await issueLabel(store, author, LOCAL, { label: "Board pack" });
    expect(Object.keys(response).sort()).toEqual(["copy", "label", "notice", "ok", "reissued", "timesIssued", "version"]);
    const json = JSON.stringify(response);
    expect(json).not.toContain(store.secret.get(keys.key(LOCAL, 1)) as string);
    expect(json).not.toContain(MEMO.slice(0, 200));
    expect(json).not.toContain('"forms"');
  });

  it("refuses anyone but the author, and an empty or too long label", async () => {
    await viewerCopy(omer);
    expect(await issueLabel(store, omer, LOCAL, { label: "Board pack" })).toEqual({ ok: false, reason: expect.any(String) });
    expect(await issueLabel(store, anon, LOCAL, { label: "Board pack" })).toEqual({ ok: false, reason: expect.any(String) });
    expect(await issueLabel(store, author, LOCAL, { label: "   " })).toEqual({ ok: false, reason: expect.any(String) });
    expect(await issueLabel(store, author, LOCAL, { label: "x".repeat(101) })).toEqual({ ok: false, reason: expect.any(String) });
    expect(await listLabels(store, LOCAL, 1)).toEqual([]);
  });

  it("leaves an existing label alone and logs no re-issue when a request is refused", async () => {
    await viewerCopy(omer);
    await labelCopy("Board pack");
    const before = await listLabels(store, LOCAL, 1);

    expect(await issueLabel(store, omer, LOCAL, { label: "Board pack" })).toEqual({ ok: false, reason: expect.any(String) });
    expect(await issueLabel(store, anon, LOCAL, { label: "board PACK" })).toEqual({ ok: false, reason: expect.any(String) });
    expect(await issueLabel(store, { ...author, pageId: "page-2" }, LOCAL, { label: "Board pack" })).toEqual({
      ok: false,
      reason: expect.any(String),
    });

    expect(await listLabels(store, LOCAL, 1)).toEqual(before);
    expect(before[0].issues).toHaveLength(1);
  });

  it("keeps no block text in label entries", async () => {
    await labelCopy("Board pack");
    const entries = await store.listByPrefix<LabelEntry>(`block:${LOCAL}:labels:`);
    expect(JSON.stringify(entries)).not.toContain("Alder");
  });
});

describe("formatVersionDate", () => {
  it("writes a short UTC date", () => {
    expect(formatVersionDate("2026-12-14T09:05:00.000Z")).toBe("14 Dec 2026, 09:05 UTC");
  });
});

describe("meterColour", () => {
  it("is green when capacity is ok and copies are within the expected audience", () => {
    expect(meterColour("ok", 10, 10)).toEqual({ colour: "green", overAudience: false });
  });
  it("is amber when capacity warns", () => {
    expect(meterColour("warn", 1, 10).colour).toBe("amber");
  });
  it("is amber when issued copies pass the expected audience", () => {
    expect(meterColour("ok", 11, 10)).toEqual({ colour: "amber", overAudience: true });
  });
  it("is red on refuse, whatever the count", () => {
    expect(meterColour("refuse", 0, 10).colour).toBe("red");
    expect(meterColour("refuse", 50, 10).colour).toBe("red");
  });
});

describe("getOverview", () => {
  async function overview(ctx: CallerContext = author) {
    const o = await getOverview(store, ctx, LOCAL);
    if (!o.ok) throw new Error(o.reason);
    return o;
  }

  it("lists every label of the current version with how many times it was handed out", async () => {
    await protect(store, author, LOCAL, { sectionOn: true, text: MEMO }, fixedKey);
    await issueLabel(store, author, LOCAL, { label: "Board pack" });
    await issueLabel(store, author, LOCAL, { label: "board  PACK" });
    await issueLabel(store, author, LOCAL, { label: "pack" });
    const o = await overview();
    expect(o.labels.map((l) => [l.label, l.timesIssued])).toEqual([
      ["Board pack", 2],
      ["pack", 1],
    ]);
    expect(o.labels[0].firstIssued).toMatch(/UTC$/);
  });

  it("lists every logged viewer with the version they saw, old versions included", async () => {
    await protect(store, author, LOCAL, { sectionOn: true, text: MEMO }, fixedKey);
    await viewerCopy(omer);
    await protect(store, author, LOCAL, { sectionOn: true, text: MEMO.replace("Recommendation", "Our recommendation") }, fixedKey);
    await viewerCopy(sara);
    await viewerCopy(omer);
    const o = await overview();
    expect(o.version).toBe(2);
    expect(o.viewers.map((v) => `${v.accountId}@${v.version}`).sort()).toEqual(
      [`${omer.accountId}@1`, `${omer.accountId}@2`, `${sara.accountId}@2`].sort(),
    );
    // Issued counts the current version only: Omer and Sara on version 2.
    expect(o.issued).toBe(2);
  });

  it("shows only labels of the current version", async () => {
    await protect(store, author, LOCAL, { sectionOn: true, text: MEMO }, fixedKey);
    await issueLabel(store, author, LOCAL, { label: "Board pack" });
    await protect(store, author, LOCAL, { sectionOn: true, text: MEMO.replace("Recommendation", "Our recommendation") }, fixedKey);
    expect((await overview()).labels).toEqual([]);
  });

  it("shows capacity's meter string for the larger of issued copies and expected readers, green when all is well", async () => {
    await protect(store, author, LOCAL, { sectionOn: true, text: MEMO, expectedAudience: "10" }, fixedKey);
    await viewerCopy(omer);
    const o = await overview();
    const slots = store.plain.get(keys.slots(LOCAL, 1)) as Slot[];
    expect(o.meter).toEqual({ colour: "green", text: capacity(MEMO, slots, 10).text.meter, reason: null });
    expect(o.expectedAudience).toBe(10);
  });

  it("turns amber, with a reason, when issued copies pass the expected audience", async () => {
    await protect(store, author, LOCAL, { sectionOn: true, text: MEMO, expectedAudience: "1" }, fixedKey);
    await viewerCopy(omer);
    await issueLabel(store, author, LOCAL, { label: "Board pack" });
    const o = await overview();
    const slots = store.plain.get(keys.slots(LOCAL, 1)) as Slot[];
    expect(o.issued).toBe(2);
    expect(o.meter.colour).toBe("amber");
    expect(o.meter.text).toBe(capacity(MEMO, slots, 2).text.meter);
    expect(o.meter.reason).toContain("more than the 1 readers expected");
  });

  it("turns red with capacity's reason when the stored version would be refused", async () => {
    await protect(store, author, LOCAL, { sectionOn: true, text: MEMO }, fixedKey);
    // A version that capacity refuses, stored by hand: protect never stores one.
    const short = "The test launch date is the fourth of March, and the budget is around two million rupees.";
    store.secret.set(keys.text(LOCAL, 1), short);
    store.plain.set(keys.slots(LOCAL, 1), findSlots(short));
    const o = await overview();
    expect(o.meter.colour).toBe("red");
    expect(o.meter.reason).toBe(capacity(short, findSlots(short), 10).refused);
  });

  it("never returns the original, the key or the slots", async () => {
    await protect(store, author, LOCAL, { sectionOn: true, text: MEMO }, fixedKey);
    await viewerCopy(omer);
    await issueLabel(store, author, LOCAL, { label: "Board pack" });
    const json = JSON.stringify(await getOverview(store, author, LOCAL));
    expect(json).not.toContain(store.secret.get(keys.key(LOCAL, 1)) as string);
    expect(json).not.toContain(MEMO.slice(0, 200));
    expect(json).not.toContain("Alder");
    expect(json).not.toContain('"forms"');
  });

  it("refuses anyone but the author", async () => {
    await protect(store, author, LOCAL, { sectionOn: true, text: MEMO }, fixedKey);
    await viewerCopy(omer);
    expect(await getOverview(store, omer, LOCAL)).toEqual({ ok: false, reason: expect.any(String) });
    expect(await getOverview(store, anon, LOCAL)).toEqual({ ok: false, reason: expect.any(String) });
    expect(await getOverview(store, { ...author, pageId: "page-2" }, LOCAL)).toEqual({ ok: false, reason: expect.any(String) });
  });
});

describe("viewer banner (#44)", () => {
  beforeEach(async () => {
    await protect(store, author, LOCAL, { sectionOn: true, text: MEMO }, fixedKey);
  });

  it("uses the exact agreed words", () => {
    expect(VIEWER_BANNER).toBe(
      "This copy is marked for you. Each reader sees slightly different wording, and this app records that your account viewed this version so a leak can be traced.",
    );
  });

  it("comes with every viewer's copy, every time, for every viewer and every version", async () => {
    for (const ctx of [omer, sara, omer]) {
      expect(await getView(store, ctx, LOCAL)).toMatchObject({ state: "viewer", banner: VIEWER_BANNER });
    }
    await protect(store, author, LOCAL, { sectionOn: true, text: MEMO.replace("Recommendation", "Our recommendation") }, fixedKey);
    expect(await getView(store, omer, LOCAL)).toMatchObject({ state: "viewer", banner: VIEWER_BANNER });
  });

  it("sits outside the marked text", async () => {
    const copy = await viewerCopy(omer);
    expect(copy).not.toContain("marked for you");
    expect(copy).not.toContain(VIEWER_BANNER);
  });

  it("is not shown to the author on their own view of the original", async () => {
    const view = await getView(store, author, LOCAL);
    expect(view).toEqual({ state: "author", original: MEMO });
    expect(JSON.stringify(view)).not.toContain("marked for you");
  });

  it("is never shown without a copy: no banner when no copy can be made", async () => {
    store.secret.delete(keys.key(LOCAL, 1));
    expect(await getView(store, omer, LOCAL)).toEqual({ state: "unavailable" });
    expect(await getView(store, anon, LOCAL)).toEqual({ state: "anonymous" });
  });
});

describe("label copy for the Copy button (#42)", () => {
  beforeEach(async () => {
    await protect(store, author, LOCAL, { sectionOn: true, text: MEMO }, fixedKey);
  });

  it("returns the notice apart from the marked text, which never contains it", async () => {
    const response = await issueLabel(store, author, LOCAL, { label: "Board member 3" });
    if (!response.ok) throw new Error(response.reason);
    expect(response.notice).toBe(LABEL_NOTICE);
    expect(LABEL_NOTICE).toBe("This copy is individually marked for its recipient");
    expect(response.copy).not.toContain("individually marked");
  });

  it("copies only the marked text: what the Copy button copies traces to the label", async () => {
    const written: string[] = [];
    const response = await issueLabel(store, author, LOCAL, { label: "Board member 3" });
    if (!response.ok) throw new Error(response.reason);
    await copyToClipboard(response.copy, { writeText: async (t) => void written.push(t) });
    expect(written).toEqual([response.copy]);
    const traced = await traceBlock(store, author, LOCAL, { text: written[0] });
    if (!traced.ok || !traced.result) throw new Error("expected a result");
    expect(traced.result.kind).toBe("named");
    expect(traced.result.verdict).toContain("Board member 3");
  });

  it('treats "Board member 3" and " board  member 3 " as the same candidate', async () => {
    const a = await issueLabel(store, author, LOCAL, { label: "Board member 3" });
    const b = await issueLabel(store, author, LOCAL, { label: " board  member 3 " });
    if (!a.ok || !b.ok) throw new Error("expected ok");
    expect(b).toMatchObject({ reissued: true, copy: a.copy, label: "Board member 3" });
    expect(await listLabels(store, LOCAL, 1)).toHaveLength(1);
  });
});

describe("trace with the decoder at da12aa5", () => {
  it("says the author's own original is the original, and names nobody", async () => {
    await protect(store, author, LOCAL, { sectionOn: true, text: MEMO }, fixedKey);
    await viewerCopy(omer);
    await viewerCopy(sara);
    const response = await traceBlock(store, author, LOCAL, { text: MEMO });
    if (!response.ok || !response.result) throw new Error("expected a result");
    expect(response.result.kind).toBe("original");
    expect(response.result.verdict).toBe(ORIGINAL_VERDICT);
    expect(response.result.rows).toEqual([]);
    expect(response.result.version).toBe(1);
  });

  it("ranks named above original: a viewer's copy of version 2 is named even though version 1 exists", async () => {
    await protect(store, author, LOCAL, { sectionOn: true, text: MEMO }, fixedKey);
    await viewerCopy(omer);
    await protect(store, author, LOCAL, { sectionOn: true, text: MEMO.replace("Recommendation", "Our recommendation") }, fixedKey);
    const saraCopy = await viewerCopy(sara);
    const response = await traceBlock(store, author, LOCAL, { text: saraCopy });
    if (!response.ok || !response.result) throw new Error("expected a result");
    expect(response.result.kind).toBe("named");
    expect(response.result.version).toBe(2);
  });

  it("ranks original above a weaker verdict from another version", async () => {
    await protect(store, author, LOCAL, { sectionOn: true, text: MEMO }, fixedKey);
    await viewerCopy(omer);
    await protect(store, author, LOCAL, { sectionOn: true, text: MEMO.replace("Recommendation", "Our recommendation") }, fixedKey);
    await viewerCopy(sara);
    // Version 1's original: version 1 says "original"; version 2 cannot name anyone from it.
    const response = await traceBlock(store, author, LOCAL, { text: MEMO });
    if (!response.ok || !response.result) throw new Error("expected a result");
    expect(response.result.kind).toBe("original");
  });

  it("passes trace the same candidate count as the meter", async () => {
    // 50 expected readers, 1 copy out: the meter and trace both count 50 candidates.
    await protect(store, author, LOCAL, { sectionOn: true, text: MEMO, expectedAudience: "50" }, fixedKey);
    const copy = await viewerCopy(omer);
    const pasted = copy.split("\n").slice(0, 8).join("\n"); // a short leak, so more text is needed
    const response = await traceBlock(store, author, LOCAL, { text: pasted });
    if (!response.ok || !response.result) throw new Error("expected a result");

    const slots = store.plain.get(keys.slots(LOCAL, 1)) as Slot[];
    const key = new Uint8Array(Buffer.from(store.secret.get(keys.key(LOCAL, 1)) as string, "base64"));
    const run = (candidateCount?: number) =>
      trace(MEMO, slots, pasted, key, blockVersionId(LOCAL, 1), [{ id: `acct:${omer.accountId}`, name: omer.accountId! }], {
        candidateCount,
      }).text.moreText;
    expect(response.result.moreText).toBe(run(50));
    expect(run(50)).not.toBe(run(undefined));
  });

  it("counts candidates as the larger of copies out and expected readers", () => {
    expect(meterCandidateCount(3, 10)).toBe(10);
    expect(meterCandidateCount(12, 10)).toBe(12);
  });

  it("renders and traces from the stored slot list as is, even when findSlots would now find more", async () => {
    // Like a block protected with the older decoder (55 spots): the stored list is shorter than findSlots gives today.
    await protect(store, author, LOCAL, { sectionOn: true, text: MEMO }, fixedKey);
    const stored = store.plain.get(keys.slots(LOCAL, 1)) as Slot[];
    store.plain.set(keys.slots(LOCAL, 1), stored.slice(0, -1));
    const copy = await viewerCopy(omer);
    const response = await traceBlock(store, author, LOCAL, { text: copy });
    if (!response.ok || !response.result) throw new Error("expected a result");
    expect(response.result.kind).toBe("named");
  });
});

describe("traceForScreen, the trace screen's resolver (#46)", () => {
  beforeEach(async () => {
    await protect(store, author, LOCAL, { sectionOn: true, text: MEMO }, fixedKey);
  });

  it("returns the decoder's result, the copies compared by account ID or label, and the paste's length", async () => {
    const omerCopy = await viewerCopy(omer);
    await viewerCopy(sara);
    expect(await issueLabel(store, author, LOCAL, { label: "Board pack" })).toMatchObject({ ok: true });
    const response = await traceForScreen(store, author, LOCAL, { pasted: omerCopy });
    if ("error" in response) throw new Error(response.error);
    expect(Object.keys(response).sort()).toEqual(["copies", "pastedCharacters", "result"]);
    expect(response.result.verdict).toBe("named");
    expect(response.result.candidates[0].name).toBe(omer.accountId);
    expect(response.result.text.disclaimer).toBe("Evidence, not proof.");
    expect([...response.copies].sort()).toEqual([omer.accountId, sara.accountId, "Board pack"].sort());
    expect(response.pastedCharacters).toBeGreaterThan(0);
    expect(response.pastedCharacters).toBeLessThanOrEqual(omerCopy.length);
  });

  it("gives the same verdict as the Trace tab and saves the trace the same way", async () => {
    const saraCopy = await viewerCopy(sara);
    await viewerCopy(omer);
    const screen = await traceForScreen(store, author, LOCAL, { pasted: saraCopy });
    const tab = await traceBlock(store, author, LOCAL, { text: saraCopy });
    if ("error" in screen || !tab.ok || !tab.result) throw new Error("expected results");
    expect(screen.result.text.verdict).toBe(tab.result.verdict);
    expect(await store.listByPrefix(keys.tracesPrefix(LOCAL))).toHaveLength(2);
  });

  it("never returns the original, the key or the slots", async () => {
    const copy = await viewerCopy(omer);
    const json = JSON.stringify(await traceForScreen(store, author, LOCAL, { pasted: copy }));
    const key64 = store.secret.get(keys.key(LOCAL, 1)) as string;
    expect(json).not.toContain(key64);
    expect(json).not.toContain(MEMO.slice(0, 200));
    expect(json).not.toContain("Alder Components");
    expect(json).not.toContain('"forms"');
    expect(json).not.toContain('"start"');
  });

  it("when a paste matches no version, shows the newest version's copies, not the oldest's", async () => {
    // Version 1: a viewer and a label. Version 2: only a new label, as on the test site ("Frame test").
    await viewerCopy(omer);
    expect(await issueLabel(store, author, LOCAL, { label: "Board pack" })).toMatchObject({ ok: true });
    await protect(store, author, LOCAL, { sectionOn: true, text: MEMO.replace("Recommendation", "Our recommendation") }, fixedKey);
    expect(await issueLabel(store, author, LOCAL, { label: "Frame test" })).toMatchObject({ ok: true });

    const unrelated = "A sentence that appears in no version of this section at all.";
    const screen = await traceForScreen(store, author, LOCAL, { pasted: unrelated });
    if ("error" in screen) throw new Error(screen.error);
    expect(screen.result.verdict).toBe("inconclusive");
    expect(screen.copies).toEqual(["Frame test"]);

    // The Trace tab picks the same version.
    const tab = await traceBlock(store, author, LOCAL, { text: unrelated });
    if (!tab.ok || !tab.result) throw new Error("expected a result");
    expect(tab.result.version).toBe(2);
  });

  it("answers { error } for anyone but the author, an empty paste, or nothing to trace against", async () => {
    expect(await traceForScreen(store, author, LOCAL, { pasted: MEMO })).toEqual({ error: expect.stringContaining("No copies") });
    const copy = await viewerCopy(omer);
    expect(await traceForScreen(store, omer, LOCAL, { pasted: copy })).toEqual({ error: "Only the author can trace this section." });
    expect(await traceForScreen(store, anon, LOCAL, { pasted: copy })).toEqual({ error: expect.any(String) });
    expect(await traceForScreen(store, author, undefined, { pasted: copy })).toEqual({ error: expect.any(String) });
    expect(await traceForScreen(store, author, LOCAL, { pasted: "  " })).toEqual({ error: expect.any(String) });
    expect(await traceForScreen(store, author, LOCAL, { text: copy })).toEqual({ error: expect.any(String) });
  });
});
