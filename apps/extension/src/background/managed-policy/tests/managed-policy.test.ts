import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { defaultSettings } from "../../../shared/browser";
import { STORAGE_KEYS } from "../../../shared/constants";
import type { FluxIQSettings } from "../../../shared/protocol";
import {
  attachManagedPolicyChangeListener,
  computeTicketDigest,
  ManagedPolicyBootstrap,
  parseManagedPolicy,
  readManagedPolicy,
  type ManagedPolicyLiveTarget
} from "../index";

type StorageChangeListener = (changes: Record<string, unknown>, areaName: string) => void;

type FakeChromeHarness = {
  readonly localStore: Record<string, unknown>;
  readonly managedStore: Record<string, unknown>;
  readonly setManagedGetError: (error: Error | undefined, mode?: "sync" | "async") => void;
  readonly setManagedAbsent: (absent: boolean) => void;
  readonly emitStorageChange: (areaName: string, changes: Record<string, unknown>) => void;
};

function sha256(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

async function withChromeEnv(run: (env: FakeChromeHarness) => Promise<void>): Promise<void> {
  const previous = Object.getOwnPropertyDescriptor(globalThis, "chrome");
  const localStore: Record<string, unknown> = {};
  const managedStore: Record<string, unknown> = {};
  const listeners = new Set<StorageChangeListener>();
  let managedAbsent = false;
  let managedGetError: { error: Error; mode: "sync" | "async" } | undefined;

  const storageObj = {
    local: {
      get: async (keys: string | string[]) => {
        const list = Array.isArray(keys) ? keys : [keys];
        const out: Record<string, unknown> = {};
        for (const key of list) {
          if (Object.hasOwn(localStore, key)) out[key] = structuredClone(localStore[key]);
        }
        return out;
      },
      set: async (values: Record<string, unknown>) => {
        Object.assign(localStore, structuredClone(values));
      },
      remove: async (keys: string | string[]) => {
        for (const key of Array.isArray(keys) ? keys : [keys]) {
          delete localStore[key];
        }
      }
    },
    get managed() {
      if (managedAbsent) return undefined;
      return {
        get: (keys: string[]) => {
          if (managedGetError?.mode === "sync") throw managedGetError.error;
          if (managedGetError?.mode === "async") return Promise.reject(managedGetError.error);
          const out: Record<string, unknown> = {};
          for (const key of keys) {
            if (Object.hasOwn(managedStore, key)) out[key] = structuredClone(managedStore[key]);
          }
          return Promise.resolve(out);
        }
      };
    },
    onChanged: {
      addListener: (listener: StorageChangeListener) => {
        listeners.add(listener);
      }
    }
  };

  Object.defineProperty(globalThis, "chrome", {
    configurable: true,
    value: { storage: storageObj }
  });

  const harness: FakeChromeHarness = {
    localStore,
    managedStore,
    setManagedGetError: (error, mode = "async") => {
      managedGetError = error ? { error, mode } : undefined;
    },
    setManagedAbsent: (absent) => {
      managedAbsent = absent;
    },
    emitStorageChange: (areaName, changes) => {
      for (const listener of listeners) listener(changes, areaName);
    }
  };

  try {
    await run(harness);
  } finally {
    if (previous) Object.defineProperty(globalThis, "chrome", previous);
    else Reflect.deleteProperty(globalThis, "chrome");
  }
}

async function readLocalSettings(): Promise<FluxIQSettings> {
  const stored = await chrome.storage.local.get(STORAGE_KEYS.settings);
  const raw = stored[STORAGE_KEYS.settings] as Partial<FluxIQSettings> | undefined;
  return raw ? { ...defaultSettings(), ...raw } : defaultSettings();
}

async function writeLocalSettings(settings: FluxIQSettings): Promise<void> {
  await chrome.storage.local.set({ [STORAGE_KEYS.settings]: settings });
}

async function writeLocalClientId(clientId: string): Promise<void> {
  await chrome.storage.local.set({ [STORAGE_KEYS.clientId]: clientId });
}

function createBootstrap(noteAutoConnect?: () => Promise<void>): ManagedPolicyBootstrap {
  return new ManagedPolicyBootstrap({
    readSettings: readLocalSettings,
    writeSettings: writeLocalSettings,
    writeClientId: writeLocalClientId,
    ...(noteAutoConnect ? { noteAutoConnect } : {})
  });
}

function createLiveTarget(initialClientId: string) {
  let clientId = initialClientId;
  const enrolledTickets: string[] = [];
  let rebuildCount = 0;
  const appliedSettings: FluxIQSettings[] = [];
  const callOrder: string[] = [];

  const target: ManagedPolicyLiveTarget = {
    currentClientId: () => clientId,
    applySettings: (next) => {
      appliedSettings.push(next);
      callOrder.push("applySettings");
    },
    rebuildForClientId: async () => {
      rebuildCount += 1;
      callOrder.push("rebuildForClientId");
      return {
        connectWithTicket: async (ticket) => {
          enrolledTickets.push(ticket);
          callOrder.push(`connectWithTicket:${ticket}`);
        }
      };
    },
    connectWithTicket: async (ticket) => {
      enrolledTickets.push(ticket);
      callOrder.push(`connectWithTicket:${ticket}`);
    }
  };

  return {
    target,
    setClientId: (next: string) => {
      clientId = next;
    },
    enrolledTickets,
    appliedSettings,
    callOrder,
    rebuildCount: () => rebuildCount
  };
}

test("auto-enrols from valid chrome.storage.managed on startup, applies optional clientId, and never stores raw ticket", async () => {
  await withChromeEnv(async (env) => {
    const ticket = "fxet_startup_secret_ticket_001";
    env.localStore[STORAGE_KEYS.settings] = {
      ...defaultSettings(),
      captureSnapshots: false,
      captureInputValues: false
    };
    Object.assign(env.managedStore, {
      gatewayUrl: "wss://gateway.managed.example/client",
      coreApiUrl: "https://core.managed.example",
      enrolmentTicket: ticket,
      clientId: "managed-container-01",
      autoReconnect: false
    });

    const bootstrap = createBootstrap();
    const prepared = await bootstrap.prepareStartup();
    assert.ok(prepared, "valid unconsumed managed policy prepares startup enrolment");
    assert.equal(prepared.policy.clientId, "managed-container-01");
    assert.equal(prepared.policy.autoReconnect, false);
    assert.equal(prepared.digest, sha256(ticket));

    const savedSettings = env.localStore[STORAGE_KEYS.settings] as FluxIQSettings;
    assert.equal(savedSettings.gatewayUrl, "wss://gateway.managed.example/client");
    assert.equal(savedSettings.coreApiUrl, "https://core.managed.example");
    assert.equal(savedSettings.autoReconnect, false);
    assert.equal(savedSettings.captureSnapshots, false, "existing capture preferences stay intact");
    assert.equal(savedSettings.captureInputValues, false);
    assert.equal(env.localStore[STORAGE_KEYS.clientId], "managed-container-01");

    const connectedTickets: string[] = [];
    const committed = await bootstrap.commitPreparedStartup(prepared, {
      connectWithTicket: async (enrolmentTicket) => {
        connectedTickets.push(enrolmentTicket);
      }
    });
    assert.equal(committed, true);
    assert.deepEqual(connectedTickets, [ticket]);
    assert.equal(env.localStore[STORAGE_KEYS.managedTicketDigest], sha256(ticket));
    assert.equal(JSON.stringify(env.localStore).includes(ticket), false, "raw ticket must never appear in chrome.storage.local");
  });
});

test("omitting optional clientId and autoReconnect preserves existing clientId and defaults autoReconnect to true", async () => {
  await withChromeEnv(async (env) => {
    const ticket = "fxet_optional_fields_ticket";
    env.localStore[STORAGE_KEYS.clientId] = "existing-client-id";
    env.localStore[STORAGE_KEYS.settings] = { ...defaultSettings(), autoReconnect: false };
    Object.assign(env.managedStore, {
      gatewayUrl: "ws://127.0.0.1:4777/client",
      coreApiUrl: "http://127.0.0.1:3000",
      enrolmentTicket: ticket
    });

    const bootstrap = createBootstrap();
    const prepared = await bootstrap.prepareStartup();
    assert.ok(prepared);
    assert.equal(prepared.policy.clientId, undefined);
    assert.equal(prepared.policy.autoReconnect, true);
    assert.equal(env.localStore[STORAGE_KEYS.clientId], "existing-client-id", "existing clientId is preserved when policy omits it");
    assert.equal((env.localStore[STORAGE_KEYS.settings] as FluxIQSettings).autoReconnect, true);
  });
});

test("idempotency: restarting with the same enrolmentTicket does not re-enrol or overwrite an active session", async () => {
  await withChromeEnv(async (env) => {
    const ticket = "fxet_idempotent_ticket_abc";
    Object.assign(env.managedStore, {
      gatewayUrl: "ws://127.0.0.1:4777/client",
      coreApiUrl: "http://127.0.0.1:3000",
      enrolmentTicket: ticket,
      clientId: "container-a"
    });

    const firstWorker = createBootstrap();
    const firstLive = createLiveTarget("container-a");
    const firstResult = await firstWorker.sync(firstLive.target);
    assert.deepEqual(firstResult, { enrolled: true, digest: sha256(ticket) });
    assert.deepEqual(firstLive.enrolledTickets, [ticket]);

    const activeSession = {
      clientId: "container-a",
      token: "issued-gateway-token-999",
      sessionId: "sess-1",
      projectId: "proj-1"
    };
    env.localStore[STORAGE_KEYS.session] = activeSession;

    const restartedWorker = createBootstrap();
    const startupPrepared = await restartedWorker.prepareStartup();
    assert.equal(startupPrepared, undefined, "restarted worker skips already-consumed ticket");

    const secondLive = createLiveTarget("container-a");
    const changeResult = await restartedWorker.sync(secondLive.target);
    assert.deepEqual(changeResult, { enrolled: false, reason: "already_consumed" });
    assert.deepEqual(secondLive.enrolledTickets, []);
    assert.deepEqual(env.localStore[STORAGE_KEYS.session], activeSession, "active session is never overwritten");
  });
});

test("rotating to a NEW enrolmentTicket via chrome.storage.onChanged (areaName === 'managed') re-enrols cleanly and ignores other areas", async () => {
  await withChromeEnv(async (env) => {
    const ticket1 = "fxet_rotate_one";
    const ticket2 = "fxet_rotate_two";
    Object.assign(env.managedStore, {
      gatewayUrl: "ws://127.0.0.1:4777/client",
      coreApiUrl: "http://127.0.0.1:3000",
      enrolmentTicket: ticket1,
      clientId: "container-v1"
    });

    let autoConnectNoted = 0;
    const bootstrap = createBootstrap(async () => {
      autoConnectNoted += 1;
    });
    const live = createLiveTarget("container-v1");

    const pendingSyncs: Promise<unknown>[] = [];
    const attached = attachManagedPolicyChangeListener(() => {
      pendingSyncs.push(bootstrap.sync(live.target));
    });
    assert.equal(attached, true);

    assert.equal((await bootstrap.sync(live.target)).enrolled, true);
    assert.deepEqual(live.enrolledTickets, [ticket1]);
    assert.equal(autoConnectNoted, 1);

    env.emitStorageChange("local", { [STORAGE_KEYS.settings]: { newValue: {} } });
    env.emitStorageChange("session", { foo: { newValue: "bar" } });
    assert.equal(pendingSyncs.length, 0);

    Object.assign(env.managedStore, {
      gatewayUrl: "wss://gateway-2.example/client",
      coreApiUrl: "https://core-2.example",
      enrolmentTicket: ticket2,
      clientId: "container-v2",
      autoReconnect: false
    });
    env.emitStorageChange("managed", {
      enrolmentTicket: { oldValue: ticket1, newValue: ticket2 },
      clientId: { oldValue: "container-v1", newValue: "container-v2" }
    });
    env.emitStorageChange("managed", {
      gatewayUrl: { newValue: "wss://gateway-2.example/client" }
    });

    await Promise.all(pendingSyncs);
    assert.equal(live.rebuildCount(), 1, "rebuilds connection once when clientId changes");
    assert.deepEqual(live.enrolledTickets, [ticket1, ticket2]);
    assert.equal(autoConnectNoted, 2);
    assert.equal(env.localStore[STORAGE_KEYS.clientId], "container-v2");
    assert.equal(env.localStore[STORAGE_KEYS.managedTicketDigest], sha256(ticket2));
    assert.equal((env.localStore[STORAGE_KEYS.settings] as FluxIQSettings).gatewayUrl, "wss://gateway-2.example/client");
    assert.equal((env.localStore[STORAGE_KEYS.settings] as FluxIQSettings).autoReconnect, false);
    assert.equal(JSON.stringify(env.localStore).includes(ticket1), false);
    assert.equal(JSON.stringify(env.localStore).includes(ticket2), false);
  });
});

test("graceful no-op when chrome.storage.managed is absent, empty, throws, or has invalid URLs/ticket", async () => {
  await withChromeEnv(async (env) => {
    const bootstrap = createBootstrap();
    const live = createLiveTarget("client-1");

    env.setManagedAbsent(true);
    assert.deepEqual(await readManagedPolicy(), { status: "unavailable", reason: "managed_storage_unavailable" });
    assert.deepEqual(await bootstrap.sync(live.target), { enrolled: false, reason: "unavailable" });
    assert.equal(attachManagedPolicyChangeListener(() => undefined, {}), false);

    env.setManagedAbsent(false);
    assert.deepEqual(await readManagedPolicy(), { status: "empty_or_invalid" });
    assert.deepEqual(await bootstrap.sync(live.target), { enrolled: false, reason: "empty_or_invalid" });

    env.setManagedGetError(new Error("Managed policy not supported"), "sync");
    assert.equal((await readManagedPolicy()).status, "unavailable");
    assert.deepEqual(await bootstrap.sync(live.target), { enrolled: false, reason: "unavailable" });

    env.setManagedGetError(new Error("Managed policy read failed"), "async");
    assert.equal((await readManagedPolicy()).status, "unavailable");
    assert.deepEqual(await bootstrap.sync(live.target), { enrolled: false, reason: "unavailable" });
    env.setManagedGetError(undefined);

    const invalidCases: Array<Record<string, unknown>> = [
      { gatewayUrl: "http://127.0.0.1:4777/client", coreApiUrl: "http://127.0.0.1:3000", enrolmentTicket: "t" },
      { gatewayUrl: "ws://127.0.0.1:4777/client", coreApiUrl: "ws://127.0.0.1:3000", enrolmentTicket: "t" },
      { gatewayUrl: "not-a-url", coreApiUrl: "http://127.0.0.1:3000", enrolmentTicket: "t" },
      { gatewayUrl: "ws:///client", coreApiUrl: "http://127.0.0.1:3000", enrolmentTicket: "t" },
      { gatewayUrl: "ws://127.0.0.1:4777/client", coreApiUrl: "http://127.0.0.1:3000", enrolmentTicket: "   " },
      { gatewayUrl: "ws://127.0.0.1:4777/client", coreApiUrl: "http://127.0.0.1:3000", enrolmentTicket: "t", autoReconnect: "yes" },
      { gatewayUrl: "ws://127.0.0.1:4777/client", coreApiUrl: "http://127.0.0.1:3000", enrolmentTicket: "t", clientId: 42 },
      { gatewayUrl: "ws://127.0.0.1:4777/client", coreApiUrl: "http://127.0.0.1:3000", enrolmentTicket: "t", disablePageWorldHooks: "yes" }
    ];
    for (const bad of invalidCases) {
      assert.equal(parseManagedPolicy(bad), undefined);
      for (const key of Object.keys(env.managedStore)) delete env.managedStore[key];
      Object.assign(env.managedStore, bad);
      assert.deepEqual(await bootstrap.sync(live.target), { enrolled: false, reason: "empty_or_invalid" });
    }

    assert.deepEqual(env.localStore, {}, "nothing is persisted on invalid or unavailable managed policy");
    assert.deepEqual(live.enrolledTickets, []);
  });
});

test("computeTicketDigest produces standard lowercase SHA-256 hex", async () => {
  const ticket = "fxet_digest_check_value";
  assert.equal(await computeTicketDigest(ticket), sha256(ticket));
});
