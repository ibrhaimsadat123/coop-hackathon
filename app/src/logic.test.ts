import { describe, expect, it } from "vitest";
import {
  DEFAULT_EXPECTED_AUDIENCE,
  MAX_TEXT_LENGTH,
  decideRole,
  decideSave,
  parseExpectedAudience,
  validateText,
} from "./logic";

const block = {
  pageId: "page-1",
  authorAccountId: "author-aaaa",
  currentVersion: 1,
  expectedAudience: 10,
  createdAt: "2026-12-13T00:00:00.000Z",
};

describe("decideRole", () => {
  it("refuses anonymous viewers", () => {
    expect(decideRole(block, { accountId: undefined, pageId: "page-1" })).toBe("anonymous");
  });

  it("refuses anonymous viewers even when no block exists", () => {
    expect(decideRole(undefined, { accountId: undefined, pageId: "page-1" })).toBe("anonymous");
  });

  it("offers to protect a section when no block exists", () => {
    expect(decideRole(undefined, { accountId: "bob-1234", pageId: "page-1" })).toBe("empty");
  });

  it("refuses when the block belongs to another page", () => {
    expect(decideRole(block, { accountId: "author-aaaa", pageId: "page-2" })).toBe("wrong-page");
  });

  it("refuses when the page id is missing from the context", () => {
    expect(decideRole(block, { accountId: "author-aaaa", pageId: undefined })).toBe("wrong-page");
  });

  it("knows the author", () => {
    expect(decideRole(block, { accountId: "author-aaaa", pageId: "page-1" })).toBe("author");
  });

  it("treats anyone else as a viewer", () => {
    expect(decideRole(block, { accountId: "bob-1234", pageId: "page-1" })).toBe("viewer");
  });

  it("lets the author of a block without a version protect it again, and shows others nothing", () => {
    const old = { ...block, currentVersion: undefined };
    expect(decideRole(old, { accountId: "author-aaaa", pageId: "page-1" })).toBe("empty");
    expect(decideRole(old, { accountId: "bob-1234", pageId: "page-1" })).toBe("unavailable");
  });
});

describe("validateText", () => {
  it("refuses empty text", () => {
    expect(validateText("")).toEqual({ ok: false, reason: expect.any(String) });
  });

  it("refuses text that is only spaces", () => {
    expect(validateText("   \n ")).toEqual({ ok: false, reason: expect.any(String) });
  });

  it("refuses text that is not a string", () => {
    expect(validateText(42)).toEqual({ ok: false, reason: expect.any(String) });
  });

  it("accepts text at the limit", () => {
    expect(validateText("a".repeat(MAX_TEXT_LENGTH))).toEqual({ ok: true });
  });

  it("refuses text over the limit", () => {
    expect(validateText("a".repeat(MAX_TEXT_LENGTH + 1))).toEqual({ ok: false, reason: expect.any(String) });
  });

  it("sets the limit at 20,000 characters, enough for the two-page demo", () => {
    expect(MAX_TEXT_LENGTH).toBe(20_000);
  });
});

describe("parseExpectedAudience", () => {
  it("defaults to 10", () => {
    expect(DEFAULT_EXPECTED_AUDIENCE).toBe(10);
    expect(parseExpectedAudience(undefined)).toEqual({ ok: true, value: 10 });
    expect(parseExpectedAudience("")).toEqual({ ok: true, value: 10 });
  });

  it("accepts whole numbers as numbers or strings", () => {
    expect(parseExpectedAudience(25)).toEqual({ ok: true, value: 25 });
    expect(parseExpectedAudience(" 25 ")).toEqual({ ok: true, value: 25 });
  });

  it.each([0, -1, 2.5, "abc", "1e9", true, {}])("refuses %j", (value) => {
    expect(parseExpectedAudience(value)).toEqual({ ok: false, reason: expect.any(String) });
  });
});

describe("decideSave", () => {
  it("refuses anonymous callers", () => {
    expect(decideSave(undefined, { accountId: undefined, pageId: "page-1" })).toEqual({ ok: false, reason: expect.any(String) });
  });

  it("refuses when the page id is missing", () => {
    expect(decideSave(undefined, { accountId: "bob-1234", pageId: undefined })).toEqual({ ok: false, reason: expect.any(String) });
  });

  it("lets the first signed-in caller save into an empty block", () => {
    expect(decideSave(undefined, { accountId: "bob-1234", pageId: "page-1" })).toEqual({ ok: true });
  });

  it("refuses a caller who is not the author", () => {
    expect(decideSave(block, { accountId: "bob-1234", pageId: "page-1" })).toEqual({ ok: false, reason: expect.any(String) });
  });

  it("refuses the author on another page", () => {
    expect(decideSave(block, { accountId: "author-aaaa", pageId: "page-2" })).toEqual({ ok: false, reason: expect.any(String) });
  });

  it("lets the author save again on the same page", () => {
    expect(decideSave(block, { accountId: "author-aaaa", pageId: "page-1" })).toEqual({ ok: true });
  });
});

it("prevents a signed-in viewer from taking over after the author leaves", () => {
  const departed = { ...block, authorAccountId: "", authorLeft: true };
  expect(decideRole(departed, { accountId: "", pageId: block.pageId })).toBe("anonymous");
  expect(decideSave(departed, { accountId: "reader", pageId: block.pageId })).toEqual({
    ok: false, reason: "The author of this section has left, so nobody can change or trace it yet.",
  });
});
