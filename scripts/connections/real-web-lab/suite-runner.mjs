import { existsSync } from "node:fs";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { REPO_ROOT } from "./cli.mjs";
import {
  createInstrumentedSymbolicHost,
  createPersistentJsonFlowStore,
  loadCoreModules,
  loadDomainEnvironmentBundle
} from "./core-loader.mjs";
import { launchRealExtensionContext } from "./extension-session.mjs";
import { summarizeSuite } from "./metrics.mjs";
import { runSingleTask } from "./task-runner.mjs";

async function createWorkerRuntime({ core, modelDb, flowStore, webEnvironment }) {
  const dataDir = await mkdtemp(path.join(os.tmpdir(), "fluxiq-real-web-lab-svc-"));
  const activeRef = { current: null };
  const instrumentedHost = createInstrumentedSymbolicHost({ core, modelDb, flowStore, webEnvironment, activeRef });
  const service = new core.AutomationStudioService({
    dataDir,
    llmProviderResolver: () => {
      throw new Error("ZERO-LLM violation: llmProviderResolver invoked in real-web symbolic lab.");
    }
  });
  const fluxNodes = core.createFluxNodeService({
    service,
    domainId: webEnvironment.id,
    symbolic: instrumentedHost,
    runStore: core.createMemoryFluxNodeRunStore()
  });
  return {
    activeRef,
    fluxNodes,
    close: async () => {
      await fluxNodes.close?.();
      await instrumentedHost.close();
      await service.close();
      await rm(dataDir, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
    }
  };
}

export async function runRealWebLab({ args, tasks, repoRoot = REPO_ROOT }) {
  const selectedTasks = args.only ? tasks.filter((t) => args.only.has(t.id)) : [...tasks];
  if (selectedTasks.length === 0) {
    throw new Error(`No tasks matched --only filter: ${[...(args.only ?? [])].join(", ")}`);
  }

  const { webEnvironment, resolveCoreRoot } = await loadDomainEnvironmentBundle(repoRoot);
  const coreRoot = resolveCoreRoot();
  const globalPath = path.join(coreRoot, ".fluxiq", "models", "global-model.fxkm");
  const l2Path = path.join(repoRoot, ".fluxiq", "models", "env-web.fxkm");
  if (!existsSync(globalPath) || !existsSync(l2Path)) {
    throw new Error(`Missing live FXKM models: ${globalPath}, ${l2Path}`);
  }

  const core = await loadCoreModules(coreRoot);
  const modelDb = await core.openLayeredModelDatabase({ globalPath, envPaths: [l2Path] });
  const fxkmStatsRaw = await modelDb.getStats();
  const flowStore = await createPersistentJsonFlowStore(args.flowStorePath, args.freshFlows);

  const headedQuota = args.headed
    ? selectedTasks.length
    : Math.min(Math.max(0, args.headedCount ?? 0), selectedTasks.length);
  const headedTasks = selectedTasks.slice(0, headedQuota);
  const headlessTasks = selectedTasks.slice(headedQuota);
  const headlessWorkers = Math.max(1, Math.min(args.concurrency ?? 4, headlessTasks.length || 1));

  const orderedReports = new Array(selectedTasks.length);
  let lastExtManifest;
  let writeChain = Promise.resolve();

  const buildPayload = () => {
    const reports = orderedReports.filter(Boolean);
    const summary = summarizeSuite(
      reports,
      { globalPath, l2Path, ...fxkmStatsRaw },
      lastExtManifest,
      { filePath: flowStore.filePath, persistedEntries: flowStore.count() }
    );
    const cleanedReports = reports.map(({ _rawStepDurationsMs: _ignored, ...rest }) => rest);
    return {
      generatedAt: new Date().toISOString(),
      config: {
        reasoner: "symbolic",
        offlineEngine: true,
        recordings: true,
        teacherOnGap: "off",
        scopeActs: ["read"],
        taskTimeoutMs: args.timeoutMs,
        headedCount: headedQuota,
        concurrency: headlessWorkers,
        coreRoot
      },
      summary,
      reports: cleanedReports
    };
  };

  const writeReportFile = () => {
    if (!args.jsonOut) return Promise.resolve(undefined);
    writeChain = writeChain.then(async () => {
      const payload = buildPayload();
      await mkdir(path.dirname(args.jsonOut), { recursive: true });
      await writeFile(args.jsonOut, JSON.stringify(payload, null, 2), "utf8");
      return payload;
    });
    return writeChain;
  };

  const logTaskDone = (task, browserMode, report) => {
    console.error(
      `  - [${task.id}] (${browserMode}) status=${report.status} stage=${report.failureStage ?? "passed"} goalCompile=${report.goalCompile?.status} nodes=${report.initialView?.nodeCount ?? "-"} lists=${report.initialView?.listNodeCount ?? "-"} actions=${report.attempt1?.actionsDispatched?.length ?? 0} rows=${report.attempt1?.extracted?.rowCount ?? 0} p50=${report.attempt1?.symbolicStepP50Ms ?? "-"}ms p95=${report.attempt1?.symbolicStepP95Ms ?? "-"}ms wallMs=${report.totalWallMs}${report.error ? ` | ${String(report.error).slice(0, 140)}` : ""}`
    );
  };

  console.error(
    `[real-web-lab] FXKM mounted: digest=${String(fxkmStatsRaw.combinedDigest ?? "").slice(0, 12)} | flowStore=${flowStore.filePath} (existing=${flowStore.count()})`
  );
  console.error(
    `[real-web-lab] Running ${selectedTasks.length} real public website task(s) (headed=${headedQuota}, headless=${headlessTasks.length} @ concurrency=${headlessWorkers}, timeout=${args.timeoutMs}ms, reasoner=symbolic, offlineEngine=true, recordings=true, teacherOnGap=off)...`
  );

  try {
    if (headedTasks.length > 0) {
      const runtime = await createWorkerRuntime({ core, modelDb, flowStore, webEnvironment });
      const extSession = await launchRealExtensionContext(repoRoot, { headless: false });
      lastExtManifest = extSession.extManifest;
      console.error(
        `[real-web-lab] Extension loaded (NON-HEADLESS visible Chrome): ${extSession.extManifest.name} v${extSession.extManifest.version} (${extSession.extManifest.id}) from ${extSession.extPath}`
      );
      try {
        for (let idx = 0; idx < headedTasks.length; idx += 1) {
          const task = headedTasks[idx];
          console.error(`  > [${task.id}] (headed) loading ${task.startUrl} ...`);
          const report = await runSingleTask({
            task,
            extSession,
            fluxNodes: runtime.fluxNodes,
            webEnvironment,
            timeoutMs: args.timeoutMs,
            activeRef: runtime.activeRef
          });
          orderedReports[idx] = { ...report, browserMode: "headed" };
          logTaskDone(task, "headed", report);
          await writeReportFile();
        }
      } finally {
        await extSession.close();
        await runtime.close();
      }
    }

    if (headlessTasks.length > 0) {
      console.error(
        `[real-web-lab] Launching ${headlessWorkers} parallel headless Chrome lane(s) for ${headlessTasks.length} site(s)...`
      );
      let cursor = 0;
      const runLane = async (laneId) => {
        const runtime = await createWorkerRuntime({ core, modelDb, flowStore, webEnvironment });
        const extSession = await launchRealExtensionContext(repoRoot, { headless: true });
        if (!lastExtManifest) lastExtManifest = extSession.extManifest;
        try {
          while (cursor < headlessTasks.length) {
            const localIdx = cursor;
            cursor += 1;
            const globalIdx = headedQuota + localIdx;
            const task = headlessTasks[localIdx];
            console.error(`  > [lane ${laneId}] [${task.id}] (headless) loading ${task.startUrl} ...`);
            const report = await runSingleTask({
              task,
              extSession,
              fluxNodes: runtime.fluxNodes,
              webEnvironment,
              timeoutMs: args.timeoutMs,
              activeRef: runtime.activeRef
            });
            orderedReports[globalIdx] = { ...report, browserMode: "headless" };
            logTaskDone(task, "headless", report);
            await writeReportFile();
          }
        } finally {
          await extSession.close();
          await runtime.close();
        }
      };
      await Promise.all(Array.from({ length: headlessWorkers }, (_, i) => runLane(i + 1)));
    }

    const payload = (await writeReportFile()) ?? buildPayload();
    if (args.jsonOut) {
      console.error(`[real-web-lab] Wrote JSON report to ${args.jsonOut}`);
    }
    console.log(JSON.stringify(payload, null, 2));
  } finally {
    await modelDb.close();
  }
}
