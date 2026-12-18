/**
 * Runs every demo scenario through the real dev-server middleware (POST /api/trace, which runs the
 * real decoder in Node) and checks the verdict each one gets.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createServer, type ViteDevServer } from 'vite';
import type { DemoData } from '../src/api.js';
import type { TraceResponse } from '../src/types.js';

let server: ViteDevServer;
let base: string;
let demo: DemoData;

beforeAll(async () => {
  server = await createServer({
    configFile: new URL('../vite.config.ts', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'),
    server: { port: 0, host: '127.0.0.1' },
    logLevel: 'error',
  });
  await server.listen();
  const address = server.httpServer!.address();
  if (address === null || typeof address === 'string') throw new Error('no port');
  base = `http://127.0.0.1:${address.port}`;
  demo = (await (await fetch(`${base}/api/demo`)).json()) as DemoData;
}, 60_000);

afterAll(async () => {
  await server?.close();
});

async function traceVia(id: string): Promise<TraceResponse> {
  const scenario = demo.scenarios.find((s) => s.id === id);
  if (!scenario) throw new Error(`no scenario ${id}`);
  const res = await fetch(`${base}/api/trace`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pasted: scenario.text }),
  });
  expect(res.status).toBe(200);
  return (await res.json()) as TraceResponse;
}

describe('demo scenarios through the real middleware', () => {
  it('serves twelve demo copies and view-log rows with no names', () => {
    expect(demo.copies).toHaveLength(12);
    for (const row of demo.viewLog) {
      expect(Object.keys(row).sort()).toEqual(['accountId', 'time', 'version']);
      expect(row.accountId).not.toMatch(/@|Board|counsel|Auditor/i);
    }
  });

  it("names Board member 3 from that viewer's full copy", async () => {
    const { result, copies } = await traceVia('named');
    expect(result.verdict).toBe('named');
    expect(result.candidates[0]!.name).toBe('Board member 3');
    expect(result.text.verdict).toMatch(/^Named: Board member 3\./);
    expect(copies).toHaveLength(12);
  });

  it('gives a real shortlist for two spliced copies', async () => {
    const { result } = await traceVia('shortlist');
    expect(result.verdict).toBe('shortlist');
    expect(result.candidates.map((c) => c.name).sort()).toEqual(['Board member 2', 'Outside counsel']);
  });

  it('is inconclusive for one short paragraph of a copy', async () => {
    const { result } = await traceVia('inconclusive');
    expect(result.verdict).toBe('inconclusive');
    expect(result.text.unjudged).toBeNull();
  });

  it("calls the author's own text the original", async () => {
    const { result } = await traceVia('original');
    expect(result.verdict).toBe('original');
    expect(result.candidates).toEqual([]);
  });

  it('shows the "can\'t be judged" line when no marks are read', async () => {
    const { result } = await traceVia('unjudged');
    expect(result.verdict).toBe('inconclusive');
    expect(result.unjudged).toBe(12);
    expect(result.text.unjudged).toBe("12 viewers can't be judged from this paste.");
  });

  it('shows the "matches the original so far" line for a short excerpt of the original', async () => {
    const { result } = await traceVia('original-so-far');
    expect(result.verdict).toBe('inconclusive');
    expect(result.text.matchesOriginal).toMatch(/^The marks read so far match the original text\./);
  });

  it('rejects a body without a pasted string', async () => {
    const res = await fetch(`${base}/api/trace`, { method: 'POST', body: '{}' });
    expect(res.status).toBe(400);
  });
});
