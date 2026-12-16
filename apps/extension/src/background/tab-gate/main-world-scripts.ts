// Manages dynamic MAIN-world registration of `page-world/index.js` so managed
// policy (`disablePageWorldHooks`) can suppress page-world prototype wrappers
// in Chrome without changing Firefox's static `world: "MAIN"` manifest.

import { readManagedPageWorldPolicy } from "../managed-policy/index";

export const PAGE_WORLD_SCRIPT_ID = "fluxiq.page-world";
const PAGE_WORLD_SCRIPT_FILE = "page-world/index.js";
const DEFAULT_PAGE_WORLD_MATCHES = ["<all_urls>"] as const;

export type PageWorldScriptingApi = {
  readonly registerContentScripts?: (scripts: chrome.scripting.RegisteredContentScript[]) => Promise<void>;
  readonly unregisterContentScripts?: (filter?: chrome.scripting.ContentScriptFilter) => Promise<void>;
  readonly getRegisteredContentScripts?: (filter?: chrome.scripting.ContentScriptFilter) => Promise<chrome.scripting.RegisteredContentScript[]>;
  readonly updateContentScripts?: (scripts: chrome.scripting.RegisteredContentScript[]) => Promise<void>;
};

export type PageWorldManifestLike = {
  readonly host_permissions?: readonly string[] | undefined;
  readonly content_scripts?: ReadonlyArray<{ readonly js?: readonly string[] | undefined }> | undefined;
};

export type PageWorldSyncResult =
  | { readonly action: "static" }
  | { readonly action: "unsupported" }
  | { readonly action: "registered"; readonly matches: readonly string[] }
  | { readonly action: "updated"; readonly matches: readonly string[] }
  | { readonly action: "already_registered"; readonly matches: readonly string[] }
  | { readonly action: "unregistered" }
  | { readonly action: "disabled" };

export type PageWorldScriptRegistryDeps = {
  readonly readManifest?: () => PageWorldManifestLike | undefined;
  readonly getScripting?: () => PageWorldScriptingApi | undefined;
  readonly readDisablePageWorldHooks?: () => Promise<boolean>;
};

/** Returns whether the manifest already declares `page-world/index.js` statically. */
export function hasStaticPageWorldScript(manifest: PageWorldManifestLike | undefined): boolean {
  for (const entry of manifest?.content_scripts ?? []) {
    for (const file of entry.js ?? []) {
      if (file.replace(/^\.?\//, "") === PAGE_WORLD_SCRIPT_FILE) return true;
    }
  }
  return false;
}

/** Derives target match patterns from the manifest's `host_permissions` with `<all_urls>` fallback. */
export function pageWorldMatchesForManifest(manifest: PageWorldManifestLike | undefined): string[] {
  const configured = (manifest?.host_permissions ?? []).filter(
    (pattern): pattern is string => typeof pattern === "string" && pattern.trim().length > 0
  );
  return configured.length > 0 ? [...configured] : [...DEFAULT_PAGE_WORLD_MATCHES];
}

/**
 * Serializes dynamic `page-world/index.js` registration and unregistration
 * against `chrome.storage.managed`'s `disablePageWorldHooks` setting.
 */
export class PageWorldScriptRegistry {
  private queue: Promise<void> = Promise.resolve();

  constructor(private readonly deps: PageWorldScriptRegistryDeps = {}) {}

  sync(): Promise<PageWorldSyncResult> {
    return this.enqueue(() => this.syncNow());
  }

  private async syncNow(): Promise<PageWorldSyncResult> {
    const manifest = this.readManifest();
    if (hasStaticPageWorldScript(manifest)) return { action: "static" };
    const scripting = this.getScripting();
    if (typeof scripting?.registerContentScripts !== "function") return { action: "unsupported" };
    const disabled = await this.isDisabled();
    if (disabled) return await this.ensureUnregistered(scripting);
    const matches = pageWorldMatchesForManifest(manifest);
    return await this.ensureRegistered(scripting, matches);
  }

  private async ensureUnregistered(scripting: PageWorldScriptingApi): Promise<PageWorldSyncResult> {
    if (typeof scripting.unregisterContentScripts !== "function") return { action: "disabled" };
    if (typeof scripting.getRegisteredContentScripts === "function") {
      const existing = await scripting.getRegisteredContentScripts({ ids: [PAGE_WORLD_SCRIPT_ID] });
      if (existing.length === 0) return { action: "disabled" };
      await scripting.unregisterContentScripts({ ids: [PAGE_WORLD_SCRIPT_ID] });
      return { action: "unregistered" };
    }
    try {
      await scripting.unregisterContentScripts({ ids: [PAGE_WORLD_SCRIPT_ID] });
      return { action: "unregistered" };
    } catch (error) {
      if (isMissingRegisteredScriptError(error)) return { action: "disabled" };
      throw error;
    }
  }

  private async ensureRegistered(
    scripting: PageWorldScriptingApi,
    matches: string[]
  ): Promise<PageWorldSyncResult> {
    const desired = buildPageWorldScript(matches, true);
    const existing = typeof scripting.getRegisteredContentScripts === "function"
      ? await scripting.getRegisteredContentScripts({ ids: [PAGE_WORLD_SCRIPT_ID] })
      : undefined;
    if (existing && existing.length > 0) {
      const current = existing[0];
      if (current && matchesRegisteredDefinition(current, desired)) {
        return { action: "already_registered", matches };
      }
      if (typeof scripting.updateContentScripts === "function") {
        await applyWithMatchOriginFallback(
          (script) => scripting.updateContentScripts!([script]),
          desired,
          buildPageWorldScript(matches, false)
        );
        return { action: "updated", matches };
      }
      if (typeof scripting.unregisterContentScripts === "function") {
        await scripting.unregisterContentScripts({ ids: [PAGE_WORLD_SCRIPT_ID] });
      }
    }
    await applyWithMatchOriginFallback(
      (script) => scripting.registerContentScripts!([script]),
      desired,
      buildPageWorldScript(matches, false)
    );
    return { action: "registered", matches };
  }

  private readManifest(): PageWorldManifestLike | undefined {
    if (this.deps.readManifest) return this.deps.readManifest();
    const runtime = (globalThis as { chrome?: { runtime?: { getManifest?: () => PageWorldManifestLike } } }).chrome?.runtime;
    return typeof runtime?.getManifest === "function" ? runtime.getManifest() : undefined;
  }

  private getScripting(): PageWorldScriptingApi | undefined {
    if (this.deps.getScripting) return this.deps.getScripting();
    return (globalThis as { chrome?: { scripting?: PageWorldScriptingApi } }).chrome?.scripting;
  }

  private async isDisabled(): Promise<boolean> {
    if (this.deps.readDisablePageWorldHooks) return await this.deps.readDisablePageWorldHooks();
    const reading = await readManagedPageWorldPolicy();
    return reading.status === "ready" && reading.disablePageWorldHooks === true;
  }

  private enqueue<T>(work: () => Promise<T>): Promise<T> {
    const turn = this.queue.then(work, work);
    this.queue = turn.then(
      () => undefined,
      /* best-effort: keep serialization queue alive after caller handles rejection */
      () => undefined
    );
    return turn;
  }
}

function buildPageWorldScript(
  matches: string[],
  includeMatchOriginAsFallback: boolean
): chrome.scripting.RegisteredContentScript {
  return {
    id: PAGE_WORLD_SCRIPT_ID,
    matches,
    js: [PAGE_WORLD_SCRIPT_FILE],
    runAt: "document_start",
    allFrames: true,
    ...(includeMatchOriginAsFallback ? { matchOriginAsFallback: true } : {}),
    world: "MAIN",
    persistAcrossSessions: false
  };
}

function matchesRegisteredDefinition(
  current: chrome.scripting.RegisteredContentScript,
  desired: chrome.scripting.RegisteredContentScript
): boolean {
  return sameStringList(current.matches, desired.matches)
    && sameStringList(current.js, desired.js)
    && current.runAt === desired.runAt
    && current.allFrames === desired.allFrames
    && current.world === desired.world
    && current.persistAcrossSessions === desired.persistAcrossSessions;
}

function sameStringList(left: readonly string[] | undefined, right: readonly string[] | undefined): boolean {
  if (!left || !right || left.length !== right.length) return false;
  return left.every((value, index) => value === right[index]);
}

async function applyWithMatchOriginFallback(
  apply: (script: chrome.scripting.RegisteredContentScript) => Promise<void>,
  primary: chrome.scripting.RegisteredContentScript,
  fallback: chrome.scripting.RegisteredContentScript
): Promise<void> {
  try {
    await apply(primary);
  } catch (error) {
    if (!isUnsupportedMatchOriginAsFallbackError(error)) throw error;
    await apply(fallback);
  }
}

function isUnsupportedMatchOriginAsFallbackError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /matchOriginAsFallback/i.test(message);
}

function isMissingRegisteredScriptError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /nonexistent script id|no script with id/i.test(message);
}
