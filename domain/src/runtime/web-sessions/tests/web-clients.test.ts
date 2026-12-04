// Whether a web run has a browser to act through: what Core's run waits for a person to connect when it has none.

import assert from "node:assert/strict";
import test from "node:test";
import type { ClientGatewaySession } from "@fluxiq/client-gateway-websocket";
import { webAutomationClients } from "..";

function session(overrides: Partial<ClientGatewaySession> = {}): ClientGatewaySession {
  return {
    sessionId: "session-1",
    clientId: "client-1",
    clientType: "extension",
    name: "FluxIQ Browser Extension",
    status: "ready",
    connectedAt: 1,
    lastSeenAt: 1,
    capabilities: [{ id: "web.actions", kind: "action", metadata: { domainId: "web-automation" } }],
    ...overrides
  };
}

const connected = (...sessions: ClientGatewaySession[]): boolean => webAutomationClients(() => sessions).connected();

test("a paired, ready extension serving the web actions is connected", () => {
  assert.equal(connected(session()), true);
});

test("with no session, or only ones a web run could never act through, none is connected", () => {
  assert.equal(connected(), false);
  assert.equal(connected(session({ status: "pairing_required" })), false);
  assert.equal(connected(session({ disconnectedAt: 5 })), false);
  assert.equal(connected(session({ clientType: "custom" })), false);
  assert.equal(connected(session({ capabilities: [] })), false);
  // A browser the engine manages belongs to the run it was lent to.
  assert.equal(connected(session({ managedHostId: "host-1" })), false);
});

test("a browser a person is recording in is connected, and so are two", () => {
  assert.equal(connected(session({ activeRecordingId: "recording-1" })), true);
  assert.equal(connected(session(), session({ sessionId: "session-2", clientId: "client-2" })), true);
});

test("the person is told to connect their browser, in plain words", () => {
  const words = webAutomationClients(() => []).connect;
  assert.equal(words, "Connect your browser by opening the FluxIQ extension in it, then carry this on.");
  assert.doesNotMatch(words, /[–—]/u);
});
