// The extension's outbox store: the offline queue kept in a session-long
// storage area, never in `chrome.storage.local`, its head under one key and each
// queued message under its own, and read through the saved-state readers so a
// malformed head or entry is repaired rather than thrown.

import assert from "node:assert/strict";
import test from "node:test";

import { ClientGatewayOutbox, clientGatewayMemoryArea, createClientGatewayMessage, type ClientGatewayStorageArea } from "@fluxiq/client-gateway-websocket";
import { gatewayActionResultFromBrowserResult, type WebAutomationActionResult } from "@fluxiq-web-extension/domain/client";
import type { AutomationStudioTargetActionabilityRecord } from "fluxiq/automation/actionability";
import { extensionOutbox, extensionOutboxStore } from "../index";

const OUTBOX_STORAGE_KEY = "fluxiq.outbox";
const entryKey = (sequence: number): string => `fluxiq.outbox.entry.${sequence}`;

const binding = { session: "lineage-1", projectId: "project-1", recordingId: null };
const result = (commandId: string) => ({ binding, message: createClientGatewayMessage("client.action_result", { commandId, status: "succeeded" }) });

// A storage area that copies every value as JSON on the way in and on the way out, the way browser storage does, and
// counts what each call moves and whether a read took the whole area.
function copyingArea() {
  const items = new Map<string, string>();
  const meter = { wholeReads: 0, bytes: 0 };
  const out = (keys: Iterable<string>): Record<string, unknown> => {
    const found: Record<string, unknown> = {};
    for (const key of keys) {
      const stored = items.get(key);
      if (stored === undefined) continue;
      meter.bytes += stored.length;
      found[key] = JSON.parse(stored);
    }
    return found;
  };
  const area: ClientGatewayStorageArea = {
    get: async (keys) => {
      if (keys === null) meter.wholeReads += 1;
      return out(keys ?? items.keys());
    },
    set: async (values) => {
      for (const [key, value] of Object.entries(values)) {
        const stored = JSON.stringify(value);
        meter.bytes += stored.length;
        items.set(key, stored);
      }
    },
    remove: async (keys) => {
      for (const key of typeof keys === "string" ? [keys] : keys) items.delete(key);
    }
  };
  return { area, meter, keys: () => [...items.keys()] };
}

test("an empty area reads as an empty head and no entries", async () => {
  const store = extensionOutboxStore(clientGatewayMemoryArea());
  assert.deepEqual(await store.head(), {});
  assert.deepEqual(await store.entries(), []);
  assert.equal(await store.entry(0), undefined);
});

test("the head is written under the outbox key and each entry under its own key, and both are read back", async () => {
  const area = clientGatewayMemoryArea();
  const store = extensionOutboxStore(area);
  const head = { lineage: "lineage-1", held: { first: 0, next: 2, count: 2, bytes: 200 } };
  const [first, second] = [result("cmd-1"), result("cmd-2")];
  await store.write(head, { sequence: 0, entry: first });
  await store.write(head, { sequence: 1, entry: second });
  assert.deepEqual(Object.keys(await area.get(null)).sort(), [OUTBOX_STORAGE_KEY, entryKey(0), entryKey(1)]);
  assert.deepEqual(await store.head(), head);
  assert.deepEqual(await store.entry(1), second);
  assert.deepEqual(await store.entries(), [{ sequence: 0, entry: first }, { sequence: 1, entry: second }]);
  await store.remove([0]);
  assert.deepEqual(Object.keys(await area.get(null)).sort(), [OUTBOX_STORAGE_KEY, entryKey(1)]);
});

test("entries read back in the order of their numbers, not of their keys' spelling", async () => {
  const store = extensionOutboxStore(clientGatewayMemoryArea());
  for (const sequence of [10, 9, 100]) await store.write({}, { sequence, entry: result(`cmd-${sequence}`) });
  assert.deepEqual((await store.entries()).map(({ sequence }) => sequence), [9, 10, 100]);
});

test("B-3: a queued event writes the head and its own entry and reads the head alone, the 12,000th like the first", async () => {
  const { area, meter, keys } = copyingArea();
  const outbox = extensionOutbox(area);
  await outbox.setLineage("lineage-1");
  const wholeReads = meter.wholeReads;
  const cost: number[] = [];
  const started = performance.now();
  for (let index = 0; index < 12_000; index += 1) {
    const before = meter.bytes;
    await outbox.enqueue(createClientGatewayMessage("client.state_update", { state: { step: index } }), binding);
    cost.push(meter.bytes - before);
    // Said early too, so a store that reads its area whole for each event fails here and not after twelve thousand reads of it.
    if (index === 9) assert.equal(meter.wholeReads, wholeReads, "no queued event reads the whole storage area");
  }
  const elapsed = performance.now() - started;
  assert.equal(await outbox.size(), 12_000);
  assert.equal(keys().length, 12_001);
  assert.equal(meter.wholeReads, wholeReads, "no queued event reads the whole storage area");
  // What the last event moves through storage is what the first moved, a few digits of the head's numbers aside.
  assert.ok(cost.at(-1)! < cost[0]! + 64, `the 12,000th event moved ${cost.at(-1)} bytes, the first ${cost[0]}`);
  console.log(`B-3 extension store: 12000 enqueued, ${Math.round(meter.bytes / 1024)} KB moved, ${Math.round(elapsed)} ms`);
  const delivered: number[] = [];
  await outbox.flush(binding, async (message) => {
    delivered.push((message.payload as { state: { step: number } }).state.step);
  });
  assert.equal(delivered.length, 12_000);
  assert.deepEqual(delivered.slice(0, 3), [0, 1, 2]);
  assert.equal(delivered.at(-1), 11_999);
  assert.deepEqual(keys(), [OUTBOX_STORAGE_KEY], "a delivered queue leaves only its head");
});

test("the store serves the Core outbox: a queued message survives a second outbox over the same area", async () => {
  const area = clientGatewayMemoryArea();
  const first = new ClientGatewayOutbox(extensionOutboxStore(area));
  await first.setLineage("lineage-1");
  await first.enqueue(createClientGatewayMessage("client.action_result", { commandId: "cmd-1", status: "succeeded" }), binding);
  // A restarted service worker builds a new outbox over the same session storage.
  const second = new ClientGatewayOutbox(extensionOutboxStore(area));
  assert.equal(await second.size(), 1);
  assert.equal(await second.lineage(), "lineage-1");
  assert.equal((await second.actionResult("cmd-1", "lineage-1"))?.status, "succeeded");
});

test("the offline queue keeps every event while its bytes fit, however many there are", async () => {
  const outbox = extensionOutbox(clientGatewayMemoryArea());
  await outbox.setLineage("lineage-1");
  for (let index = 0; index < 1_100; index += 1) {
    await outbox.enqueue(createClientGatewayMessage("client.action_result", { commandId: `cmd-${index}`, status: "succeeded" }), binding);
  }
  assert.equal(await outbox.size(), 1_100);
  assert.equal(await outbox.lost(), undefined);
  const delivered: string[] = [];
  await outbox.flush(binding, async (message) => {
    delivered.push((message.payload as { commandId: string }).commandId);
  });
  assert.equal(delivered.length, 1_100);
  assert.equal(delivered[0], "cmd-0", "the oldest is delivered, first");
});

test("past its byte budget the queue drops the oldest and declares the loss", async () => {
  const holder = globalThis as { chrome?: unknown };
  const previous = holder.chrome;
  holder.chrome = { storage: { session: { QUOTA_BYTES: 5_000 } } };
  try {
    const outbox = extensionOutbox(clientGatewayMemoryArea());
    for (let index = 0; index < 100; index += 1) {
      await outbox.enqueue(createClientGatewayMessage("client.action_result", { commandId: `cmd-${index}`, status: "succeeded" }), binding);
    }
    const size = await outbox.size();
    assert.ok(size > 0 && size < 100);
    assert.deepEqual(await outbox.lost(), { count: 100 - size, byReason: { byte_budget: 100 - size } });
  } finally {
    holder.chrome = previous;
  }
});

test("a malformed entry is removed and reported by field name only, and the entries beside it are kept", async () => {
  const area = clientGatewayMemoryArea();
  const kept = result("cmd-1");
  await area.set({ [OUTBOX_STORAGE_KEY]: { lineage: "lineage-1" }, [entryKey(0)]: kept, [entryKey(1)]: { binding: "broken", message: null } });
  const reports: string[] = [];
  const store = extensionOutboxStore(area, { onRepaired: (fields) => reports.push(fields.join(",")) });
  assert.deepEqual(await store.entries(), [{ sequence: 0, entry: kept }]);
  assert.deepEqual(reports, ["outbox.entries"]);
  assert.deepEqual(Object.keys(await area.get(null)).sort(), [OUTBOX_STORAGE_KEY, entryKey(0)]);
  // The next read is clean.
  await store.entries();
  assert.deepEqual(reports, ["outbox.entries"]);
});

test("a malformed entry read by its number reads as none and is removed", async () => {
  const area = clientGatewayMemoryArea();
  await area.set({ [entryKey(4)]: "not an entry" });
  const reports: string[][] = [];
  const store = extensionOutboxStore(area, { onRepaired: (fields) => reports.push(fields) });
  assert.equal(await store.entry(4), undefined);
  assert.deepEqual(reports, [["outbox.entries"]]);
  assert.deepEqual(await area.get(null), {});
});

test("a head that is not an object reads as empty, is written back, and the queue counts its stored entries again", async () => {
  const area = clientGatewayMemoryArea();
  await area.set({ [OUTBOX_STORAGE_KEY]: "not a queue", [entryKey(3)]: result("cmd-1"), [entryKey(5)]: result("cmd-2") });
  const reports: string[][] = [];
  const outbox = extensionOutbox(area, { onRepaired: (fields) => reports.push(fields) });
  assert.equal(await outbox.size(), 2);
  assert.deepEqual(reports, [["outbox"]]);
  // The next queued message takes a number past every stored one.
  await outbox.enqueue(result("cmd-3").message, binding);
  assert.deepEqual(Object.keys(await area.get(null)).sort(), [OUTBOX_STORAGE_KEY, entryKey(3), entryKey(5), entryKey(6)]);
  assert.equal(await outbox.size(), 3);
  assert.deepEqual(reports, [["outbox"]]);
});

test("a head whose count is unreadable keeps its lineage, and the queue counts its stored entries again", async () => {
  const area = clientGatewayMemoryArea();
  await area.set({ [OUTBOX_STORAGE_KEY]: { lineage: "lineage-1", held: { first: 0, next: "three" } }, [entryKey(0)]: result("cmd-1") });
  const reports: string[][] = [];
  const outbox = extensionOutbox(area, { onRepaired: (fields) => reports.push(fields) });
  assert.equal(await outbox.lineage(), "lineage-1");
  assert.equal(await outbox.size(), 1);
  assert.deepEqual(reports, [["outbox.held"]]);
});

test("measured controls survive the existing wire envelope and a serialized offline queue restart", async () => {
  const measurements: AutomationStudioTargetActionabilityRecord[] = [
    { actionable: true },
    { actionable: false, cause: "hidden" },
    { actionable: false, cause: "disabled" },
    { actionable: false, cause: "covered" }
  ];
  // The unchanged Core 0.18 durable result schema closes only these top keys.
  const oldWireKeys = new Set(["commandId", "status", "startedAt", "completedAt", "message", "target", "payload", "error", "clearedWait", "failure", "metadata"]);
  for (const measurement of measurements) {
    const raw: WebAutomationActionResult = {
      commandId: "queued.measured",
      actionType: "web.dom.click",
      status: measurement.actionable ? "succeeded" : "failed",
      validation: { status: measurement.actionable ? "passed" : "failed", expected: "measured target", actual: "measured target" },
      actionability: measurement,
      failure: measurement.actionable ? undefined : {
        category: "action_failed", code: "web.action.failed", retryable: true,
        stage: "execution", effect: "ambiguous"
      },
      startedAt: 1,
      finishedAt: 2
    };
    const before = JSON.stringify(raw);
    const wire = gatewayActionResultFromBrowserResult(raw);
    assert.ok(Object.keys(wire).every((key) => oldWireKeys.has(key)));
    assert.equal(Object.hasOwn(wire, "actionability"), false);
    assert.deepEqual(wire.payload?.actionability, measurement);
    assert.equal(JSON.stringify(raw), before, "mapping cannot mutate the digest's source");
    const area = clientGatewayMemoryArea();
    const first = new ClientGatewayOutbox(extensionOutboxStore(area));
    await first.setLineage(binding.session);
    await first.enqueue(createClientGatewayMessage("client.action_result", wire), binding);
    // Serialize the actual stored state, then reconstruct the old saved-state
    // reader and public outbox exactly as a new background worker does.
    await area.set(JSON.parse(JSON.stringify(await area.get(null))));
    const repairs: string[][] = [];
    const restarted = new ClientGatewayOutbox(extensionOutboxStore(area, { onRepaired: (fields) => repairs.push(fields) }));
    const replayed = await restarted.actionResult(wire.commandId, binding.session);
    assert.deepEqual(replayed, wire);
    assert.deepEqual(replayed?.payload?.actionability, measurement);
    assert.equal(replayed?.status, raw.status);
    assert.equal(replayed?.failure?.effect, measurement.actionable ? undefined : "ambiguous");
    assert.deepEqual(repairs, [], "optional payload metadata cannot invalidate a completed result");
  }
});

test("an unreadable optional browser control cannot erase the succeeded queued result", async () => {
  let reads = 0;
  const raw: WebAutomationActionResult = {
    commandId: "queued.unreadable", actionType: "web.dom.click", status: "succeeded",
    validation: { status: "passed", expected: "measured target", actual: "measured target" }, startedAt: 1, finishedAt: 2
  };
  Object.defineProperty(raw, "actionability", {
    enumerable: true,
    get() {
      reads += 1;
      throw new Error("Optional control is unreadable.");
    }
  });
  const wire = gatewayActionResultFromBrowserResult(raw);
  assert.equal(reads, 0);
  assert.equal(wire.status, "succeeded");
  assert.equal(Object.hasOwn(wire.payload ?? {}, "actionability"), false);
  const area = clientGatewayMemoryArea();
  const first = new ClientGatewayOutbox(extensionOutboxStore(area));
  await first.enqueue(createClientGatewayMessage("client.action_result", wire), binding);
  const restarted = new ClientGatewayOutbox(extensionOutboxStore(area));
  assert.deepEqual(await restarted.actionResult(wire.commandId, binding.session), wire);
});
