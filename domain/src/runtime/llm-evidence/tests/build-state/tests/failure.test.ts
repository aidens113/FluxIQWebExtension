// t1124: a build memory Core's durable build state fails to keep is no longer
// swallowed. The call that wrote it carries the failure on its diagnostic,
// which Core records on the call's row of the run (`fluxiq`
// `runtime/llm/evidence-loop/call-record.ts`), and the call itself stands:
// this process's memory still answers, as it did before the store existed.

import assert from "node:assert/strict";
import test from "node:test";
import type { AutomationStudioDomainBuildState } from "fluxiq/automation";
import type { JsonObject } from "fluxiq/core";
import { createWebAutomationLlmEvidenceRuntime } from "../../..";
import { shownHandle } from "../../../page-view/tests/shown-page-lines";
import { ledgerCall, ledgerPage } from "./ledger";

/** Core's store on a host whose storage has failed: nothing it is asked to keep is kept. */
function failedStorage(): AutomationStudioDomainBuildState {
  const full = () => Object.assign(new Error("no space left on the device"), { code: "ENOSPC" });
  return { domainId: "web-automation", get: async () => undefined, put: async () => { throw full(); }, drop: async () => { throw full(); } };
}

test("a build memory the store fails to keep is recorded on the call that wrote it, with its reason, and the call stands (t1124)", async () => {
  const page = ledgerPage();
  const runtime = createWebAutomationLlmEvidenceRuntime(page.gateway, undefined, () => failedStorage());
  const opened = await ledgerCall(runtime, "call.opening", { node: "web.output.dom-capture_snapshot", parameters: {}, consequences: [] }, "fresh");
  const diagnostic = (opened as { diagnostic?: JsonObject }).diagnostic;
  assert.ok(diagnostic !== undefined, `the failure is on the call's record: ${JSON.stringify(opened).slice(0, 300)}`);
  const unsaved = diagnostic.buildStateUnsaved as string[];
  const reasons = diagnostic.buildStateReasons as string[];
  assert.ok(unsaved.includes("web.printed-handles"), `the memory that was not kept is named: ${JSON.stringify(diagnostic)}`);
  assert.equal(reasons.length, unsaved.length);
  assert.ok(reasons.every((reason) => reason === "ENOSPC"));

  // This process still holds what it printed, so the press lands on its own control.
  const pressed = await ledgerCall(runtime, "call.post", { node: "web.output.dom-click", parameters: { target: { handle: shownHandle(opened.evidence, "Post entry") } }, consequences: [] });
  assert.equal(pressed.resultCode, "web.action.succeeded", JSON.stringify(pressed.evidence).slice(0, 300));
  assert.deepEqual(new Set(page.clicked), new Set(["#post"]));
});
