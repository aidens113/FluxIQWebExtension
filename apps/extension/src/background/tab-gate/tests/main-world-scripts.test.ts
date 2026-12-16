import assert from "node:assert/strict";
import { test } from "node:test";
import {
  hasStaticPageWorldScript,
  PAGE_WORLD_SCRIPT_ID,
  pageWorldMatchesForManifest,
  PageWorldScriptRegistry,
  type PageWorldManifestLike,
  type PageWorldScriptingApi
} from "../index";

type ScriptingStub = {
  readonly api: PageWorldScriptingApi;
  readonly calls: string[];
  readonly registered: () => chrome.scripting.RegisteredContentScript[];
};

function createScriptingStub(options: { rejectMatchOriginAsFallback?: boolean; initial?: chrome.scripting.RegisteredContentScript[] } = {}): ScriptingStub {
  const calls: string[] = [];
  let scripts: chrome.scripting.RegisteredContentScript[] = [...(options.initial ?? [])];
  const api: PageWorldScriptingApi = {
    getRegisteredContentScripts: async (filter) => {
      calls.push("getRegisteredContentScripts");
      const ids = filter?.ids;
      return ids ? scripts.filter((entry) => ids.includes(entry.id)) : [...scripts];
    },
    registerContentScripts: async (next) => {
      calls.push("registerContentScripts");
      if (options.rejectMatchOriginAsFallback && next.some((entry) => entry.matchOriginAsFallback !== undefined)) {
        throw new TypeError("Unexpected property: 'matchOriginAsFallback'");
      }
      for (const entry of next) {
        if (scripts.some((existing) => existing.id === entry.id)) {
          throw new Error(`Duplicate script ID '${entry.id}'`);
        }
      }
      scripts = [...scripts, ...next];
    },
    updateContentScripts: async (next) => {
      calls.push("updateContentScripts");
      scripts = scripts.map((existing) => next.find((candidate) => candidate.id === existing.id) ?? existing);
    },
    unregisterContentScripts: async (filter) => {
      calls.push("unregisterContentScripts");
      const ids = filter?.ids;
      scripts = ids ? scripts.filter((entry) => !ids.includes(entry.id)) : [];
    }
  };
  return {
    api,
    calls,
    registered: () => [...scripts]
  };
}

test("hasStaticPageWorldScript detects static MAIN-world declarations such as Firefox", () => {
  assert.equal(hasStaticPageWorldScript(undefined), false);
  assert.equal(hasStaticPageWorldScript({ content_scripts: [{ js: ["content/index.js"] }] }), false);
  assert.equal(hasStaticPageWorldScript({ content_scripts: [{ js: ["page-world/index.js"] }, { js: ["content/index.js"] }] }), true);
  assert.equal(hasStaticPageWorldScript({ content_scripts: [{ js: ["./page-world/index.js"] }] }), true);
});

test("pageWorldMatchesForManifest uses manifest host_permissions with <all_urls> fallback", () => {
  assert.deepEqual(pageWorldMatchesForManifest(undefined), ["<all_urls>"]);
  assert.deepEqual(pageWorldMatchesForManifest({ host_permissions: [] }), ["<all_urls>"]);
  assert.deepEqual(pageWorldMatchesForManifest({ host_permissions: ["http://127.0.0.1/*", "http://localhost/*"] }), [
    "http://127.0.0.1/*",
    "http://localhost/*"
  ]);
});

test("static manifest targets (Firefox) skip dynamic registration completely", async () => {
  const scripting = createScriptingStub();
  const registry = new PageWorldScriptRegistry({
    readManifest: () => ({
      host_permissions: ["<all_urls>"],
      content_scripts: [{ js: ["page-world/index.js"] }, { js: ["content/index.js"] }]
    }),
    getScripting: () => scripting.api,
    readDisablePageWorldHooks: async () => false
  });
  assert.deepEqual(await registry.sync(), { action: "static" });
  assert.deepEqual(scripting.calls, []);
});

test("registers page-world dynamically when enabled and stays idempotent on repeat syncs", async () => {
  const scripting = createScriptingStub();
  const manifest: PageWorldManifestLike = {
    host_permissions: ["<all_urls>"],
    content_scripts: [{ js: ["content/index.js"] }]
  };
  const registry = new PageWorldScriptRegistry({
    readManifest: () => manifest,
    getScripting: () => scripting.api,
    readDisablePageWorldHooks: async () => false
  });

  const first = await registry.sync();
  assert.deepEqual(first, { action: "registered", matches: ["<all_urls>"] });
  assert.deepEqual(scripting.registered(), [
    {
      id: PAGE_WORLD_SCRIPT_ID,
      matches: ["<all_urls>"],
      js: ["page-world/index.js"],
      runAt: "document_start",
      allFrames: true,
      matchOriginAsFallback: true,
      world: "MAIN",
      persistAcrossSessions: false
    }
  ]);

  const second = await registry.sync();
  assert.deepEqual(second, { action: "already_registered", matches: ["<all_urls>"] });
  assert.equal(scripting.calls.filter((name) => name === "registerContentScripts").length, 1);
});

test("disablePageWorldHooks: true skips registration and unregisters an existing script", async () => {
  let disabled = true;
  const scripting = createScriptingStub();
  const registry = new PageWorldScriptRegistry({
    readManifest: () => ({ host_permissions: ["<all_urls>"], content_scripts: [{ js: ["content/index.js"] }] }),
    getScripting: () => scripting.api,
    readDisablePageWorldHooks: async () => disabled
  });

  assert.deepEqual(await registry.sync(), { action: "disabled" });
  assert.deepEqual(scripting.registered(), []);

  disabled = false;
  assert.deepEqual(await registry.sync(), { action: "registered", matches: ["<all_urls>"] });
  assert.equal(scripting.registered().length, 1);

  disabled = true;
  assert.deepEqual(await registry.sync(), { action: "unregistered" });
  assert.deepEqual(scripting.registered(), []);
});

test("concurrent sync calls serialize cleanly without duplicate registration errors", async () => {
  const scripting = createScriptingStub();
  let reads = 0;
  const registry = new PageWorldScriptRegistry({
    readManifest: () => ({ host_permissions: ["http://127.0.0.1/*", "http://localhost/*"], content_scripts: [{ js: ["content/index.js"] }] }),
    getScripting: () => scripting.api,
    readDisablePageWorldHooks: async () => {
      reads += 1;
      await new Promise((resolve) => setTimeout(resolve, 10));
      return false;
    }
  });

  const [a, b] = await Promise.all([registry.sync(), registry.sync()]);
  assert.equal(reads, 2);
  assert.deepEqual(a, { action: "registered", matches: ["http://127.0.0.1/*", "http://localhost/*"] });
  assert.deepEqual(b, { action: "already_registered", matches: ["http://127.0.0.1/*", "http://localhost/*"] });
  assert.equal(scripting.registered().length, 1);
});

test("falls back without matchOriginAsFallback on Chrome versions below 119", async () => {
  const scripting = createScriptingStub({ rejectMatchOriginAsFallback: true });
  const registry = new PageWorldScriptRegistry({
    readManifest: () => ({ host_permissions: ["<all_urls>"], content_scripts: [{ js: ["content/index.js"] }] }),
    getScripting: () => scripting.api,
    readDisablePageWorldHooks: async () => false
  });

  assert.deepEqual(await registry.sync(), { action: "registered", matches: ["<all_urls>"] });
  assert.deepEqual(scripting.registered(), [
    {
      id: PAGE_WORLD_SCRIPT_ID,
      matches: ["<all_urls>"],
      js: ["page-world/index.js"],
      runAt: "document_start",
      allFrames: true,
      world: "MAIN",
      persistAcrossSessions: false
    }
  ]);
});
