import { keys, type SavedTrace, type Store } from "./blocks";

export const RETENTION_DAYS = 90;
export const RETENTION_NOTICE = "Viewing records and saved traces are deleted after 90 days.";

export async function purgeExpired(store: Store, now: Date): Promise<{ tracesDeleted: number }> {
  const cutoff = now.getTime() - RETENTION_DAYS * 24 * 60 * 60 * 1000;
  const prefix = "block:";
  const entries = await store.listByPrefix<Partial<SavedTrace> | null>(prefix);
  let tracesDeleted = 0;

  for (const { key, value } of entries) {
    if (!/^block:(.+):traces:(.+):([^:]+)$/.test(key)) continue;
    if (typeof value?.traceId !== "string" || typeof value.time !== "string") continue;
    const { time, traceId } = value;
    if (!time || !traceId || traceId.includes(":")) continue;

    // Both the block id and the timestamp can contain colons.
    const suffix = `:traces:${time}:${traceId}`;
    const localId = key.slice(prefix.length, -suffix.length);
    if (!localId || key !== keys.trace(localId, time, traceId)) continue;

    const savedAt = Date.parse(time);
    if (Number.isNaN(savedAt)) {
      console.error("Skipping a saved trace with an invalid timestamp.");
      continue;
    }
    if (!(savedAt < cutoff)) continue;

    try {
      await store.deleteSecret(keys.tracePasted(localId, traceId));
      await store.delete(key);
      tracesDeleted++;
    } catch {
      console.error("Failed to delete an expired trace. Will retry on the next run.");
    }
  }
  return { tracesDeleted };
}
