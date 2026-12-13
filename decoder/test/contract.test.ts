import { describe, expect, expectTypeOf, it } from 'vitest';
import * as api from '../src/index.js';
import type { Candidate, CandidateId, CapacityReport, Codeword, Slot, TraceResult } from '../src/index.js';

/** PLAN.md, "Shared contracts". If this file stops compiling, the contract and the code have drifted. */
describe('public entry point', () => {
  it('exports exactly the five functions', () => {
    expect(Object.keys(api).sort()).toEqual(['capacity', 'codeword', 'findSlots', 'render', 'trace']);
  });

  it('has the signatures PLAN.md gives', () => {
    expectTypeOf(api.findSlots).toEqualTypeOf<(text: string) => Slot[]>();
    expectTypeOf(api.capacity).toEqualTypeOf<(text: string, slots: Slot[], candidateCount: number) => CapacityReport>();
    expectTypeOf(api.codeword).toEqualTypeOf<
      (key: Uint8Array, candidateId: CandidateId, blockVersionId: string, slots: Slot[]) => Codeword
    >();
    expectTypeOf(api.render).toEqualTypeOf<(text: string, slots: Slot[], cw: Codeword) => string>();
    expectTypeOf(api.trace).toEqualTypeOf<
      (
        text: string,
        slots: Slot[],
        pasted: string,
        key: Uint8Array,
        blockVersionId: string,
        candidates: Candidate[],
      ) => TraceResult
    >();
    expect([api.findSlots.length, api.capacity.length, api.codeword.length, api.render.length, api.trace.length]).toEqual([1, 3, 4, 3, 6]);
  });

  it('has the Candidate and CandidateId shapes PLAN.md gives', () => {
    expectTypeOf<CandidateId>().toEqualTypeOf<`acct:${string}` | `label:${string}`>();
    expectTypeOf<Candidate>().toEqualTypeOf<{ id: CandidateId; name: string }>();
  });
});
