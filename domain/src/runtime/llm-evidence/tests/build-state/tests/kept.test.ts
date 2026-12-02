// t1124: a call whose build memories Core's store all kept says nothing about
// build state on its diagnostic (the control for `./failure.test.ts`).

import assert from "node:assert/strict";
import test from "node:test";
import type { AutomationStudioDomainBuildState } from "fluxiq/automation";
import type { JsonObject, JsonValue } from "fluxiq/core";
import { createWebAutomationLlmEvidenceRuntime } from "../../..";
import { ledgerCall, ledgerPage } from "./ledger";

test("a call whose memories were all kept carries no build state diagnostic", async () => {
  const page = ledgerPage();
  const kept = new Map<string, JsonValue>();
  const store: AutomationStudioDomainBuildState = {
    domainId: "web-automation",
    get: async (_scope, key) => kept.get(key),
    put: async (_scope, key, value) => { kept.set(key, value); },
    drop: async (_scope, key) => kept.delete(key)
  };
  const runtime = createWebAutomationLlmEvidenceRuntime(page.gateway, undefined, () => store);
  const opened = await ledgerCall(runtime, "call.opening", { node: "web.output.dom-capture_snapshot", parameters: {}, consequences: [] }, "fresh");
  assert.ok(kept.has("web.printed-handles"));
  assert.equal((opened as { diagnostic?: JsonObject }).diagnostic?.buildStateUnsaved, undefined);
});
