// t1124: a cleared way out the Flow's durable state failed to keep is recorded
// as the build memories' failures are, and the Flow's next call carries it on
// its diagnostic (`../../../tools.ts`).

import assert from "node:assert/strict";
import test from "node:test";
import type { AutomationStudioDomainBuildState } from "fluxiq/automation";
import type { JsonObject } from "fluxiq/core";
import { createWebAutomationClearedWayOuts } from "../../../../../cleared-way-outs";
import { createWebAutomationLlmEvidenceRuntime } from "../../..";
import { ledgerCall, ledgerPage } from "./ledger";

test("a way out the Flow's state failed to keep is said on the Flow's next call, with its reason (t1124)", async () => {
  const full = (): Error => Object.assign(new Error("no space left on the device"), { code: "ENOSPC" });
  // The way outs' store fails; the build memories' store keeps everything.
  const failing: AutomationStudioDomainBuildState = { domainId: "web-automation", get: async () => undefined, put: async () => { throw full(); }, drop: async () => { throw full(); } };
  const kept = new Map<string, unknown>();
  const working: AutomationStudioDomainBuildState = {
    domainId: "web-automation",
    get: async () => undefined,
    put: async (_scope, key, value) => { kept.set(key, value); },
    drop: async (_scope, key) => kept.delete(key)
  };
  const wayOuts = createWebAutomationClearedWayOuts(() => failing);
  wayOuts.keep({ url: "https://ledger.test/entries", element: { tagName: "button", visibleText: "Close" } }, { projectId: "project.ledger", flowId: "flow.ledger" });
  await wayOuts.settled();

  const page = ledgerPage();
  const runtime = createWebAutomationLlmEvidenceRuntime(page.gateway, wayOuts, () => working);
  const opened = await ledgerCall(runtime, "call.opening", { node: "web.output.dom-capture_snapshot", parameters: {}, consequences: [] }, "fresh");
  const diagnostic = (opened as { diagnostic?: JsonObject }).diagnostic;
  assert.deepEqual(diagnostic?.buildStateUnsaved, ["web.cleared-way-outs"]);
  assert.deepEqual(diagnostic?.buildStateReasons, ["ENOSPC"]);
});
