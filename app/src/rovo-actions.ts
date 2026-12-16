import { store } from "./resolvers/index";
import { listMyBlocks, getTrace, listRecentTraces, listViewers } from "./rovo";

type Context = { principal?: { accountId?: string } };
type Payload = { traceId?: unknown; blockVersionId?: unknown };

function invalidInput(caller: string | undefined, field: string) {
  const error = caller ? `Provide a valid ${field} string.` : "Sign in to Confluence to use the Leak investigator.";
  return { ok: false as const, error };
}

export async function listMyBlocksAction(_payload: Payload, context?: Context) {
  const caller = context?.principal?.accountId;
  return listMyBlocks(store, caller);
}

export async function getTraceAction(payload: Payload, context?: Context) {
  const caller = context?.principal?.accountId;
  const id = payload?.traceId;
  if (typeof id !== "string") return invalidInput(caller, "traceId");
  return getTrace(store, caller, id);
}

export async function listRecentTracesAction(payload: Payload, context?: Context) {
  const caller = context?.principal?.accountId;
  const id = payload?.blockVersionId;
  if (typeof id !== "string") return invalidInput(caller, "blockVersionId");
  return listRecentTraces(store, caller, id);
}

export async function listViewersAction(payload: Payload, context?: Context) {
  const caller = context?.principal?.accountId;
  const id = payload?.blockVersionId;
  if (typeof id !== "string") return invalidInput(caller, "blockVersionId");
  return listViewers(store, caller, id);
}
