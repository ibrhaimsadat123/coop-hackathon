import { describe, expect, it } from "vitest";
import { copyToClipboard } from "./clipboard";

describe("copyToClipboard", () => {
  it("writes exactly the text it is given", async () => {
    const written: string[] = [];
    const ok = await copyToClipboard("marked text", { writeText: async (t) => void written.push(t) });
    expect(ok).toBe(true);
    expect(written).toEqual(["marked text"]);
  });

  it("returns false when the browser refuses, instead of throwing", async () => {
    const ok = await copyToClipboard("x", {
      writeText: async () => {
        throw new Error("Document is not focused.");
      },
    });
    expect(ok).toBe(false);
  });

  it("returns false when there is no clipboard", async () => {
    expect(await copyToClipboard("x", undefined)).toBe(false);
  });
});
