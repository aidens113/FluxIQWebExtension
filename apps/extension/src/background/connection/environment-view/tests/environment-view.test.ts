import assert from "node:assert/strict";
import test from "node:test";
import type { ClientGatewayStateUpdate, EnvironmentNode, EnvironmentView, RecordingEventPayload } from "../../../../shared/protocol";
import { ActivePage } from "../../active-page";
import { gatewayRecordingEventFromPayload } from "../../gateway-payloads";
import { activityDetail, clickEventSignature } from "../../recorded-event";
import { captureMergedEnvironmentView, hasPendingEnvironmentViewCapture, mergeFrameEnvironmentViews, waitForPendingEnvironmentViewCaptures } from "../index";

test("mergeFrameEnvironmentViews combines frames in order, requires all frames settled, and drops secrets", () => {
  const top: EnvironmentView = {
    settled: true,
    context: { title: "Shop", url: "https://shop.example/" },
    nodes: [{ ref: "0:btn-1", attributes: { role: "button", text: "Buy", value: "secret-val" }, secret: ["value"], actions: ["click"] }]
  };
  const childSettled: EnvironmentView = {
    settled: true,
    context: { title: "Ignored child title" },
    nodes: [{ ref: "3:inp-1", attributes: { role: "textbox", label: "Card", value: "4111" }, secret: ["value"], actions: ["type"] }]
  };
  const merged = mergeFrameEnvironmentViews(top, [childSettled]);
  assert.equal(merged.settled, true);
  assert.deepEqual(merged.context, { title: "Shop", url: "https://shop.example/" });
  assert.deepEqual(merged.nodes.map((node) => node.ref), ["0:btn-1", "3:inp-1"]);
  assert.equal("value" in merged.nodes[0]!.attributes, false);
  assert.equal("value" in merged.nodes[1]!.attributes, false);
  assert.deepEqual(merged.nodes[1]!.secret, ["value"]);

  const unsettled = mergeFrameEnvironmentViews(top, [{ settled: false, nodes: [] }]);
  assert.equal(unsettled.settled, false);
});

test("captureMergedEnvironmentView asks each frame captureEnvironmentView and merges answered views", async () => {
  const requests: Array<{ tabId: number; message: unknown; frameId: number | undefined }> = [];
  const topView: EnvironmentView = { settled: true, context: { url: "https://shop.example/" }, nodes: [{ ref: "0:n1", attributes: { text: "Top" } }] };
  const childView: EnvironmentView = { settled: true, nodes: [{ ref: "5:n2", attributes: { text: "Child" } }] };
  const view = await captureMergedEnvironmentView({
    allTabFrames: async () => [{ frameId: 0 }, { frameId: 5 }, { frameId: 7 }] as chrome.webNavigation.GetAllFrameResultDetails[],
    sendToTab: (async (tabId: number, message: unknown, frameId?: number) => {
      requests.push({ tabId, message, frameId });
      if (frameId === 0) return { ok: true, view: topView };
      if (frameId === 5) return { ok: true, view: childView };
      throw new Error("child unavailable");
    }) as <TResponse = unknown>(tabId: number, message: unknown, frameId?: number) => Promise<TResponse>
  }, 12, { includeHidden: true });

  assert.deepEqual(requests, [
    { tabId: 12, message: { type: "captureEnvironmentView", frameId: 0, includeHidden: true }, frameId: 0 },
    { tabId: 12, message: { type: "captureEnvironmentView", frameId: 5, includeHidden: true }, frameId: 5 },
    { tabId: 12, message: { type: "captureEnvironmentView", frameId: 7, includeHidden: true }, frameId: 7 }
  ]);
  assert.equal(view?.settled, true);
  assert.deepEqual(view?.nodes.map((node) => node.ref), ["0:n1", "5:n2"]);
});

test("captureMergedEnvironmentView returns undefined when the top frame does not answer a valid view", async () => {
  const view = await captureMergedEnvironmentView({
    allTabFrames: async () => [{ frameId: 0 }] as chrome.webNavigation.GetAllFrameResultDetails[],
    sendToTab: (async () => ({ ok: false })) as <TResponse = unknown>(tabId: number, message: unknown, frameId?: number) => Promise<TResponse>
  }, 12);
  assert.equal(view, undefined);
});

test("ActivePage.sendBrowserState sends a web-automation.view state_update for automatable pages and skips unsupported pages", async () => {
  const sent: Array<{ type: string; payload: ClientGatewayStateUpdate }> = [];
  const sampleView: EnvironmentView = {
    settled: true,
    context: { url: "https://shop.example/cart" },
    nodes: [{ ref: "0:b1", attributes: { role: "button", text: "Checkout" }, actions: ["click"] }]
  };
  let activeUrl = "https://shop.example/cart";
  const page = new ActivePage({
    send: async (type, payload) => { sent.push({ type, payload: payload as ClientGatewayStateUpdate }); },
    gatewayState: () => "connected",
    clientId: () => "ext-1",
    recordingState: () => "idle",
    attachTabForRecording: async () => undefined,
    activeTab: async () => ({ tabId: 7, url: activeUrl, title: "Cart", active: true }),
    allTabs: async () => [{ tabId: 7, url: activeUrl, title: "Cart", active: true }],
    onActivity: () => undefined,
    emitStatus: () => undefined,
    updateTab: async () => undefined,
    noteTabChange: async () => undefined,
    noteTabRemoved: async () => undefined,
    captureEnvironmentView: async () => sampleView
  });

  await page.sendBrowserState();
  const viewUpdate = sent.find((entry) => entry.payload.metadata?.inputId === "web-automation.view");
  assert.ok(viewUpdate);
  assert.equal(viewUpdate.type, "client.state_update");
  assert.equal(viewUpdate.payload.metadata?.domainId, "web-automation");
  assert.deepEqual(viewUpdate.payload.state?.view, sampleView);

  sent.length = 0;
  activeUrl = "chrome://extensions";
  await page.sendBrowserState();
  assert.equal(sent.some((entry) => entry.payload.metadata?.inputId === "web-automation.view"), false);
});

test("gatewayRecordingEventFromPayload forwards sanitized environmentNode as target and recorded-event helpers read non-secret fields", () => {
  const node: EnvironmentNode = {
    ref: "0:pw",
    attributes: { role: "textbox", label: "Password", value: "s3cr3t", bounds: { x: 10, y: 20, width: 100, height: 30 } },
    secret: ["value"],
    actions: ["type"]
  };
  const payload: RecordingEventPayload = {
    kind: "dom.input",
    sequence: 4,
    url: "https://shop.example/login",
    title: "Login",
    eventTimestampMs: 400,
    environmentNode: node
  };
  const event = gatewayRecordingEventFromPayload(payload, 9, 0, "rec-1");
  assert.equal(event.domainId, "web-automation");
  assert.equal(JSON.stringify(event).includes("s3cr3t"), false);
  const target = event.target as { ref?: string; attributes?: Record<string, unknown>; secret?: string[] } | undefined;
  assert.equal(target?.ref, "0:pw");
  assert.equal(target?.attributes?.label, "Password");
  assert.equal("value" in (target?.attributes ?? {}), false);
  assert.deepEqual(target?.secret, ["value"]);
  assert.equal(activityDetail(payload), "Password");
  assert.equal(clickEventSignature(payload, 9, 0), "9|0|0:pw|10|20|100|30");
});

test("hasPendingEnvironmentViewCapture stays true past waitMs timeout until sendToTab replies", async () => {
  let resolveSlowFrame!: (value: unknown) => void;
  const transport = {
    allTabFrames: async () => [{ frameId: 0 }] as chrome.webNavigation.GetAllFrameResultDetails[],
    sendToTab: (<TResponse = unknown>() =>
      new Promise<TResponse>((resolve) => {
        resolveSlowFrame = resolve as (value: unknown) => void;
      })) as <TResponse = unknown>() => Promise<TResponse>
  };
  const view = await captureMergedEnvironmentView(transport, 42, { waitMs: 5 });
  assert.equal(view, undefined);
  assert.equal(hasPendingEnvironmentViewCapture(transport, 42), true);

  let drained = false;
  const wait = waitForPendingEnvironmentViewCaptures(transport, 42).then(() => { drained = true; });
  await Promise.resolve();
  assert.equal(drained, false);

  resolveSlowFrame({ ok: true, view: { settled: true, nodes: [] } });
  await wait;
  assert.equal(drained, true);
  assert.equal(hasPendingEnvironmentViewCapture(transport, 42), false);
});

test("captureMergedEnvironmentView invokes onLateView once when slow top frame resolves after waitMs timeout", async () => {
  let resolveSlowFrame!: (value: unknown) => void;
  const lateViews: EnvironmentView[] = [];
  const transport = {
    allTabFrames: async () => [{ frameId: 0 }] as chrome.webNavigation.GetAllFrameResultDetails[],
    sendToTab: (<TResponse = unknown>() =>
      new Promise<TResponse>((resolve) => {
        resolveSlowFrame = resolve as (value: unknown) => void;
      })) as <TResponse = unknown>() => Promise<TResponse>
  };
  const view = await captureMergedEnvironmentView(transport, 77, {
    waitMs: 5,
    onLateView: (late) => lateViews.push(late)
  });
  assert.equal(view, undefined);
  assert.equal(lateViews.length, 0);

  const lateTopView: EnvironmentView = {
    settled: true,
    context: { url: "https://en.wikipedia.org/wiki/Apollo_11" },
    nodes: [{ ref: "0:h1", attributes: { tag: "h1", text: "Apollo 11" } }]
  };
  resolveSlowFrame({ ok: true, view: lateTopView });
  await waitForPendingEnvironmentViewCaptures(transport, 77);
  await Promise.resolve();
  assert.equal(lateViews.length, 1);
  assert.deepEqual(lateViews[0], lateTopView);
});
