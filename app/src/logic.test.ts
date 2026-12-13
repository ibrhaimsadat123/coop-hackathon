import { describe, expect, it } from "vitest";
import { decideSave, decideView, renderPlaceholder, validateText, MAX_TEXT_LENGTH } from "./logic";

const block = {
  pageId: "page-1",
  authorAccountId: "author-aaaa",
  blockVersionId: "v1",
  createdAt: "2026-12-13T00:00:00.000Z",
};

describe("decideView", () => {
  it("refuses anonymous viewers", () => {
    expect(decideView(block, "secret", { accountId: undefined, pageId: "page-1" })).toEqual({
      state: "anonymous",
    });
  });

  it("refuses anonymous viewers even when no block exists", () => {
    expect(decideView(undefined, undefined, { accountId: undefined, pageId: "page-1" })).toEqual({
      state: "anonymous",
    });
  });

  it("offers to protect a section when no block exists", () => {
    expect(decideView(undefined, undefined, { accountId: "bob-1234", pageId: "page-1" })).toEqual({
      state: "empty",
    });
  });

  it("refuses when the block belongs to another page", () => {
    expect(decideView(block, "secret", { accountId: "author-aaaa", pageId: "page-2" })).toEqual({
      state: "wrong-page",
    });
  });

  it("refuses when the page id is missing from the context", () => {
    expect(decideView(block, "secret", { accountId: "author-aaaa", pageId: undefined })).toEqual({
      state: "wrong-page",
    });
  });

  it("shows the author the original", () => {
    expect(decideView(block, "secret", { accountId: "author-aaaa", pageId: "page-1" })).toEqual({
      state: "author",
      original: "secret",
    });
  });

  it("shows any other viewer only their own copy", () => {
    const view = decideView(block, "secret", { accountId: "bob-1234", pageId: "page-1" });
    expect(view).toEqual({ state: "viewer", copy: renderPlaceholder("secret", "bob-1234") });
    expect(view).not.toHaveProperty("original");
  });
});

describe("renderPlaceholder", () => {
  it("adds the last 4 characters of the account id", () => {
    expect(renderPlaceholder("hello", "abcdef")).toBe("hello [cdef]");
  });

  it("gives different copies to two real-style ids that share the 712020: prefix", () => {
    const a = "712020:3f1c9a2e-7b4d-4e8a-9c01-5d6e7f80a1b2";
    const b = "712020:8e2d4c6b-1a3f-4b5c-8d9e-0f1a2b3c4d5e";
    expect(renderPlaceholder("hello", a)).not.toBe(renderPlaceholder("hello", b));
  });

  it("gives two accounts different copies", () => {
    expect(renderPlaceholder("hello", "aaaa-1")).not.toBe(renderPlaceholder("hello", "bbbb-1"));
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
    expect(validateText("a".repeat(MAX_TEXT_LENGTH + 1))).toEqual({
      ok: false,
      reason: expect.any(String),
    });
  });

  it("sets the limit at 5,000 characters", () => {
    expect(MAX_TEXT_LENGTH).toBe(5000);
  });
});

describe("decideView with a missing secret", () => {
  it("says the section is unavailable instead of showing an empty copy", () => {
    expect(decideView(block, undefined, { accountId: "bob-1234", pageId: "page-1" })).toEqual({
      state: "unavailable",
    });
  });
});

describe("decideSave", () => {
  it("refuses anonymous callers", () => {
    expect(decideSave(undefined, { accountId: undefined, pageId: "page-1" })).toEqual({
      ok: false,
      reason: expect.any(String),
    });
  });

  it("refuses when the page id is missing", () => {
    expect(decideSave(undefined, { accountId: "bob-1234", pageId: undefined })).toEqual({
      ok: false,
      reason: expect.any(String),
    });
  });

  it("lets the first signed-in caller save into an empty block", () => {
    expect(decideSave(undefined, { accountId: "bob-1234", pageId: "page-1" })).toEqual({ ok: true });
  });

  it("refuses a caller who is not the author", () => {
    expect(decideSave(block, { accountId: "bob-1234", pageId: "page-1" })).toEqual({
      ok: false,
      reason: expect.any(String),
    });
  });

  it("refuses the author on another page", () => {
    expect(decideSave(block, { accountId: "author-aaaa", pageId: "page-2" })).toEqual({
      ok: false,
      reason: expect.any(String),
    });
  });

  it("lets the author save again on the same page", () => {
    expect(decideSave(block, { accountId: "author-aaaa", pageId: "page-1" })).toEqual({ ok: true });
  });
});
