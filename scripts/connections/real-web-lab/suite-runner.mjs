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

  let extSession;
  const reports = [];
  const headedQuota = args.headed
    ? selectedTasks.length
    : Math.min(Math.max(0, args.headedCount ?? 0), selectedTasks.length);
  let lastExtManifest;
  try {
    const startHeadless = headedQuota === 0;
    extSession = await launchRealExtensionContext(repoRoot, { headless: startHeadless });
    lastExtManifest = extSession.extManifest;
    console.error(
      `[real-web-lab] Extension loaded (${startHeadless ? "headless" : "NON-HEADLESS visible Chrome"}): ${extSession.extManifest.name} v${extSession.extManifest.version} (${extSession.extManifest.id}) from ${extSession.extPath}`
    );
    console.error(
      `[real-web-lab] FXKM mounted: digest=${String(fxkmStatsRaw.combinedDigest ?? "").slice(0, 12)} | flowStore=${flowStore.filePath} (existing=${flowStore.count()})`
    );
    console.error(
      `[real-web-lab] Running ${selectedTasks.length} real public website task(s) (headed=${headedQuota}, headless=${selectedTasks.length - headedQuota}, timeout=${args.timeoutMs}ms, reasoner=symbolic, offlineEngine=true, recordings=true, teacherOnGap=off)...`
    );

    const buildPayload = () => {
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
          coreRoot
        },
        summary,
        reports: cleanedReports
      };
    };

    const writeReportFile = async () => {
      if (!args.jsonOut) return undefined;
      const payload = buildPayload();
      await mkdir(path.dirname(args.jsonOut), { recursive: true });
      await writeFile(args.jsonOut, JSON.stringify(payload, null, 2), "utf8");
      return payload;
    };

    for (let idx = 0; idx < selectedTasks.length; idx += 1) {
      const task = selectedTasks[idx];
      if (headedQuota > 0 && idx === headedQuota) {
        await extSession.close();
        extSession = await launchRealExtensionContext(repoRoot, { headless: true });
        lastExtManifest = extSession.extManifest;
        console.error(
          `[real-web-lab] Switched to headless Chrome after ${headedQuota} non-headless visible site(s) for remaining ${selectedTasks.length - idx} site(s).`
        );
      }
      const browserMode = idx < headedQuota ? "headed" : "headless";
      console.error(`  > [${task.id}] (${browserMode}) loading ${task.startUrl} ...`);
      const report = await runSingleTask({
        task,
        extSession,
        fluxNodes,
        webEnvironment,
        timeoutMs: args.timeoutMs,
        activeRef
      });
      reports.push({ ...report, browserMode });
      console.error(
        `  - [${task.id}] (${browserMode}) status=${report.status} stage=${report.failureStage ?? "passed"} goalCompile=${report.goalCompile?.status} nodes=${report.initialView?.nodeCount ?? "-"} lists=${report.initialView?.listNodeCount ?? "-"} actions=${report.attempt1?.actionsDispatched?.length ?? 0} rows=${report.attempt1?.extracted?.rowCount ?? 0} p50=${report.attempt1?.symbolicStepP50Ms ?? "-"}ms p95=${report.attempt1?.symbolicStepP95Ms ?? "-"}ms wallMs=${report.totalWallMs}${report.error ? ` | ${String(report.error).slice(0, 140)}` : ""}`
      );
      await writeReportFile();
    }

    const payload = (await writeReportFile()) ?? buildPayload();
    if (args.jsonOut) {
      console.error(`[real-web-lab] Wrote JSON report to ${args.jsonOut}`);
    }
    console.log(JSON.stringify(payload, null, 2));
  } finally {
    await fluxNodes.close?.();
    await instrumentedHost.close();
    await service.close();
    await modelDb.close();
    await extSession?.close();
    await rm(dataDir, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
  }
}
