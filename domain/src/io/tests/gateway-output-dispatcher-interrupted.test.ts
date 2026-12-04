// A command the browser lost in flight reaches the dispatcher as a result whose
// payload says `interrupted` (plan B3). What the call did is never guessed: the
// dispatcher restates it as an `unknown` outcome carrying an `ambiguous` record,
// whether the act can last or not, which Core settles by looking at the page.
// Every command the dispatcher sends says whether its act can last (`lasting`),
// from this domain's effect floor.

import assert from "node:assert/strict";
import test from "node:test";
import type { FluxIQ, OutputDispatchResult } from "fluxiq";
import type { JsonObject } from "fluxiq/core";
import { webAutomationInterruptedActionResult } from "../../client/interrupted-action";
import { WEB_AUTOMATION_DOMAIN_ID } from "../../constants";
import { dispatchWebAutomationOutput } from "../gateway-output-dispatcher";

async function dispatchAnswered(outputId: string, payload: JsonObject): Promise<{ result: OutputDispatchResult<JsonObject>; sent: JsonObject[] }> {
  const answer = webAutomationInterruptedActionResult({ commandId: "cmd-1", actionType: outputId, startedAt: 1 }, 2);
  const sent: JsonObject[] = [];
  const fluxiq = {
    programs: {
      clientGateway: {
        snapshot: () => ({
          sessions: [{ sessionId: "session.one", clientId: "client.one", status: "ready", clientType: "extension", capabilities: [{ id: "web.actions", actionTypes: [outputId], metadata: { domainId: "web-automation" } }] }]
        })
      },
      automationStudioClientGateway: {
        executeAction: async (_sessionId: string, command: JsonObject) => {
          sent.push(command);
          return answer;
        }
      }
    }
  } as unknown as FluxIQ;
  return { result: await dispatchWebAutomationOutput(fluxiq, { domainId: WEB_AUTOMATION_DOMAIN_ID, outputId, payload }), sent };
}

test("an interrupted press reaches Core as an uncertain outcome, and was sent as one that can last", async () => {
  const { result, sent } = await dispatchAnswered("web.dom.click", { selector: "#add" });
  assert.equal(result.ok, false);
  assert.equal(result.status, "unknown");
  assert.equal(result.failure?.effect, "ambiguous");
  assert.equal((result.payload?.result as JsonObject).status, "interrupted");
  assert.deepEqual(sent.map((command) => command.lasting), [true]);
});

test("an interrupted act that cannot last reaches Core as unknown and lost too, never an unacted failure", async () => {
  const { result, sent } = await dispatchAnswered("web.dom.type", { selector: "#qty", text: "2" });
  assert.equal(result.ok, false);
  assert.equal(result.status, "unknown");
  assert.equal(result.failure?.code, "web.action.unknown");
  assert.equal(result.failure?.effect, "ambiguous");
  assert.equal(result.failure?.retryable, false);
  assert.deepEqual(sent.map((command) => command.lasting), [false]);
});

test("typing that sends its form is sent as one that can last, and its lost answer is unknown", async () => {
  const { result, sent } = await dispatchAnswered("web.dom.type", { selector: "#q", text: "kettle", submit: true });
  assert.equal(result.status, "unknown");
  assert.equal(result.failure?.effect, "ambiguous");
  assert.deepEqual(sent.map((command) => command.lasting), [true]);
});
