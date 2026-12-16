import Resolver from "@forge/resolver";
import { kvs, WhereConditions } from "@forge/kvs";
import { CallerContext } from "../logic";
import { Store, checkText, getOverview, getView, issueLabel, protect, traceBlock } from "../blocks";

// Everything that decides who sees what comes from req.context, which Forge fills in on the server.
// The browser payload is used only for the text the author pastes and the expected audience.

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

export const store: Store = {
  get: (key) => kvs.get(key),
  set: (key, value) => kvs.set(key, value),
  delete: (key) => kvs.delete(key),
  getSecret: (key) => kvs.getSecret(key),
  setSecret: (key, value) => kvs.setSecret(key, value),
  deleteSecret: (key) => kvs.deleteSecret(key),
  async listByPrefix<T>(prefix: string) {
    const out: { key: string; value: T }[] = [];
    let cursor: string | undefined;
    do {
      let q = kvs.query().where("key", WhereConditions.beginsWith(prefix)).limit(100);
      if (cursor) q = q.cursor(cursor);
      const page = await q.getMany<T>();
      out.push(...page.results);
      cursor = page.nextCursor;
    } while (cursor);
    return out;
  },
};

const resolver = new Resolver();

resolver.define("getView", async (req) => {
  const context = req.context as ResolverContext;
  return getView(store, callerFrom(context), context.localId);
});

resolver.define("checkText", async (req) => {
  const context = req.context as ResolverContext;
  return checkText(store, callerFrom(context), context.localId, req.payload);
});

resolver.define("protectBlock", async (req) => {
  const context = req.context as ResolverContext;
  return protect(store, callerFrom(context), context.localId, req.payload);
});

resolver.define("traceBlock", async (req) => {
  const context = req.context as ResolverContext;
  return traceBlock(store, callerFrom(context), context.localId, req.payload);
});

resolver.define("issueLabel", async (req) => {
  const context = req.context as ResolverContext;
  return issueLabel(store, callerFrom(context), context.localId, req.payload);
});

resolver.define("getOverview", async (req) => {
  const context = req.context as ResolverContext;
  return getOverview(store, callerFrom(context), context.localId);
});

export const handler = resolver.getDefinitions();
