/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { defineConfig, type Plugin, type ViteDevServer } from 'vite';

type DemoModule = typeof import('./server/demo.js');

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    let body = '';
    req.setEncoding('utf8');
    req.on('data', (chunk: string) => {
      body += chunk;
      if (body.length > 1_000_000) reject(new Error('paste too large'));
    });
    req.on('end', () => resolve(body));
    req.on('error', reject);
  });
}

function send(res: ServerResponse, status: number, value: unknown): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(value));
}

/**
 * The local stand-in for the Forge resolver: POST /api/trace runs the real decoder in Node, and
 * GET /api/demo returns the demo scenarios and view log. Dev server only; never in a build.
 */
export function demoResolver(): Plugin {
  return {
    name: 'leak-tracer-demo-resolver',
    apply: 'serve',
    configureServer(server: ViteDevServer) {
      const load = () => server.ssrLoadModule('/server/demo.ts') as Promise<DemoModule>;
      server.middlewares.use('/api/trace', async (req, res) => {
        if (req.method !== 'POST') return send(res, 405, { error: 'POST only' });
        try {
          const { pasted } = JSON.parse(await readBody(req)) as { pasted?: unknown };
          if (typeof pasted !== 'string') return send(res, 400, { error: 'pasted must be a string' });
          send(res, 200, (await load()).traceDemo(pasted));
        } catch (err) {
          send(res, 500, { error: err instanceof Error ? err.message : String(err) });
        }
      });
      server.middlewares.use('/api/demo', async (_req, res) => {
        try {
          const demo = await load();
          send(res, 200, { scenarios: demo.demoScenarios(), viewLog: demo.demoViewLog(), copies: [...demo.DEMO_VIEWERS] });
        } catch (err) {
          send(res, 500, { error: err instanceof Error ? err.message : String(err) });
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), demoResolver()],
  // Forge Custom UI serves the build from a relative path.
  base: './',
  server: { port: 5177, strictPort: false },
  test: { environment: 'node', include: ['test/**/*.test.ts'] },
});
