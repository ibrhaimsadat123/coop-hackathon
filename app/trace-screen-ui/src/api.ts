/**
 * The screen's one data call, traceLeak(pasted), behind a small adapter.
 * - In Forge (a production build), it is invoke('trace', { pasted }) from @forge/bridge.
 * - In standalone dev, it is POST /api/trace, which the Vite dev server answers by running the
 *   real decoder in Node (vite.config.ts and server/demo.ts).
 */
import type { DemoScenario, TraceResponse, ViewLogRow } from './types.js';

export const isForge = !import.meta.env.DEV;

export async function traceLeak(pasted: string): Promise<TraceResponse> {
  if (isForge) {
    const { invoke } = await import('@forge/bridge');
    // The resolver answers { error } when it will not trace (not the author, nothing to trace, ...).
    const body = (await invoke('trace', { pasted })) as TraceResponse | { error: string };
    if ('error' in body) throw new Error(body.error);
    return body;
  }
  const res = await fetch('/api/trace', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pasted }),
  });
  const body = (await res.json()) as TraceResponse | { error: string };
  if (!res.ok || 'error' in body) throw new Error('error' in body ? body.error : `trace failed (${res.status})`);
  return body;
}

export interface DemoData {
  scenarios: DemoScenario[];
  viewLog: ViewLogRow[];
  /** The demo viewers' names, in the order their copies were issued. */
  copies: string[];
}

/** Dev only: the demo scenario inputs and demo view-log rows. */
export async function loadDemo(): Promise<DemoData> {
  const res = await fetch('/api/demo');
  if (!res.ok) throw new Error(`demo data failed (${res.status})`);
  return (await res.json()) as DemoData;
}

/** In Forge, let the host drive light and dark mode. */
export async function enableHostTheme(): Promise<void> {
  if (!isForge) return;
  const { view } = await import('@forge/bridge');
  await view.theme.enable();
}
