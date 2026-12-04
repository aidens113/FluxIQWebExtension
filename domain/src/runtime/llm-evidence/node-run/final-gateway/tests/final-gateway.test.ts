import assert from "node:assert/strict";
import test from "node:test";
import type { JsonObject } from "fluxiq/core";
import type { WebLlmEvidenceGateway } from "../../../capture";
import { webNodeFinalGateway } from "..";

type Command = Parameters<WebLlmEvidenceGateway["executeAction"]>[1];

/** What reaches the host for one command sent through the final gateway. */
async function sent(actionType: string, parameters: JsonObject): Promise<Command> {
  const commands: Command[] = [];
  const gateway = webNodeFinalGateway({
    eligibleSessionIds: () => ["session.one"],
    executeAction: async (_sessionId, command) => {
      commands.push(command);
      return { status: "succeeded" };
    }
  });
  await gateway.executeAction("session.one", { actionType, parameters, metadata: { callId: "call.one" } });
  assert.equal(commands.length, 1);
  return commands[0]!;
}

test("a command that can land on a check is sent with its check allowance on top of its own timeout", async () => {
  for (const [actionType, parameters] of [["web.dom.click", { timeoutMs: 1_200 }], ["web.dom.keypress", { key: "Enter", timeoutMs: 1_200 }]] as const) {
    const command = await sent(actionType, parameters);
    assert.deepEqual(command.parameters, { ...parameters, timeoutMs: 16_200, checkWaitMs: 15_000 }, actionType);
    assert.deepEqual(command.metadata, { callId: "call.one" }, "everything else goes out as the call wrote it");
  }
});

test("a command that already carries the allowance, or lands on nothing, is sent as it is", async () => {
  const once = (await sent("web.dom.click", { timeoutMs: 1_200 })).parameters;
  assert.deepEqual((await sent("web.dom.click", once)).parameters, once);
  assert.deepEqual((await sent("web.dom.type", { text: "Fixed value", timeoutMs: 1_200 })).parameters, { text: "Fixed value", timeoutMs: 1_200 });
});

test("the session and capture readers are the host's own, and an absent one stays absent", () => {
  const bare = webNodeFinalGateway({ eligibleSessionIds: () => ["session.one"], executeAction: async () => ({ status: "succeeded" }) });
  assert.deepEqual(bare.eligibleSessionIds(), ["session.one"]);
  assert.equal(Object.hasOwn(bare, "structureDetectionSessionIds"), false);
  assert.equal(Object.hasOwn(bare, "readDatasetCaptureRecords"), false);
  const host = { ids: ["session.two"], eligibleSessionIds: () => [], structureDetectionSessionIds() { return this.ids; }, executeAction: async () => ({ status: "succeeded" as const }) };
  assert.deepEqual(webNodeFinalGateway(host).structureDetectionSessionIds?.(), ["session.two"]);
});
