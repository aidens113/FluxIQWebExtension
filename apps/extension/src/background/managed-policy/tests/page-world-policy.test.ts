import assert from "node:assert/strict";
import test from "node:test";
import { parseDisablePageWorldHooks, parseManagedPolicy, readManagedPageWorldPolicy, readManagedPolicy } from "../index";

test("parseDisablePageWorldHooks parses independently of enrolment fields and defaults to false", () => {
  assert.equal(parseDisablePageWorldHooks(undefined), false);
  assert.equal(parseDisablePageWorldHooks({}), false);
  assert.equal(parseDisablePageWorldHooks({ disablePageWorldHooks: false }), false);
  assert.equal(parseDisablePageWorldHooks({ disablePageWorldHooks: "true" }), false);
  assert.equal(parseDisablePageWorldHooks({ disablePageWorldHooks: true }), true);

  const parsedDefault = parseManagedPolicy({
    gatewayUrl: "ws://127.0.0.1:4777/client",
    coreApiUrl: "http://127.0.0.1:3000",
    enrolmentTicket: "fxet_1"
  });
  assert.equal(parsedDefault?.disablePageWorldHooks, false);

  const parsedDisabled = parseManagedPolicy({
    gatewayUrl: "ws://127.0.0.1:4777/client",
    coreApiUrl: "http://127.0.0.1:3000",
    enrolmentTicket: "fxet_1",
    disablePageWorldHooks: true
  });
  assert.equal(parsedDisabled?.disablePageWorldHooks, true);
});

test("readManagedPageWorldPolicy reads chrome.storage.managed defensively", async () => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, "chrome");
  const managedStore: Record<string, unknown> = {};
  let absent = false;
  let errorMode: "none" | "async" = "none";

  Object.defineProperty(globalThis, "chrome", {
    configurable: true,
    value: {
      storage: {
        get managed() {
          if (absent) return undefined;
          return {
            get: async (keys: string[]) => {
              if (errorMode === "async") throw new Error("boom");
              const out: Record<string, unknown> = {};
              for (const key of keys) {
                if (Object.hasOwn(managedStore, key)) out[key] = structuredClone(managedStore[key]);
              }
              return out;
            }
          };
        }
      }
    }
  });

  try {
    managedStore.disablePageWorldHooks = true;
    assert.deepEqual(await readManagedPageWorldPolicy(), { status: "ready", disablePageWorldHooks: true });

    managedStore.disablePageWorldHooks = false;
    assert.deepEqual(await readManagedPageWorldPolicy(), { status: "ready", disablePageWorldHooks: false });

    absent = true;
    assert.deepEqual(await readManagedPageWorldPolicy(), { status: "unavailable", reason: "managed_storage_unavailable" });

    absent = false;
    errorMode = "async";
    assert.equal((await readManagedPageWorldPolicy()).status, "unavailable");
  } finally {
    if (previous) Object.defineProperty(globalThis, "chrome", previous);
    else Reflect.deleteProperty(globalThis, "chrome");
  }
});

test("unresponsive chrome.storage.managed.get does not deadlock startup and invokes onLateSettle if policy arrives later", async () => {
  let resolvePageWorld!: (value: Record<string, unknown>) => void;
  const hangingPageWorldArea = {
    get: () => new Promise<Record<string, unknown>>((resolve) => {
      resolvePageWorld = resolve;
    })
  };
  let lateCount = 0;
  const pageWorldResult = await readManagedPageWorldPolicy(hangingPageWorldArea, {
    timeoutMs: 20,
    onLateSettle: () => {
      lateCount += 1;
    }
  });
  assert.deepEqual(pageWorldResult, { status: "unavailable", reason: "managed_storage_unresponsive" });
  assert.equal(lateCount, 0);

  resolvePageWorld({ disablePageWorldHooks: true });
  await new Promise((resolve) => setTimeout(resolve, 10));
  assert.equal(lateCount, 1);

  let resolveEnrol!: (value: Record<string, unknown>) => void;
  const hangingEnrolArea = {
    get: () => new Promise<Record<string, unknown>>((resolve) => {
      resolveEnrol = resolve;
    })
  };
  const enrolResult = await readManagedPolicy(hangingEnrolArea, {
    timeoutMs: 20,
    onLateSettle: () => {
      lateCount += 1;
    }
  });
  assert.deepEqual(enrolResult, { status: "unavailable", reason: "managed_storage_unresponsive" });

  // Empty late settlement should not trigger an extra sync.
  resolveEnrol({});
  await new Promise((resolve) => setTimeout(resolve, 10));
  assert.equal(lateCount, 1);
});
