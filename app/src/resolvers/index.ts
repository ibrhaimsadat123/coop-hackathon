import Resolver from "@forge/resolver";
import api, { route } from "@forge/api";
import { kvs, WhereConditions } from "@forge/kvs";
import { CallerContext } from "../logic";
import { Store, checkText, getOverview, getView, issueLabel, protect, traceBlock, traceForScreen } from "../blocks";
import { deleteEverything, getLog } from "../log";
import { getSiteSwitch, getSwitches, hasAdminOperation, setSectionSwitch, setSiteSwitch } from "../switches";

// Everything that decides who sees what comes from req.context, which Forge fills in on the server.
// The browser payload is used only for the text the author pastes and the expected audience.

interface ResolverContext {
  accountId?: string;
  localId?: string;
  /** The manifest key of the module that made the call. Filled in by Forge, not the browser. */
  moduleKey?: string;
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

// The trace screen (#46), shown in the Trace tab through a Frame. The Frame runs inside the macro, so
// Forge fills in the same localId, account and page as for the other tabs; the browser sends only { pasted }.
resolver.define("trace", async (req) => {
  const context = req.context as ResolverContext;
  return traceForScreen(store, callerFrom(context), context.localId, req.payload);
});

resolver.define("issueLabel", async (req) => {
  const context = req.context as ResolverContext;
  return issueLabel(store, callerFrom(context), context.localId, req.payload);
});

resolver.define("getOverview", async (req) => {
  const context = req.context as ResolverContext;
  return getOverview(store, callerFrom(context), context.localId);
});

// #43: the Log tab. Author only, checked in log.ts from Forge's context.

resolver.define("getLog", async (req) => {
  const context = req.context as ResolverContext;
  return getLog(store, callerFrom(context), context.localId);
});

resolver.define("deleteEverything", async (req) => {
  const context = req.context as ResolverContext;
  return deleteEverything(store, callerFrom(context), context.localId, req.payload);
});

// #45: the two switches. Who may change each is checked in server code, never from the payload.

/**
 * Asks Confluence, as the caller, whether they are a site (Confluence) admin. Needs the
 * read:confluence-user scope. An error asking for the user's consent is not caught, so Forge can
 * show its "Allow access" prompt.
 */
async function isSiteAdmin(): Promise<boolean> {
  const res = await api.asUser().requestConfluence(route`/wiki/rest/api/user/current?expand=operations`, {
    headers: { Accept: "application/json" },
  });
  if (!res.ok) {
    console.error("site admin check failed", res.status);
    return false;
  }
  return hasAdminOperation(await res.json());
}

resolver.define("getSwitches", async (req) => {
  const context = req.context as ResolverContext;
  return getSwitches(store, callerFrom(context), context.localId);
});

resolver.define("setSectionSwitch", async (req) => {
  const context = req.context as ResolverContext;
  return setSectionSwitch(store, callerFrom(context), context.localId, req.payload);
});

resolver.define("getSiteSwitch", async (req) => {
  const context = req.context as ResolverContext;
  return getSiteSwitch(store, context.accountId || undefined, isSiteAdmin);
});

resolver.define("setSiteSwitch", async (req) => {
  const context = req.context as ResolverContext;
  return setSiteSwitch(store, context.accountId || undefined, context.moduleKey, isSiteAdmin, req.payload);
});

export const handler = resolver.getDefinitions();
