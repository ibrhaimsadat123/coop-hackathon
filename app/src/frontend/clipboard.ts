// Copies text for the label copy's Copy button. UI Kit runs this code in a sandboxed frame, and
// some browsers refuse clipboard access there, so the caller must handle a false result (the
// label copy stays in a read-only box the author can select by hand).

export interface ClipboardLike {
  writeText(text: string): Promise<void>;
}

/** Writes exactly `text` and nothing else. Resolves to false if the browser refuses. */
export async function copyToClipboard(
  text: string,
  clipboard: ClipboardLike | undefined = typeof navigator === "undefined" ? undefined : navigator.clipboard,
): Promise<boolean> {
  if (!clipboard) return false;
  try {
    await clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
