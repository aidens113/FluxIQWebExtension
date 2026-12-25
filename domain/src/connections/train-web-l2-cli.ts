import { mkdir, writeFile } from "node:fs/promises";
import { existsSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { performance } from "node:perf_hooks";
import { openFxkmLayeredStore } from "@fluxiq/fxkm";
import { webEnvironment } from "../environment";
import { loadCoreConnectionsRuntime, loadCoreModelDbModule, resolveCoreRoot } from "./core-bridge";
import {
  extractWebL2KnowledgeFromMind2Web,
  fetchOrLoadMind2WebContrasts,
  fetchOrLoadMind2WebSample
} from "./mind2web-trainer";
import type { CoreInduceRelationalRuleFn } from "./mind2web-miner";
import { buildWebL2Pack } from "./web";
import type { FxkmLookupBenchmark, Mind2WebContrastDataset } from "./web";

function findRepoRoot(startDir: string): string {
  let cursor = path.resolve(startDir);
  for (;;) {
    if (existsSync(path.join(cursor, "pnpm-workspace.yaml"))) return cursor;
    const parent = path.dirname(cursor);
    if (parent === cursor) return path.resolve(startDir, "..", "..", "..");
    cursor = parent;
  }
}

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = findRepoRoot(HERE);

function parseIntArg(args: readonly string[], flag: string, fallback: number): number {
  const index = args.indexOf(flag);
  if (index < 0 || index + 1 >= args.length) return fallback;
  const parsed = Number(args[index + 1]);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : fallback;
}

function summarizeLatencies(
  queryName: string,
  samplesMs: readonly number[],
  sampleHits: number
): FxkmLookupBenchmark {
  const sorted = [...samplesMs].sort((a, b) => a - b);
  const sum = sorted.reduce((acc, v) => acc + v, 0);
  const mid = Math.floor(sorted.length / 2);
  const p50 = sorted.length === 0
    ? 0
    : sorted.length % 2 === 1
      ? (sorted[mid] ?? 0)
      : ((sorted[mid - 1] ?? 0) + (sorted[mid] ?? 0)) / 2;
  const p95Index = Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95));
  return {
    queryName,
    iterations: sorted.length,
    avgMs: Number((sum / Math.max(1, sorted.length)).toFixed(4)),
    p50Ms: Number(p50.toFixed(4)),
    p95Ms: Number((sorted[p95Index] ?? 0).toFixed(4)),
    maxMs: Number((sorted[sorted.length - 1] ?? 0).toFixed(4)),
    sampleHits
  };
}

function benchmarkLayeredStore(l1Path: string, l2Path: string): {
  readonly stats: unknown;
  readonly benchmarks: readonly FxkmLookupBenchmark[];
} {
  const store = openFxkmLayeredStore({
    l1Path,
    l2Paths: [l2Path]
  });
  try {
    const stats = store.getStats();
    const iterations = 100;
    const benchmarks: FxkmLookupBenchmark[] = [];

    // 1. L2-specific cookie banner lexicon lookup (absent in L1!)
    {
      const times: number[] = [];
      let hits = 0;
      for (let i = 0; i < iterations; i += 1) {
        const t0 = performance.now();
        const res = store.lookupLexiconByTokens(["cookie", "cookies", "reject", "accept", "checkout"], 16);
        times.push(performance.now() - t0);
        hits = Object.values(res).reduce((acc, arr) => acc + arr.length, 0);
      }
      benchmarks.push(summarizeLatencies("layered.lookupLexiconByTokens(cookie+checkout)", times, hits));
    }

    // 2. Layered L1+L2 taxonomy isSubtypeOf (Euler-tour / BFL oracle)
    {
      const times: number[] = [];
      let hits = 0;
      for (let i = 0; i < iterations; i += 1) {
        const t0 = performance.now();
        const a = store.isSubtypeOf("field[search]", "ui_control");
        const b = store.isSubtypeOf("mug", "container");
        const c = store.isSubtypeOf("dialog", "ui_region");
        times.push(performance.now() - t0);
        hits = Number(a) + Number(b) + Number(c);
      }
      benchmarks.push(summarizeLatencies("layered.isSubtypeOf(3 checks L1+L2)", times, hits));
    }

    // 3. Layered rule trigger lookup
    {
      const times: number[] = [];
      let hits = 0;
      for (let i = 0; i < iterations; i += 1) {
        const t0 = performance.now();
        const rules = store.lookupRulesByTriggers([], [], ["click", "type", "read_list"], ["add_to_cart", "cookie_reject", "submit_form"]);
        times.push(performance.now() - t0);
        hits = rules.length;
      }
      benchmarks.push(summarizeLatencies("layered.lookupRulesByTriggers(web actions)", times, hits));
    }

    // 4. Layered action_risk + affordance + bigram + trigram + verb prior exact lookups
    {
      const times: number[] = [];
      let hits = 0;
      for (let i = 0; i < iterations; i += 1) {
        const t0 = performance.now();
        const r1 = store.lookupFacts("action_risk", "confirm_order", 8);
        const r2 = store.lookupFacts("action_risk", "delete_permanent", 8);
        const r3 = store.lookupFacts("web_kind_action_affordance", "button", 16);
        const r4 = store.lookupFacts("web_action_transition_bigram", "field", 16);
        const r5 = store.lookupFacts("web_action_transition_trigram", "link", 16);
        const r6 = store.lookupFacts("web_task_verb_action_prior", "find", 16);
        times.push(performance.now() - t0);
        hits = r1.length + r2.length + r3.length + r4.length + r5.length + r6.length;
      }
      benchmarks.push(summarizeLatencies("layered.lookupFacts(risk+afford+ngrams+verb)", times, hits));
    }

    return { stats, benchmarks };
  } finally {
    store.close();
  }
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const coreRoot = resolveCoreRoot();
  const targetTasks = parseIntArg(args, "--tasks", 1009);
  const batchSize = parseIntArg(args, "--batch", 10);
  const concurrency = parseIntArg(args, "--concurrency", 4);
  const skipDownload = args.includes("--offline-only");
  const fetchContrasts = args.includes("--fetch-contrasts");
  const contrastTasks = parseIntArg(args, "--contrast-tasks", 60);
  const forceRefresh = args.includes("--refresh");

  const cachePath = path.join(REPO_ROOT, ".fluxiq", "datasets", "mind2web-cc-by-4", "structural-sample.json");
  const contrastCachePath = path.join(REPO_ROOT, ".fluxiq", "datasets", "mind2web-cc-by-4", "contrast-sample.json");
  const outModelPath = path.join(REPO_ROOT, ".fluxiq", "models", "env-web.fxkm");
  const outReportPath = path.join(REPO_ROOT, ".fluxiq", "models", "env-web.report.json");
  const l1ModelPath = path.join(coreRoot, ".fluxiq", "models", "global-model.fxkm");

  const coreRuntime = await loadCoreConnectionsRuntime(coreRoot);
  const runtimeBag = coreRuntime as unknown as Readonly<Record<string, unknown>>;
  const induceRelationalRule =
    typeof runtimeBag.induceRelationalRule === "function"
      ? (runtimeBag.induceRelationalRule as CoreInduceRelationalRuleFn)
      : undefined;
  const coreModelDb = await loadCoreModelDbModule(coreRoot);

  let extraFacts: readonly import("@fluxiq/contracts/connections").KnowledgeFact[] = [];
  let extraLexicon: readonly import("@fluxiq/contracts/connections").ConceptLexiconEntry[] = [];
  let extraRules: readonly import("@fluxiq/contracts/connections").ConnectionRule[] = [];
  let m2wReport: unknown = { skipped: true };

  if (!skipDownload || existsSync(cachePath)) {
    const dataset = await fetchOrLoadMind2WebSample({
      cachePath,
      targetTasks,
      batchSize,
      concurrency,
      forceRefresh,
      log: (line) => console.error(`[mind2web] ${line}`)
    });
    let contrastDataset: Mind2WebContrastDataset | undefined;
    if ((fetchContrasts && !skipDownload) || existsSync(contrastCachePath)) {
      contrastDataset = await fetchOrLoadMind2WebContrasts({
        cachePath: contrastCachePath,
        targetTasks: contrastTasks,
        batchSize: 5,
        concurrency,
        forceRefresh: fetchContrasts && forceRefresh,
        log: (line) => console.error(`[mind2web-contrasts] ${line}`)
      });
    }
    const extracted = extractWebL2KnowledgeFromMind2Web(dataset, {
      ...(contrastDataset !== undefined ? { contrastDataset } : {}),
      ...(induceRelationalRule !== undefined ? { induceRelationalRule } : {})
    });
    extraFacts = extracted.facts;
    extraLexicon = extracted.lexicon;
    extraRules = extracted.acceptedRules;
    m2wReport = {
      dataset: extracted.dataset,
      extractedFacts: extracted.facts.length,
      extractedLexicon: extracted.lexicon.length,
      acceptedInducedRules: extracted.acceptedRules.length,
      ilpStats: extracted.ilpStats,
      contrastCache: contrastDataset !== undefined
        ? {
            path: contrastCachePath,
            sampledTasks: contrastDataset.sampledTasks,
            distinctWebsites: contrastDataset.distinctWebsites,
            steps: contrastDataset.steps.length,
            totalNegCandidatesSeen: contrastDataset.totalNegCandidatesSeen
          }
        : { skipped: true },
      observabilityGap: extracted.observabilityGap,
      rawCandidateGap: extracted.rawCandidateGap
    };
  }

  const webPack = buildWebL2Pack({ extraFacts, extraLexicon, extraRules });
  const verification = coreRuntime.verifyKnowledgeBase(
    [coreRuntime.FLUXIQ_GLOBAL_MODEL_V1, webPack],
    webEnvironment,
    { rejectShadowedRules: true }
  );

  const errors = verification.issues.filter((i) => i.severity === "error");
  if (!verification.ok || errors.length > 0) {
    console.error("Web L2 verification failed:", JSON.stringify(verification.issues, null, 2));
    process.exitCode = 1;
    return;
  }

  await mkdir(path.dirname(outModelPath), { recursive: true });
  const written = await coreModelDb.writeKnowledgePackToModelDb({
    filePath: outModelPath,
    pack: webPack,
    withTrigram: true,
    withProvenance: true
  });

  const fileSizeBytes = statSync(outModelPath).size;
  const layered = existsSync(l1ModelPath)
    ? benchmarkLayeredStore(l1ModelPath, outModelPath)
    : { stats: { skipped: true, reason: `Missing L1 model at ${l1ModelPath}` }, benchmarks: [] };

  const summary = {
    packId: webPack.id,
    version: webPack.version,
    environmentId: webPack.environmentId,
    layer: webPack.layer,
    license: webPack.license,
    digest: webPack.digest,
    counts: {
      facts: webPack.facts.length,
      lexicon: webPack.lexicon.length,
      rules: webPack.rules.length,
      factRules: webPack.rules.filter((r) => r.kind === "fact").length,
      transitionRules: webPack.rules.filter((r) => r.kind === "transition").length,
      methodRules: webPack.rules.filter((r) => r.kind === "method").length
    },
    verification: {
      ok: verification.ok,
      errorCount: errors.length,
      warningCount: verification.issues.length - errors.length,
      issues: verification.issues
    },
    fxkm: {
      path: outModelPath,
      fileSizeBytes,
      symbolCount: written.symbolCount,
      factCount: written.factCount,
      lexiconCount: written.lexiconCount,
      ruleCount: written.ruleCount,
      digest: written.digest
    },
    mind2web: m2wReport,
    layeredL1PlusL2: layered
  };

  await writeFile(outReportPath, JSON.stringify(summary, null, 2), "utf8");
  console.log(JSON.stringify(summary, null, 2));
}

void main().catch((err) => {
  console.error("train-web-l2 failed:", err);
  process.exitCode = 1;
});
