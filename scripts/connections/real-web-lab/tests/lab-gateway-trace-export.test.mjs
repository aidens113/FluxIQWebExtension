import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import {
  STOCK_CHAT_ACTION_TIMEOUT_MS,
  STOCK_CHAT_GATEWAY_WAIT_MS,
  applyActionReplyToTracker,
  buildActionRequest,
  buildRecordedTraceSession,
  exportGatewayRunTrace
} from "../lab-gateway-server.mjs";
import {
  resolveStockChatReplayCorpusDir,
  resolveStockChatTraceMetadata,
  runStockChatTask
} from "../stock-chat-runner.mjs";
import { createFreshTracker } from "../task-runner.mjs";
import {
  OFFLINE_TRACE_FORMAT_VERSION,
  REDACTED_PARAM_SENTINEL,
  buildOfflineTraceBundle,
  writeOfflineTraceBundle
} from "../trace-exporter.mjs";

function makeSearchView() {
  return {
    settled: true,
    context: {
      url: "https://shop.example.com/search?q=gpu&access_token=secret_tok_123",
      authorization: "Bearer secret_header_token"
    },
    nodes: [
      {
        ref: "input-1",
        attributes: {
          kind: "input",
          label: "Search products for alice@example.com",
          cookie: "sid=secret_cookie_val"
        },
        actions: ["type", "click"]
      },
      {
        ref: "pass-1",
        attributes: { kind: "input", type: "password", name: "password", value: "topSecretPass123!" },
        actions: ["type"]
      }
    ]
  };
}

function makeResultsView() {
  return {
    settled: true,
    context: { url: "https://shop.example.com/results?q=gpu" },
    nodes: [
      {
        ref: "list-1",
        attributes: { kind: "table", text: "GPU listings" },
        actions: ["read_list"]
      }
    ]
  };
}

test("stock-chat action timeout constants and wire payload match 25s / 35s", () => {
  assert.equal(STOCK_CHAT_ACTION_TIMEOUT_MS, 25_000);
  assert.equal(STOCK_CHAT_GATEWAY_WAIT_MS, 35_000);

  const built = buildActionRequest(
    { action: "type", targetRef: "input-1", params: { text: "rtx 4090", submit: true } },
    3,
    "sess-test-1"
  );
  const envelope = JSON.parse(built.wire);
  assert.equal(envelope.type, "server.execute_action");
  assert.equal(envelope.sessionId, "sess-test-1");
  assert.equal(envelope.payload.actionType, "web-automation.type");
  assert.equal(envelope.payload.timeoutMs, 25_000);
  assert.deepEqual(envelope.payload.target, { ref: "input-1" });
  assert.equal(envelope.payload.parameters.target, "input-1");
  assert.equal(envelope.payload.parameters.submit, true);
});

test("applyActionReplyToTracker records full views, reuses lastView on read, and preserves lastView on failure", () => {
  const tracker = createFreshTracker();
  const v0 = makeSearchView();
  const v1 = makeResultsView();
  tracker.lastView = v0;
  tracker.initialFullView = v0;
  tracker.viewsCaptured = 1;

  const res0 = applyActionReplyToTracker(
    { action: "type", targetRef: "input-1", params: { text: "gpu", submit: true } },
    { ok: true, view: v1 },
    tracker,
    tracker.lastView
  );
  assert.equal(res0.reply.view, v1);
  assert.equal(tracker.lastView, v1);
  assert.equal(tracker.viewsCaptured, 2);
  assert.equal(tracker.recordedSteps.length, 1);
  assert.equal(tracker.recordedSteps[0].beforeView, v0);
  assert.equal(tracker.recordedSteps[0].afterView, v1);

  const res1 = applyActionReplyToTracker(
    { action: "read", targetRef: "list-1", params: {} },
    { ok: true, data: { text: "GPU listings" } },
    tracker,
    tracker.lastView
  );
  assert.equal(res1.reply.view, v1);
  assert.equal(tracker.lastView, v1);
  assert.equal(tracker.viewsCaptured, 2);
  assert.equal(tracker.recordedSteps[1].beforeView, v1);
  assert.equal(tracker.recordedSteps[1].afterView, v1);

  const res2 = applyActionReplyToTracker(
    { action: "click", targetRef: "missing-btn", params: {} },
    { ok: false, error: "Element not found" },
    tracker,
    tracker.lastView
  );
  assert.equal(res2.reply.view, undefined);
  assert.equal(tracker.lastView, v1);
  assert.equal(tracker.recordedSteps[2].beforeView, v1);
  assert.equal(tracker.recordedSteps[2].afterView, undefined);
});

test("recorded steps export cleanly via buildOfflineTraceBundle + writeOfflineTraceBundle with preserved redaction counts", async () => {
  const tracker = createFreshTracker();
  const v0 = makeSearchView();
  const v1 = makeResultsView();
  tracker.lastView = v0;
  tracker.initialFullView = v0;

  applyActionReplyToTracker(
    { action: "type", targetRef: "pass-1", params: { text: "topSecretPass123!", authorization: "Bearer param_secret_tok" } },
    { ok: true, view: v1, data: { note: "Receipt sent to bob@example.com", rows: [{ name: "RTX 4090", price: "$1599" }] } },
    tracker,
    tracker.lastView
  );
  applyActionReplyToTracker(
    { action: "read", targetRef: "list-1", params: {} },
    { ok: true, data: { rows: [{ name: "RTX 4090", price: "$1599" }] } },
    tracker,
    tracker.lastView
  );
  applyActionReplyToTracker(
    { action: "click", targetRef: "next-page", params: {} },
    { ok: false, error: "Timed out waiting for navigation" },
    tracker,
    tracker.lastView
  );

  const sessionInput = {
    taskId: "newegg-gpu-01",
    environmentId: "web-automation",
    industry: "Electronics Retail",
    suite: "commerce200",
    startUrl: "https://shop.example.com/search?q=gpu&api_key=k_secret_99",
    instruction: "Search GPUs for carol@example.com",
    status: "achieved",
    initialView: tracker.initialFullView,
    lastView: tracker.lastView,
    recordedSteps: tracker.recordedSteps,
    recordedAtMs: 1_700_000_000_000
  };
  const expectedBundle = buildOfflineTraceBundle(buildRecordedTraceSession(sessionInput));
  assert.equal(expectedBundle.formatVersion, OFFLINE_TRACE_FORMAT_VERSION);
  assert.equal(expectedBundle.industry, "electronics-retail");
  assert.equal(expectedBundle.suite, "commerce200");
  assert.equal(expectedBundle.transitions.length, 3);
  assert.ok(expectedBundle.redactionCount >= 8, `Expected >= 8 redactions, got ${expectedBundle.redactionCount}`);

  const tempDir = await mkdtemp(path.join(os.tmpdir(), "fluxiq-gateway-trace-export-"));
  try {
    const directWrite = await writeOfflineTraceBundle(expectedBundle, tempDir);
    assert.equal(directWrite.redactionCount, expectedBundle.redactionCount);

    const exportOut = await exportGatewayRunTrace(sessionInput, tempDir);
    assert.equal(exportOut.exported, true);
    assert.equal(exportOut.path, directWrite.filePath);
    assert.equal(exportOut.redactionCount, expectedBundle.redactionCount);

    const rawOnDisk = await readFile(exportOut.path, "utf8");
    const parsed = JSON.parse(rawOnDisk);
    assert.equal(parsed.redactionCount, exportOut.redactionCount);
    assert.equal(parsed.transitions.length, 3);
    assert.equal(parsed.transitions[0].params.text, REDACTED_PARAM_SENTINEL);
    assert.equal(parsed.transitions[0].params.authorization, REDACTED_PARAM_SENTINEL);
    assert.equal(parsed.transitions[2].ok, false);
    assert.deepEqual(parsed.transitions[2].afterView.nodes.map((n) => n.ref), ["list-1"]);

    const forbidden = [
      "secret_tok_123", "secret_header_token", "alice@example.com", "bob@example.com",
      "carol@example.com", "secret_cookie_val", "topSecretPass123!", "param_secret_tok", "k_secret_99"
    ];
    for (const secret of forbidden) {
      assert.equal(rawOnDisk.includes(secret), false, `Expected secret scrubbed from exported trace: ${secret}`);
    }
  } finally {
    await rm(tempDir, { recursive: true, force: true });
  }
});

test("trace export never breaks when steps have no afterView or views are empty/missing", async () => {
  const tempDir = await mkdtemp(path.join(os.tmpdir(), "fluxiq-gateway-trace-empty-"));
  try {
    const emptyView = { settled: true, nodes: [] };
    const outEmpty = await exportGatewayRunTrace(
      {
        taskId: "empty-view-task",
        industry: "general",
        suite: "stock-chat",
        startUrl: "https://example.com/",
        instruction: "Read table",
        status: "failed",
        initialView: emptyView,
        lastView: emptyView,
        recordedSteps: [
          {
            stepIndex: 0,
            beforeView: emptyView,
            req: { action: "read_list", params: {} },
            reply: { ok: false, error: "No list found" },
            afterView: null
          }
        ]
      },
      tempDir
    );
    assert.equal(outEmpty.exported, true);
    assert.equal(outEmpty.redactionCount, 0);
    const parsedEmpty = JSON.parse(await readFile(outEmpty.path, "utf8"));
    assert.deepEqual(parsedEmpty.initialView.nodes, []);
    assert.equal(parsedEmpty.transitions.length, 1);
    assert.deepEqual(parsedEmpty.transitions[0].afterView.nodes, []);

    const outMissing = await exportGatewayRunTrace(
      {
        taskId: "no-views-task",
        industry: "finance",
        suite: "100",
        startUrl: "https://example.org/quotes",
        instruction: "Check quote",
        status: "failed",
        initialView: null,
        lastView: null,
        recordedSteps: [
          {
            stepIndex: 0,
            beforeView: undefined,
            req: { action: "click", targetRef: "btn-1", params: {} },
            reply: { ok: false, error: "Timeout" },
            afterView: undefined
          }
        ]
      },
      tempDir
    );
    assert.equal(outMissing.exported, true);
    const parsedMissing = JSON.parse(await readFile(outMissing.path, "utf8"));
    assert.equal(parsedMissing.industry, "finance");
    assert.equal(parsedMissing.suite, "100");
    assert.deepEqual(parsedMissing.initialView.nodes, []);
    assert.equal(parsedMissing.transitions.length, 1);
  } finally {
    await rm(tempDir, { recursive: true, force: true });
  }
});

test("exportGatewayRunTrace wraps failures best-effort and skips when replayCorpusDir is omitted", async () => {
  const skipped = await exportGatewayRunTrace({ taskId: "skip-1", instruction: "x" }, undefined);
  assert.equal(skipped, null);

  const tempDir = await mkdtemp(path.join(os.tmpdir(), "fluxiq-gateway-trace-err-"));
  try {
    const failed = await exportGatewayRunTrace(
      {
        taskId: "bad-step-task",
        instruction: "Export bad data",
        initialView: { settled: true, nodes: [] },
        recordedSteps: [
          { stepIndex: 0, req: { action: "read", params: {} }, reply: { ok: true, data: { bad: Number.NaN } } }
        ]
      },
      tempDir
    );
    assert.equal(failed.exported, false);
    assert.match(failed.error, /non_finite_number/u);
  } finally {
    await rm(tempDir, { recursive: true, force: true });
  }
});

test("stock-chat-runner resolves replayCorpusDir, --no-replay-export, metadata, and forwards traceExport", async () => {
  const fakeRoot = path.resolve("fake-repo-root");
  assert.equal(
    resolveStockChatReplayCorpusDir({ args: {}, repoRoot: fakeRoot, argv: [] }),
    path.join(fakeRoot, ".fluxiq", "real-web-lab", "replay-corpus")
  );
  assert.equal(resolveStockChatReplayCorpusDir({ args: {}, repoRoot: fakeRoot, argv: ["--no-replay-export"] }), undefined);
  assert.equal(resolveStockChatReplayCorpusDir({ args: { noReplayExport: true }, repoRoot: fakeRoot, argv: [] }), undefined);

  assert.deepEqual(
    resolveStockChatTraceMetadata({ id: "t1", industry: "electronics" }, { suite: "commerce200" }),
    { industry: "electronics", suite: "commerce200" }
  );
  assert.deepEqual(
    resolveStockChatTraceMetadata({ id: "t2", niche: "gaming-mods" }, { suite: "100" }),
    { industry: "gaming-mods", suite: "100" }
  );
  assert.deepEqual(resolveStockChatTraceMetadata({ id: "t3" }, { suite: "12" }), { industry: "12", suite: "12" });
  assert.deepEqual(resolveStockChatTraceMetadata({ id: "t4" }, {}), { industry: "general", suite: "stock-chat" });

  const stubTraceExport = { exported: true, path: "/tmp/trace.json", redactionCount: 3 };
  const stubGateway = {
    setActiveUrl: () => undefined,
    setActiveTab: () => undefined,
    getCompletedRuns: () => [],
    sendDevTestCommand: async (command) => {
      if (command === "open_tab") return { tabId: 42 };
      if (command === "eval_tab_diagnostics") return { title: "Shop", bodySnippet: "Products" };
      if (command === "chat_submit") return { ok: true, runId: "run-1" };
      return { ok: true };
    },
    waitForRunCompletion: async () => ({
      runId: "run-1",
      status: "achieved",
      rows: 1,
      columns: ["name"],
      sampleRows: [{ name: "Widget" }],
      p50: 10,
      p95: 10,
      actions: [],
      viewsCaptured: 1,
      initialView: null,
      cost: { calls: 0, tokens: 0, usd: 0 },
      offline: null,
      goalCompile: { status: "ok" },
      endingCode: null,
      endingCause: null,
      waitingFor: null,
      eventsCount: 2,
      engineLogs: [],
      traceExport: stubTraceExport
    })
  };

  const report = await runStockChatTask({
    task: { id: "t-stub", name: "Stub", startUrl: "https://example.com", instruction: "List products" },
    gateway: stubGateway,
    timeoutMs: 5_000
  });
  assert.equal(report.status, "achieved");
  assert.deepEqual(report.traceExport, stubTraceExport);
});
