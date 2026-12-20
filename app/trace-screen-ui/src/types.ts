/**
 * The shapes the screen receives. TraceResult is the decoder's own type, imported as a type only,
 * so no decoder code (and no node:crypto) ends up in the browser bundle.
 */
import type { TraceResult } from '../../vendor/decoder/src/index.js';

export type { TraceResult };

/** What the resolver returns for one trace. */
export interface TraceResponse {
  result: TraceResult;
  /** Display names of every copy compared, in the order they were issued. */
  copies: string[];
  /** Characters in the paste after the decoder's normalise step. */
  pastedCharacters: number;
}

export interface DemoScenario {
  id: string;
  label: string;
  text: string;
}

export interface ViewLogRow {
  accountId: string;
  version: string;
  time: string;
}
