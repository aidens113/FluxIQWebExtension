// t1125: this runtime keeps each build's memories for as long as the build
// runs, with no count of builds, and lets them go when Core says the build
// ended (`buildEnded`, Core `domain-build-state/build-ended.ts`). Anything it
// needs afterwards it reads from Core's store again.

import assert from "node:assert/strict";
import test from "node:test";
import { runAutomationStudioDomainBuild } from "fluxiq/automation";
import { createWebAutomationLlmEvidenceRuntime } from "../../..";
import { toolExecution } from "../../../capture";
import { createWebLlmRepeatedRefusals } from "../../../repeated-refusal";
import { toolRejection } from "../../../tool-rejection";
import { coreBuildStateOwner, coreBuildStateStore, countingBuildStateStore } from "../../../node-run/build-state/tests/core-store";
import { ledgerCall, ledgerPage } from "./ledger";

const LEDGER_BUILD = { projectId: "project.ledger", flowId: "flow.ledger", buildId: "build.ledger" };
const LOOK = { node: "web.output.dom-capture_snapshot", parameters: {}, consequences: [] };

test("once Core says a build ended, this process holds nothing of it, and the build's next call reads Core's store again", async () => {
  const { store, reads } = countingBuildStateStore();
  const runtime = createWebAutomationLlmEvidenceRuntime(ledgerPage().gateway, undefined, () => store);
  await ledgerCall(runtime, "call.opening", LOOK, "fresh");
  const opened = reads.count;
  assert.ok(opened > 0, "the build's first call reads its memories once");
  await ledgerCall(runtime, "call.second", LOOK);
  assert.equal(reads.count, opened, "a build this process holds is never read back");

  assert.equal(typeof runtime.buildEnded, "function");
  await runtime.buildEnded?.(LEDGER_BUILD);
  await ledgerCall(runtime, "call.third", LOOK);
  assert.equal(reads.count, opened * 2, "every memory of the ended build was let go here, and is read from the store again");
});

test("over Core's own build life the build's memories are written while it runs and gone from the store and this process once it ends", async () => {
  const owner = coreBuildStateOwner();
  const { store, reads } = countingBuildStateStore(coreBuildStateStore(owner));
  const runtime = createWebAutomationLlmEvidenceRuntime(ledgerPage().gateway, undefined, () => store);
  const scope = { ...LEDGER_BUILD };
  await runAutomationStudioDomainBuild({ store: owner.programs.automationStudio.domainBuildState, domain: runtime, build: LEDGER_BUILD }, async () => {
    await ledgerCall(runtime, "call.opening", LOOK, "fresh");
    assert.notEqual(await store.get(scope, "web.printed-handles"), undefined, "written through while the build runs");
  });
  assert.equal(await store.get(scope, "web.printed-handles"), undefined, "Core dropped the build's values when it ended");
  const before = reads.count;
  await ledgerCall(runtime, "call.after", LOOK);
  assert.ok(reads.count > before, "nothing of the ended build was still held here");
});

test("a repeated refusal is noticed in each of forty builds at once, and a build Core ended starts its count again", () => {
  const refusals = createWebLlmRepeatedRefusals();
  const refused = () => toolExecution(toolRejection("target_unobserved"), false, "web.action.rejected.target_unobserved");
  const scopes = Array.from({ length: 40 }, (_, n) => ["project.ledger", "flow.ledger", `build.${n}`, ""].join("\u0000"));
  for (const scope of scopes) refusals.answered(scope, "web.run_node", refused());
  for (const scope of scopes) assert.equal(refusals.answered(scope, "web.run_node", refused()).repeatedAnswer, 2, scope);

  refusals.ended({ projectId: "project.ledger", flowId: "flow.ledger", buildId: "build.0" });
  assert.equal(refusals.answered(scopes[0]!, "web.run_node", refused()).repeatedAnswer, undefined);
  assert.equal(refusals.answered(scopes[1]!, "web.run_node", refused()).repeatedAnswer, 3);
});
