import assert from "node:assert/strict";
import test from "node:test";
import type { ClientGatewayDatasetCaptureAck, ClientGatewayDatasetCaptureRequest } from "@fluxiq/contracts/client-gateway";
import { DatasetCaptureCommands } from "..";
import { CONTENT_DATASET_CAPTURE } from "../../../../shared/dataset-capture";

type Listener = (message: unknown, sender: chrome.runtime.MessageSender, respond: (ack: ClientGatewayDatasetCaptureAck) => void) => boolean | void;
const grant = { version: 1 as const, datasetId: "command.one", sourceKey: "command.one", chunkBytes: 65_536, required: true };
const request: ClientGatewayDatasetCaptureRequest = { requestId: "request.one", commandId: "command.one", operation: "begin", input: { datasetId: grant.datasetId, sourceKey: grant.sourceKey, schemaKey: "synthetic.v1", mediaType: "application/json" } };
function fixture(withNavigation = true) {
  const listeners = new Set<Listener>();
  const navigation = new Set<(target: { tabId: number; frameId: number }) => void>();
  const sent: ClientGatewayDatasetCaptureRequest[] = [];
  let sessionId = "session.one";
  const subject = new DatasetCaptureCommands({ sessionId: () => sessionId, extensionId: () => "extension.one", token: () => "private.token", events: { addListener: (listener) => { listeners.add(listener); }, removeListener: (listener) => { listeners.delete(listener); } }, ...(withNavigation ? { navigation: { addListener: (listener: (target: { tabId: number; frameId: number }) => void) => { navigation.add(listener); }, removeListener: (listener: (target: { tabId: number; frameId: number }) => void) => { navigation.delete(listener); } } } : {}), send: async (value) => { sent.push(value); } });
  subject.begin("command.one", grant);
  const sender = { id: "extension.one", tab: { id: 5 }, frameId: 2, documentId: "document.one" } as chrome.runtime.MessageSender;
  const message = { type: CONTENT_DATASET_CAPTURE, token: "private.token", request };
  const deliver = (from = sender, value = message) => {
    const answers: ClientGatewayDatasetCaptureAck[] = [];
    for (const listener of listeners) listener(value, from, (answer) => answers.push(answer));
    return answers;
  };
  return { subject, sender, message, deliver, sent, listeners, navigation, navigate: (target: { tabId: number; frameId: number }) => { for (const listener of [...navigation]) listener(target); }, setSession: (value: string) => { sessionId = value; } };
}

test("only the issued sender/document forwards and a matching acknowledgement completes its pending part", async () => {
  const h = fixture();
  assert.equal(h.deliver()[0]?.ok, false, "no target has been dispatched yet");
  h.subject.dispatched("command.one", { tabId: 5, frameId: 2, documentId: "document.one" });
  const answers = h.deliver();
  await Promise.resolve();
  assert.deepEqual(h.sent, [request]);
  assert.equal(answers.length, 0);
  h.subject.acknowledged({ requestId: "wrong", commandId: "command.one", operation: "begin", ok: true, result: { version: 1, captureId: "capture.one", datasetId: grant.datasetId } });
  assert.equal(answers.length, 0);
  h.subject.acknowledged({ requestId: request.requestId, commandId: request.commandId, operation: "begin", ok: true, result: { version: 1, captureId: "capture.one", datasetId: grant.datasetId } });
  await Promise.resolve();
  assert.equal(answers[0]?.ok, true);
  h.subject.end("command.one");
  assert.equal(h.listeners.size, 0);
  assert.equal(h.navigation.size, 0);
});

test("another extension, tab, frame, document, token or gateway session cannot upload", async () => {
  const h = fixture();
  h.subject.dispatched("command.one", { tabId: 5, frameId: 2, documentId: "document.one" });
  for (const sender of [{ ...h.sender, id: "other.extension" }, { ...h.sender, tab: { id: 6 } as chrome.tabs.Tab }, { ...h.sender, frameId: 3 }, { ...h.sender, documentId: "new.document" }]) assert.equal(h.deliver(sender)[0]?.ok, false);
  assert.equal(h.deliver(h.sender, { ...h.message, token: "forged" })[0]?.ok, false);
  h.setSession("session.two");
  assert.equal(h.deliver()[0]?.ok, false);
  await Promise.resolve();
  assert.deepEqual(h.sent, []);
  h.subject.disconnect();
});

test("command completion and disconnect reject pending acknowledgements and release listeners", async () => {
  for (const disconnect of [false, true]) {
    const h = fixture();
    h.subject.dispatched("command.one", { tabId: 5, frameId: 2 });
    const answers = h.deliver();
    await Promise.resolve();
    if (disconnect) h.subject.disconnect();
    else h.subject.end("command.one");
    await Promise.resolve();
    assert.equal(answers[0]?.ok, false);
    assert.equal(h.subject.context("command.one"), undefined);
    assert.equal(h.listeners.size, 0);
    assert.equal(h.navigation.size, 0);
  }
});

test("duplicate begin preserves its active grant and only identical dispatch can repeat", () => {
  const h = fixture();
  const context = h.subject.context("command.one");
  assert.throws(() => h.subject.begin("command.one", { ...grant, sourceKey: "replacement" }), /capture.conflict/u);
  assert.equal(h.subject.context("command.one"), context);
  const target = { tabId: 5, frameId: 2, documentId: "document.one" };
  h.subject.dispatched("command.one", target);
  assert.doesNotThrow(() => h.subject.dispatched("command.one", { ...target }));
  h.subject.end("command.one");
  for (const changed of [{ ...target, tabId: 6 }, { ...target, frameId: 3 }, { ...target, documentId: "replacement" }]) {
    const fresh = fixture();
    fresh.subject.dispatched("command.one", target);
    assert.throws(() => fresh.subject.dispatched("command.one", changed), /capture.not_authorized/u);
    assert.equal(fresh.subject.context("command.one"), undefined);
    assert.equal(fresh.listeners.size, 0);
  }
});

test("without document IDs the trusted navigation stream invalidates an active capture", async () => {
  const h = fixture();
  h.subject.dispatched("command.one", { tabId: 5, frameId: 2 });
  h.subject.dispatched("command.one", { tabId: 5, frameId: 2 });
  const { documentId: _documentId, ...sender } = h.sender;
  const answers = h.deliver(sender);
  await Promise.resolve();
  assert.equal(h.sent.length, 1);
  h.navigate({ tabId: 6, frameId: 2 });
  assert.notEqual(h.subject.context("command.one"), undefined);
  h.navigate({ tabId: 5, frameId: 2 });
  await Promise.resolve();
  assert.equal(answers[0]?.ok, false);
  assert.equal(h.subject.context("command.one"), undefined);
  assert.equal(h.listeners.size, 0);
  assert.equal(h.navigation.size, 0);
});

test("a browser with neither a document ID nor navigation observation refuses capture dispatch", () => {
  const h = fixture(false);
  assert.throws(() => h.subject.dispatched("command.one", { tabId: 5, frameId: 2 }), /capture.not_authorized/u);
  assert.equal(h.subject.context("command.one"), undefined);
  assert.equal(h.listeners.size, 0);
});
