// The two switches (#45). Leak Tracer is off by default. A site admin turns it on for the site, then
// a section's author turns it on for that section. Nothing is marked or logged until both are on:
// no viewer copy, no viewing record, no label copy.
//
// Decided on #45: switching off pauses the section. Readers see "This section is paused" and no
// text; the author still sees the original. Copies, keys and records are kept, so switching back on
// gives everyone the same copy as before.
//
// Who may change a switch is decided here, in server code, from Forge's context and the Confluence
// API. Nothing the browser sends decides it. The browser only says "on" or "off".

import type { Store } from "./blocks";
import { AUTHOR_LEFT, BlockRecord, CallerContext, decideRole } from "./logic";

/** KVS key of the site switch. One value for the whole site. */
export const SITE_SWITCH_KEY = "settings:site";

/** The key of the Leak Tracer settings page in Confluence admin (manifest.yml). */
export const SETTINGS_MODULE_KEY = "leak-tracer-settings";

/** Only on/off and when it last changed. Who changed it is not stored (#53: store as little as we can). */
export interface SiteSwitch {
  on: boolean;
  changedAt: string;
}

/** Shown to readers of a section that has never been shared with both switches on. */
export const NOT_SHARED_YET = "This section isn't shared through Leak Tracer yet.";

/** Shown to readers of a section that was shared and is now switched off, by its author or the site admin. */
export const PAUSED = "This section is paused.";

/** Asks Confluence whether the caller is a site (Confluence) admin. Injected, so tests need no network. */
export type IsSiteAdmin = () => Promise<boolean>;

export async function siteIsOn(store: Store): Promise<boolean> {
  return (await store.get<SiteSwitch>(SITE_SWITCH_KEY))?.on === true;
}

/** True only when the site switch and this section's switch are both on. */
export function bothOn(siteOn: boolean, block: BlockRecord | undefined): boolean {
  return siteOn && block?.sectionOn === true;
}

/**
 * Set once both switches have been on together, under its own key so it never overwrites the block
 * record. Readers of a switched-off section then see "paused" rather than "not shared yet".
 */
export const sharedKey = (localId: string) => `block:${localId}:shared`;

export async function markShared(store: Store, localId: string): Promise<void> {
  if ((await store.get<boolean>(sharedKey(localId))) !== true) await store.set<boolean>(sharedKey(localId), true);
}

/** What a reader sees instead of a copy while either switch is off. */
export async function offMessage(store: Store, localId: string): Promise<string> {
  return (await store.get<boolean>(sharedKey(localId))) === true ? PAUSED : NOT_SHARED_YET;
}

/**
 * Reads Confluence's answer to GET /wiki/rest/api/user/current?expand=operations. A Confluence admin
 * has the operation "administer" on the target type "application".
 */
export function hasAdminOperation(body: unknown): boolean {
  const ops = (body as { operations?: unknown } | null | undefined)?.operations;
  if (!Array.isArray(ops)) return false;
  return ops.some(
    (o) =>
      typeof o === "object" &&
      o !== null &&
      (o as { operation?: unknown }).operation === "administer" &&
      (o as { targetType?: unknown }).targetType === "application",
  );
}

export type SiteSwitchView = { ok: false; reason: string } | { ok: true; on: boolean; canChange: boolean };

/** The settings page: the site switch and whether this caller may change it. */
export async function getSiteSwitch(store: Store, accountId: string | undefined, isSiteAdmin: IsSiteAdmin): Promise<SiteSwitchView> {
  if (!accountId) return { ok: false, reason: "Sign in to see the Leak Tracer settings." };
  return { ok: true, on: await siteIsOn(store), canChange: await isSiteAdmin() };
}

/**
 * Site admin only, and only from the settings page. Both are checked here: the module key comes from
 * Forge's context, and admin rights from Confluence, asked as the caller.
 */
export async function setSiteSwitch(
  store: Store,
  accountId: string | undefined,
  moduleKey: string | undefined,
  isSiteAdmin: IsSiteAdmin,
  payload: unknown,
): Promise<SiteSwitchView> {
  if (!accountId) return { ok: false, reason: "Sign in to change the Leak Tracer settings." };
  if (moduleKey !== SETTINGS_MODULE_KEY) {
    return { ok: false, reason: "The site switch can only be changed on the Leak Tracer settings page." };
  }
  const on = (payload as { on?: unknown } | undefined)?.on;
  if (typeof on !== "boolean") return { ok: false, reason: "Say whether to turn Leak Tracer on or off." };
  if (!(await isSiteAdmin())) return { ok: false, reason: "Only a site admin can turn Leak Tracer on or off for the site." };
  await store.set<SiteSwitch>(SITE_SWITCH_KEY, { on, changedAt: new Date().toISOString() });
  return { ok: true, on, canChange: true };
}

/** Both switch states, as the author sees them in the block. */
export type Switches = { ok: false; reason: string } | { ok: true; site: boolean; section: boolean };

/** Author only: both switch states for this section. */
export async function getSwitches(store: Store, ctx: CallerContext, localId: string | undefined): Promise<Switches> {
  if (!ctx.accountId) return { ok: false, reason: "Sign in to see the switches." };
  if (!localId) return { ok: false, reason: "This section has no id yet. Reload the page." };
  const block = await store.get<BlockRecord>(`block:${localId}`);
  if (block?.authorLeft) return { ok: false, reason: AUTHOR_LEFT };
  if (decideRole(block, ctx) !== "author") return { ok: false, reason: "Only the author can see the switches." };
  return { ok: true, site: await siteIsOn(store), section: block!.sectionOn === true };
}

/** Author only: turns this section's switch on or off. Copies, keys and records are kept either way. */
export async function setSectionSwitch(store: Store, ctx: CallerContext, localId: string | undefined, payload: unknown): Promise<Switches> {
  if (!ctx.accountId) return { ok: false, reason: "Sign in to change this section." };
  if (!localId) return { ok: false, reason: "This section has no id yet. Reload the page." };
  const on = (payload as { on?: unknown } | undefined)?.on;
  if (typeof on !== "boolean") return { ok: false, reason: "Say whether to turn this section on or off." };
  const key = `block:${localId}`;
  const block = await store.get<BlockRecord>(key);
  if (block?.authorLeft) return { ok: false, reason: AUTHOR_LEFT };
  if (decideRole(block, ctx) !== "author") return { ok: false, reason: "Only the author can turn this section on or off." };
  const siteOn = await siteIsOn(store);
  await store.set<BlockRecord>(key, { ...block!, sectionOn: on });
  if (on && siteOn) await markShared(store, localId);
  return { ok: true, site: siteOn, section: on };
}
