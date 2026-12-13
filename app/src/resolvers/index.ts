import Resolver from "@forge/resolver";
import { kvs } from "@forge/kvs";
import { randomUUID } from "node:crypto";
import { BlockRecord, CallerContext, decideSave, decideView, validateText } from "../logic";

// Everything that decides who sees what comes from req.context, which Forge fills in on the server.
// The browser payload is used only for the text the author types.

interface ResolverContext {
  accountId?: string;
  localId?: string;
  extension?: { content?: { id?: string | number } };
}

function callerFrom(context: ResolverContext): CallerContext {
  const id = context.extension?.content?.id;
  return {
    accountId: context.accountId || undefined,
    pageId: id === undefined || id === null ? undefined : String(id),
  };
}

const recordKey = (localId: string) => `block:${localId}`;
const textKey = (localId: string) => `block:${localId}:text`;

const resolver = new Resolver();

resolver.define("getView", async (req) => {
  const context = req.context as ResolverContext;
  const caller = callerFrom(context);
  if (!caller.accountId) return { state: "anonymous" };
  if (!context.localId) return { state: "unavailable" };

  const block = await kvs.get<BlockRecord>(recordKey(context.localId));
  const original = block ? await kvs.getSecret<string>(textKey(context.localId)) : undefined;
  return decideView(block, original, caller);
});

resolver.define("saveBlock", async (req) => {
  const context = req.context as ResolverContext;
  const caller = callerFrom(context);
  if (!context.localId) return { ok: false, reason: "This section has no id yet. Reload the page." };

  const block = await kvs.get<BlockRecord>(recordKey(context.localId));
  const allowed = decideSave(block, caller);
  if (!allowed.ok) return allowed;

  const text = (req.payload as { text?: unknown } | undefined)?.text;
  const valid = validateText(text);
  if (!valid.ok) return valid;

  const record: BlockRecord = {
    pageId: caller.pageId!,
    authorAccountId: caller.accountId!,
    blockVersionId: randomUUID(),
    createdAt: new Date().toISOString(),
  };
  // Secret first, so a record never points at missing text.
  await kvs.setSecret(textKey(context.localId), text as string);
  await kvs.set(recordKey(context.localId), record);
  return { ok: true };
});

export const handler = resolver.getDefinitions();
