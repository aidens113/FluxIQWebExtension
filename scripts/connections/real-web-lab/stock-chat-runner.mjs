// End-to-end runner executing real-web-lab tasks in pure unmodified Stock Chrome v159
// driven strictly through the REAL FluxIQ Side Panel Chat UI + local symbolic loopback gateway.

import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { performance } from "node:perf_hooks";
import { pathToFileURL } from "node:url";
import { REAL_WEB_TASKS } from "../real-web-tasks.mjs";
import { REAL_WEB_TASKS_100, REAL_WEB_TASKS_100_BATCHES } from "../real-web-tasks-100/index.mjs";
import {
  COMMERCE_200_BATCHES,
  COMMERCE_200_BY_INDUSTRY,
  COMMERCE_200_TASKS
} from "../real-web-tasks-commerce-200/index.mjs";
import {
  LISTINGS_100_BATCHES,
  LISTINGS_100_BY_TIER,
  LISTINGS_100_TASKS
} from "../real-web-tasks-listings-100/index.mjs";
import { launchStockChrome } from "./chrome-launcher.mjs";
import { parseArgs, REPO_ROOT } from "./cli.mjs";
import { createLabGatewayServer } from "./lab-gateway-server.mjs";

const CAPTCHA_RE = /\b(?:verify you are human|confirm you are human|just a moment\.{0,3}|attention required!?\s*\|\s*cloudflare|cloudflare ray id|i['’]m not a robot|anubis|proof[- ]of[- ]work)\b/iu;

function selectTasks(args) {
  let tasks;
  if (args.suite === "100") {
    tasks = args.batch !== undefined ? (REAL_WEB_TASKS_100_BATCHES[args.batch] ?? []) : REAL_WEB_TASKS_100;
  } else if (args.suite === "commerce200") {
    if (args.industry !== undefined) tasks = COMMERCE_200_BY_INDUSTRY[args.industry] ?? [];
    else if (args.batch !== undefined) tasks = COMMERCE_200_BATCHES[args.batch] ?? [];
    else tasks = COMMERCE_200_TASKS;
  } else if (args.suite === "listings100") {
    if (args.batch !== undefined) tasks = LISTINGS_100_BATCHES[args.batch] ?? [];
    else if (args.tier !== undefined) tasks = LISTINGS_100_BY_TIER[args.tier] ?? [];
    else tasks = LISTINGS_100_TASKS;
    if (args.batch !== undefined && args.tier !== undefined) {
      tasks = tasks.filter((t) => t.tier === args.tier);
    }
  } else if (args.suite === "all") {
    tasks = [...REAL_WEB_TASKS_100, ...COMMERCE_200_TASKS, ...LISTINGS_100_TASKS];
  } else {
    tasks = REAL_WEB_TASKS;
  }
  if (args.offset > 0 || args.limit !== undefined) {
    tasks = tasks.slice(args.offset, args.limit !== undefined ? args.offset + args.limit : undefined);
  }
  if (args.only) {
    tasks = tasks.filter((t) => args.only.has(t.id));
  }
  return tasks;
}

function isAntiBotDiagnostics(diag) {
  if (!diag || typeof diag !== "object") return { blocked: false };
  if (diag.challenge === "captcha" || diag.captcha === true) {
    return { blocked: true, reason: diag.reason ?? "extension_reported_captcha" };
  }
  const title = String(diag.title ?? "");
  const text = String(diag.bodySnippet ?? diag.text ?? "");
  if (CAPTCHA_RE.test(title) || (text.length < 2_500 && CAPTCHA_RE.test(text))) {
    return { blocked: true, reason: `challenge_detected(title=${JSON.stringify(title.slice(0, 80))})` };
  }
  return { blocked: false };
}

export async function runStockChatTask({ task, gateway, timeoutMs = 45_000 }) {
  const taskStart = performance.now();
  const baseReport = {
    taskId: task.id,
    name: task.name,
    startUrl: task.startUrl,
    instruction: task.instruction,
    chromeMode: "stock-chat",
    status: "pending",
    tabId: null,
    panelStatus: null,
    antiBotCheck: null,
    runId: null,
    rows: 0,
    columns: [],
    sampleRows: [],
    p50: null,
    p95: null,
    actions: [],
    cost: { calls: 0, tokens: 0, usd: 0 },
    offline: null,
    goalCompile: { status: "not_started" },
    traceExport: null,
    renderedChatUi: null,
    wallMs: 0
  };

  let tabId;
  try {
    gateway.setActiveUrl(task.startUrl);
    baseReport.panelStatus = await gateway.sendDevTestCommand("panel_status", {}, 8_000).catch((err) => ({ ok: false, error: err.message }));

    const opened = await gateway.sendDevTestCommand("open_tab", { url: task.startUrl, active: true }, 20_000);
    tabId = opened?.tabId ?? opened?.id;
    if (typeof tabId !== "number") {
      baseReport.status = "navigation_failed";
      baseReport.error = `open_tab did not return numeric tabId: ${JSON.stringify(opened)}`;
      baseReport.wallMs = Number((performance.now() - taskStart).toFixed(2));
      return baseReport;
    }
    baseReport.tabId = tabId;
    gateway.setActiveTab(tabId);

    const diagnostics = await gateway.sendDevTestCommand("eval_tab_diagnostics", { tabId }, 10_000).catch((err) => ({ error: err.message }));
    const antiBot = isAntiBotDiagnostics(diagnostics);
    baseReport.antiBotCheck = { ...antiBot, diagnostics };
    if (antiBot.blocked) {
      baseReport.status = "captcha_blocked";
      baseReport.error = antiBot.reason;
      baseReport.wallMs = Number((performance.now() - taskStart).toFixed(2));
      return baseReport;
    }

    const beforeCount = gateway.getCompletedRuns().length;
    const submitResult = await gateway.sendDevTestCommand(
      "chat_submit",
      { prompt: task.instruction, freshThread: true, tabId },
      15_000
    );
    if (submitResult && submitResult.ok === false) {
      baseReport.status = "chat_submit_failed";
      baseReport.error = submitResult.error ?? JSON.stringify(submitResult);
      baseReport.wallMs = Number((performance.now() - taskStart).toFixed(2));
      return baseReport;
    }

    const runSummary = await gateway.waitForRunCompletion(
      timeoutMs + 25_000,
      submitResult?.runId
    ).catch((err) => {
      const latest = gateway.getCompletedRuns();
      if (latest.length > beforeCount) return latest[latest.length - 1];
      throw err;
    });

    baseReport.runId = runSummary.runId;
    baseReport.status = runSummary.status;
    baseReport.rows = runSummary.rows;
    baseReport.columns = runSummary.columns;
    baseReport.sampleRows = runSummary.sampleRows;
    baseReport.p50 = runSummary.p50;
    baseReport.p95 = runSummary.p95;
    baseReport.actions = runSummary.actions;
    baseReport.viewsCaptured = runSummary.viewsCaptured;
    baseReport.initialView = runSummary.initialView;
    baseReport.cost = runSummary.cost;
    baseReport.offline = runSummary.offline;
    baseReport.goalCompile = runSummary.goalCompile;
    baseReport.endingCode = runSummary.endingCode;
    baseReport.endingCause = runSummary.endingCause;
    baseReport.waitingFor = runSummary.waitingFor;
    baseReport.eventsCount = runSummary.eventsCount;
    baseReport.engineLogs = runSummary.engineLogs;
    baseReport.traceExport = runSummary.traceExport ?? null;

    baseReport.renderedChatUi = await gateway.sendDevTestCommand("read_chat_ui", {}, 8_000).catch((err) => ({ ok: false, error: err.message }));
    baseReport.wallMs = Number((performance.now() - taskStart).toFixed(2));
    return baseReport;
  } catch (err) {
    baseReport.status = "harness_error";
    baseReport.error = err instanceof Error ? err.message : String(err);
    baseReport.renderedChatUi = await gateway.sendDevTestCommand("read_chat_ui", {}, 5_000)
      .catch((readErr) => ({ ok: false, error: readErr instanceof Error ? readErr.message : String(readErr) }));
    baseReport.wallMs = Number((performance.now() - taskStart).toFixed(2));
    return baseReport;
  } finally {
    if (typeof tabId === "number") {
      await gateway.sendDevTestCommand("close_tab", { tabId }, 8_000)
        .catch(/* best-effort: tab may already be closed during task teardown */ () => undefined);
    }
  }
}

export function resolveStockChatReplayCorpusDir({ args, repoRoot = REPO_ROOT, argv = process.argv.slice(2) } = {}) {
  const disableReplayExport =
    args?.noReplayExport === true ||
    args?.replayExport === false ||
    (args?.noReplayExport === undefined && Array.isArray(argv) && argv.includes("--no-replay-export"));
  if (disableReplayExport) return undefined;
  if (typeof args?.replayCorpusDir === "string" && args.replayCorpusDir.trim().length > 0) {
    return path.resolve(args.replayCorpusDir.trim());
  }
  return path.join(repoRoot, ".fluxiq", "real-web-lab", "replay-corpus");
}

export function resolveStockChatTraceMetadata(task, args) {
  return {
    industry: task?.industry ?? task?.niche ?? args?.suite ?? "general",
    suite: args?.suite ?? "stock-chat"
  };
}

export async function runStockChatLab({ args, tasks, repoRoot = REPO_ROOT }) {
  if (!tasks || tasks.length === 0) {
    throw new Error("No tasks matched the selected suite/filter for stock-chat mode.");
  }
  const replayCorpusDir = resolveStockChatReplayCorpusDir({ args, repoRoot });
  const reports = [];
  const extPath = path.join(repoRoot, "apps", "extension", "dist", "chrome");

  for (const task of tasks) {
    let gateway;
    let chrome;
    try {
      const { industry: taskIndustry, suite: taskSuite } = resolveStockChatTraceMetadata(task, args);
      gateway = await createLabGatewayServer({
        repoRoot,
        flowStorePath: args.flowStorePath,
        freshFlows: args.freshFlows,
        taskTimeoutMs: args.timeoutMs,
        defaultStartUrl: task.startUrl,
        defaultTaskId: task.id,
        industry: taskIndustry,
        suite: taskSuite,
        ...(replayCorpusDir ? { replayCorpusDir } : {})
      });
      chrome = await launchStockChrome({
        chromeExe: args.chromeExe,
        profileDir: args.chromeProfile,
        extPath,
        openSidePanel: true,
        configure: {
          gatewayUrl: gateway.gatewayUrl,
          coreApiUrl: gateway.coreApiUrl,
          enrolmentTicket: gateway.enrolmentTicket,
          clientName: "FluxIQ Stock Chrome v159 Lab"
        }
      });
      await gateway.waitForSessionReady(20_000);
      console.error(
        `[stock-chat] [${task.id}] Stock Chrome ready: exe=${chrome.chromeExecutable} ext=${chrome.extensionId} sidePanel=${chrome.sidePanelOpen}`
      );
      const report = await runStockChatTask({ task, gateway, timeoutMs: args.timeoutMs });
      report.chromeExecutable = chrome.chromeExecutable;
      report.extensionId = chrome.extensionId;
      report.sidePanelOpen = chrome.sidePanelOpen;
      reports.push(report);
      console.error(
        `  - [${task.id}] status=${report.status} rows=${report.rows} actions=${report.actions.length} p50=${report.p50 ?? "-"}ms p95=${report.p95 ?? "-"}ms llm=${report.cost?.calls ?? 0} wallMs=${report.wallMs}${report.error ? ` | ${String(report.error).slice(0, 140)}` : ""}`
      );
    } finally {
      await gateway?.close().catch(/* best-effort: lab gateway may already be closed on teardown */ () => undefined);
      await chrome?.close().catch(/* best-effort: Stock Chrome process may already be closed on teardown */ () => undefined);
    }
  }

  const achieved = reports.filter((r) => r.status === "achieved").length;
  const captchaBlocked = reports.filter((r) => r.status === "captcha_blocked").length;
  const llmCallsTotal = reports.reduce((sum, r) => sum + (r.cost?.calls ?? 0), 0);
  const payload = {
    generatedAt: new Date().toISOString(),
    config: {
      chromeMode: "stock-chat",
      reasoner: "symbolic",
      offlineEngine: true,
      recordings: true,
      teacherOnGap: "off",
      scopeActs: ["read"],
      taskTimeoutMs: args.timeoutMs,
      replayCorpusDir: replayCorpusDir ?? null
    },
    summary: {
      totalTasks: reports.length,
      testableTasks: Math.max(0, reports.length - captchaBlocked),
      achieved,
      captchaBlocked,
      llmCallsTotal,
      totalExtractedRows: reports.reduce((sum, r) => sum + (r.rows ?? 0), 0)
    },
    reports
  };
  if (args.jsonOut) {
    await mkdir(path.dirname(args.jsonOut), { recursive: true });
    await writeFile(args.jsonOut, JSON.stringify(payload, null, 2), "utf8");
    console.error(`[stock-chat] Wrote JSON report to ${args.jsonOut}`);
  }
  console.log(JSON.stringify(payload, null, 2));
  return payload;
}

async function main() {
  const argv = process.argv.slice(2);
  const args = parseArgs(argv);
  if (argv.includes("--no-replay-export")) args.noReplayExport = true;
  const tasks = selectTasks(args);
  await runStockChatLab({ args, tasks });
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  void main().catch((err) => {
    console.error(err);
    process.exitCode = 1;
  });
}
