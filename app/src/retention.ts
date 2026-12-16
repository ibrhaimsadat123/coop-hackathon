import { keys, viewerTime, type SavedTrace, type Store, type ViewerEntry } from "./blocks";

export const RETENTION_DAYS = 90;
export const RETENTION_NOTICE = "Viewing records and saved traces are deleted after 90 days.";

export async function purgeExpired(store: Store, now: Date): Promise<{ tracesDeleted: number; viewersDeleted: number }> {
  const cutoff = now.getTime() - RETENTION_DAYS * 24 * 60 * 60 * 1000;
  const prefix = "block:";
  const entries = await store.listByPrefix<Partial<SavedTrace & ViewerEntry> | null>(prefix);
  let tracesDeleted = 0;
  let viewersDeleted = 0;

  for (const { key, value } of entries) {
    if (typeof value?.accountId === "string" && typeof value.version === "number") {
      const { accountId, version } = value;
      const suffix = `:viewers:${version}:${accountId}`;
      const localId = key.slice(prefix.length, -suffix.length);
      if (localId && key === keys.viewer(localId, version, accountId)) {
        const time = viewerTime(value);
        const viewedAt = typeof time === "string" ? Date.parse(time) : NaN;
        if (Number.isNaN(viewedAt)) {
          console.error("Skipping a viewing record with an invalid timestamp.");
        } else if (viewedAt < cutoff) {
          try {
            await store.delete(key);
            viewersDeleted++;
          } catch {
            console.error("Failed to delete an expired viewing record. Will retry on the next run.");
          }
        }
        continue;
      }
    }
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
  return { tracesDeleted, viewersDeleted };
}
