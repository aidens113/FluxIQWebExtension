import { performance } from "node:perf_hooks";
import { buildActiveSessionController } from "./action-dispatch.mjs";
import { OWNER_CALLER } from "./cli.mjs";
import {
  captureViewFromExtension,
  closeTabBestEffort,
  detectCaptchaOrAntiBot,
  openFreshRealTab,
  readPageTitle,
  waitForContentScriptPing,
  waitForRealPageSettle
} from "./extension-session.mjs";
import { classifyFailureStage, countViewNodes, sampleViewNodes, summarizeRunResult } from "./metrics.mjs";

export function makeSpecForTask(task, webEnvironment, timeoutMs) {
  return {
    name: `realweb.${task.id}`,
    runtime: webEnvironment.runtime,
    goal: task.instruction,
    start: task.startUrl,
    scope: { acts: ["read"] },
    hasCheck: false,
    options: {
      reasoner: "symbolic",
      offlineEngine: true,
      recordings: true,
      teacherOnGap: "off",
      timeoutMs
    }
  };
}

export function createFreshTracker() {
  return {
    actionSeq: 0,
    lastView: null,
    viewsCaptured: 0,
    actionsDispatched: [],
    dataPayloads: [],
    stepDurationsMs: [],
    engineLogs: [],
    goalCompile: { status: "not_started" },
    captchaMidRun: null
  };
}

export async function readRunToEnd(fluxNodes, runId, timeoutMs) {
  const abortController = new AbortController();
  const streamOut = await fluxNodes.events(OWNER_CALLER, runId, 0, abortController.signal);
  if (!streamOut.ok) throw new Error(`events failed: ${streamOut.refusal.message}`);
  const events = [];
  const timer = setTimeout(() => abortController.abort(), timeoutMs + 10_000);
  try {
    for await (const event of streamOut.value) {
      events.push(event);
    }
  } catch (err) {
    if (!abortController.signal.aborted) throw err;
  } finally {
    clearTimeout(timer);
  }
  const state = await fluxNodes.get(OWNER_CALLER, runId);
  if (!state.ok) throw new Error(`get failed: ${state.refusal.message}`);
  return { events, state: state.value, result: state.value.result };
}

async function runReplayAttempt({ task, spec, extSession, fluxNodes, timeoutMs, activeRef }) {
  let replayTab;
  try {
    replayTab = await openFreshRealTab(extSession, task.startUrl);
    if (replayTab.tabId === undefined) {
      return { status: "navigation_failed", error: "Could not identify replay tab ID." };
    }
    await waitForRealPageSettle(replayTab.page);
    const replayPing = await waitForContentScriptPing(extSession, replayTab.tabId, 6_000);
    if (!replayPing.ok) {
      return { status: "extension_ping_failed", error: replayPing.error };
    }
    const replayAntiBot = await detectCaptchaOrAntiBot(extSession, replayTab.tabId, replayTab.page, replayTab.httpStatus);
    if (replayAntiBot.blocked) {
      return { status: "captcha_blocked", error: replayAntiBot.reason };
    }
    const tracker2 = createFreshTracker();
    const ctrl2 = buildActiveSessionController({ task, extSession, page: replayTab.page, tabId: replayTab.tabId, tracker: tracker2 });
    activeRef.current = { task, ctrl: ctrl2, tracker: tracker2 };
    const a2Start = performance.now();
    const started2 = await fluxNodes.start(OWNER_CALLER, { name: spec.name, inputs: {} });
    if (!started2.ok) {
      return { status: "start_failed", error: `${started2.refusal.code}: ${started2.refusal.message}` };
    }
    const run2 = await readRunToEnd(fluxNodes, started2.value.runId, timeoutMs);
    return summarizeRunResult(run2.result, run2.events, tracker2, performance.now() - a2Start);
  } finally {
    await closeTabBestEffort(replayTab?.page);
  }
}

export async function runSingleTask({ task, extSession, fluxNodes, webEnvironment, timeoutMs, activeRef }) {
  const taskStart = performance.now();
  const baseReport = {
    taskId: task.id,
    name: task.name,
    startUrl: task.startUrl,
    instruction: task.instruction,
    capabilities: task.capabilities,
    expectedColumns: task.expectedColumns,
    readOnly: task.readOnly,
    status: "pending",
    failureStage: null,
    finalUrl: null,
    pageTitle: null,
    httpStatus: null,
    extensionPingOk: false,
    antiBotCheck: null,
    initialView: null,
    goalCompile: { status: "not_started" },
    attempt1: null,
    attempt2Replay: { status: "skipped", reason: "Attempt 1 did not achieve goal." },
    totalWallMs: 0
  };

  let tab;
  try {
    tab = await openFreshRealTab(extSession, task.startUrl);
    baseReport.httpStatus = tab.httpStatus;
    baseReport.finalUrl = tab.page.url();
    const initialTitle = await readPageTitle(tab.page);
    if (initialTitle.ok) {
      baseReport.pageTitle = initialTitle.title;
    } else {
      baseReport.pageTitle = null;
      baseReport.pageTitleError = initialTitle.error;
    }

    if (tab.gotoError && (tab.tabId === undefined || tab.httpStatus === null)) {
      baseReport.status = "navigation_failed";
      baseReport.failureStage = "navigation";
      baseReport.error = tab.gotoError;
      baseReport.totalWallMs = Number((performance.now() - taskStart).toFixed(2));
      return baseReport;
    }
    if (tab.tabId === undefined) {
      baseReport.status = "navigation_failed";
      baseReport.failureStage = "extension_tab_tracking";
      baseReport.error = "Could not identify newly opened tab ID via chrome.tabs.query.";
      baseReport.totalWallMs = Number((performance.now() - taskStart).toFixed(2));
      return baseReport;
    }

    await waitForRealPageSettle(tab.page);
    baseReport.finalUrl = tab.page.url();
    const settledTitle = await readPageTitle(tab.page);
    if (settledTitle.ok) {
      baseReport.pageTitle = settledTitle.title;
      delete baseReport.pageTitleError;
    } else {
      baseReport.pageTitle = null;
      baseReport.pageTitleError = settledTitle.error;
    }

    const ping = await waitForContentScriptPing(extSession, tab.tabId, 6_000);
    baseReport.extensionPingOk = ping.ok;
    if (!ping.ok) {
      // Check anti-bot even if ping failed (e.g. chrome error page or blocked).
      const antiBotFallback = await detectCaptchaOrAntiBot(extSession, tab.tabId, tab.page, tab.httpStatus);
      baseReport.antiBotCheck = antiBotFallback;
      if (antiBotFallback.blocked) {
        baseReport.status = "captcha_blocked";
        baseReport.failureStage = "captcha_blocked";
        baseReport.error = antiBotFallback.reason;
      } else {
        baseReport.status = "extension_ping_failed";
        baseReport.failureStage = "extension_injection";
        baseReport.error = ping.error;
      }
      baseReport.totalWallMs = Number((performance.now() - taskStart).toFixed(2));
      return baseReport;
    }

    const antiBot = await detectCaptchaOrAntiBot(extSession, tab.tabId, tab.page, tab.httpStatus);
    baseReport.antiBotCheck = antiBot;
    if (antiBot.blocked) {
      baseReport.status = "captcha_blocked";
      baseReport.failureStage = "captcha_blocked";
      baseReport.error = antiBot.reason;
      baseReport.totalWallMs = Number((performance.now() - taskStart).toFixed(2));
      return baseReport;
    }

    // Measure the real EnvironmentView directly from the loaded Chrome extension content script.
    const capT0 = performance.now();
    const initialView = await captureViewFromExtension(extSession, tab.tabId);
    const capMs = Number((performance.now() - capT0).toFixed(2));
    const counts = countViewNodes(initialView);
    baseReport.initialView = {
      captureMs: capMs,
      settled: initialView.settled,
      context: initialView.context ?? null,
      nodeCount: counts.total,
      actionNodeCount: counts.actionNodeCount,
      listNodeCount: counts.listCount,
      nextPageControlCount: counts.nextPageControlCount,
      actionHistogram: counts.actionHistogram,
      topKinds: Object.entries(counts.kindHistogram)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 10),
      sampleNodes: sampleViewNodes(initialView, 8)
    };

    const spec = makeSpecForTask(task, webEnvironment, timeoutMs);
    const registered = await fluxNodes.register(OWNER_CALLER, { spec });
    if (!registered.ok) {
      baseReport.status = "spec_register_failed";
      baseReport.failureStage = "spec_register";
      baseReport.error = `${registered.refusal.code}: ${registered.refusal.message} ${JSON.stringify(registered.refusal.issues ?? [])}`;
      baseReport.totalWallMs = Number((performance.now() - taskStart).toFixed(2));
      return baseReport;
    }

    // Attempt 1: live exploration + offline verification via real createFluxNodeService.
    const tracker1 = createFreshTracker();
    tracker1.lastView = initialView;
    const ctrl1 = buildActiveSessionController({ task, extSession, page: tab.page, tabId: tab.tabId, tracker: tracker1 });
    activeRef.current = { task, ctrl: ctrl1, tracker: tracker1 };

    const a1Start = performance.now();
    const started1 = await fluxNodes.start(OWNER_CALLER, { name: spec.name, inputs: {} });
    if (!started1.ok) {
      baseReport.status = "start_failed";
      baseReport.failureStage = "fluxnode_start";
      baseReport.error = `${started1.refusal.code}: ${started1.refusal.message}`;
      baseReport.totalWallMs = Number((performance.now() - taskStart).toFixed(2));
      return baseReport;
    }
    const run1 = await readRunToEnd(fluxNodes, started1.value.runId, timeoutMs);
    const a1WallMs = performance.now() - a1Start;

    baseReport.goalCompile = tracker1.goalCompile;
    baseReport.attempt1 = summarizeRunResult(run1.result, run1.events, tracker1, a1WallMs);
    baseReport._rawStepDurationsMs = [...tracker1.stepDurationsMs];
    baseReport.status = tracker1.captchaMidRun ? "captcha_blocked" : (run1.result?.status ?? "failed");
    if (tracker1.captchaMidRun) {
      baseReport.error = `Mid-run anti-bot wall: ${tracker1.captchaMidRun.reason}`;
      baseReport.antiBotCheck = tracker1.captchaMidRun;
    } else if (baseReport.attempt1.endingCause) {
      baseReport.error = baseReport.attempt1.endingCause;
    } else if (baseReport.attempt1.waitingFor) {
      baseReport.error = baseReport.attempt1.waitingFor;
    }

    // Attempt 2: clean saved Flow replay on a brand-new tab if Attempt 1 achieved!
    if (run1.result?.status === "achieved") {
      await closeTabBestEffort(tab.page);
      tab = undefined;
      baseReport.attempt2Replay = await runReplayAttempt({
        task,
        spec,
        extSession,
        fluxNodes,
        timeoutMs,
        activeRef
      });
    }

    baseReport.failureStage = classifyFailureStage(baseReport);
    baseReport.totalWallMs = Number((performance.now() - taskStart).toFixed(2));
    return baseReport;
  } catch (err) {
    baseReport.status = "harness_error";
    baseReport.failureStage = "harness_error";
    baseReport.error = err instanceof Error ? err.message : String(err);
    baseReport.totalWallMs = Number((performance.now() - taskStart).toFixed(2));
    return baseReport;
  } finally {
    activeRef.current = null;
    await closeTabBestEffort(tab?.page);
  }
}
