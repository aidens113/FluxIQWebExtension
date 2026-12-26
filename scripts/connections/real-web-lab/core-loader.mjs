import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { performance } from "node:perf_hooks";
import { pathToFileURL } from "node:url";
import { REPO_ROOT } from "./cli.mjs";

const domainRequire = createRequire(path.join(REPO_ROOT, "domain", "package.json"));
const { build } = domainRequire("esbuild");

export async function loadDomainEnvironmentBundle(repoRoot = REPO_ROOT) {
  const outFile = path.join(repoRoot, "domain", ".test-build-scratch", "real-web-lab", "domain-env.mjs");
  await mkdir(path.dirname(outFile), { recursive: true });
  await build({
    stdin: {
      contents: `
        export { webEnvironment } from "./domain/src/environment/index.ts";
        export { resolveCoreRoot } from "./domain/src/connections/index.ts";
      `,
      resolveDir: repoRoot,
      loader: "ts"
    },
    outfile: outFile,
    bundle: true,
    platform: "node",
    target: ["node22"],
    format: "esm",
    external: ["fluxiq", "fluxiq/*", "@fluxiq/fxkm", "@fluxiq/fxkm/*", "@fluxiq/sdk", "@fluxiq/sdk/*"],
    logLevel: "error"
  });
  return import(pathToFileURL(outFile).href);
}

export async function loadCoreModules(coreRoot) {
  const base = path.join(coreRoot, "packages", "fluxiq", "dist", "framework");
  const [serviceMod, fluxNodeMod, symbolicMod, modelDbMod] = await Promise.all([
    import(pathToFileURL(path.join(base, "automation-service", "service.js")).href),
    import(pathToFileURL(path.join(base, "automation-service", "service", "fluxnode", "index.js")).href),
    import(pathToFileURL(path.join(base, "automation-service", "service", "fluxnode", "symbolic", "index.js")).href),
    import(pathToFileURL(path.join(base, "persistence", "automation", "connections", "model-db", "index.js")).href)
  ]);
  return {
    AutomationStudioService: serviceMod.AutomationStudioService,
    createFluxNodeService: fluxNodeMod.createFluxNodeService,
    createMemoryFluxNodeRunStore: fluxNodeMod.createMemoryFluxNodeRunStore,
    createFluxNodeSymbolicHost: symbolicMod.createFluxNodeSymbolicHost,
    openLayeredModelDatabase: modelDbMod.openLayeredModelDatabase
  };
}

export async function createPersistentJsonFlowStore(filePath, fresh = false) {
  const keyStr = (key) => JSON.stringify([key.flowId, key.environmentId, key.goalId]);
  const map = new Map();
  if (!fresh && existsSync(filePath)) {
    try {
      const parsed = JSON.parse(await readFile(filePath, "utf8"));
      if (parsed && typeof parsed === "object" && Array.isArray(parsed.entries)) {
        for (const entry of parsed.entries) {
          if (Array.isArray(entry) && typeof entry[0] === "string" && entry[1]) {
            map.set(entry[0], entry[1]);
          }
        }
      }
    } catch (err) {
      console.warn(
        `[real-web-lab] Could not parse existing flow store at ${filePath}: ${err instanceof Error ? err.message : String(err)}`
      );
    }
  }
  let persistChain = Promise.resolve();
  const persist = () => {
    persistChain = persistChain.then(async () => {
      await mkdir(path.dirname(filePath), { recursive: true });
      const payload = JSON.stringify({ version: 1, updatedAt: new Date().toISOString(), entries: [...map.entries()] }, null, 2);
      await writeFile(filePath, payload, "utf8");
    });
    return persistChain;
  };
  return {
    filePath,
    count: () => map.size,
    get: (key) => {
      const found = map.get(keyStr(key));
      return found !== undefined ? structuredClone(found) : undefined;
    },
    set: async (key, flow) => {
      map.set(keyStr(key), structuredClone(flow));
      await persist();
    },
    delete: async (key) => {
      map.delete(keyStr(key));
      await persist();
    }
  };
}

export function createInstrumentedSymbolicHost({ core, modelDb, flowStore, webEnvironment, activeRef }) {
  const innerHost = core.createFluxNodeSymbolicHost({
    modelDb,
    flowStore,
    onEngineLog: (entry) => {
      activeRef.current?.tracker.engineLogs.push(entry);
    },
    onLastingPermission: async (req) => ({
      allowed: false,
      waitForPerson: true,
      reason: `Read-only real-web lab refused lasting action "${req.action}" (${req.lastingClass}).`
    }),
    resolveEnvironment: () => {
      const current = activeRef.current;
      if (!current) throw new Error("No active real-web lab tab session.");
      return {
        environment: webEnvironment,
        getView: () => current.ctrl.getView(),
        dispatch: (req) => current.ctrl.dispatch(req)
      };
    }
  });

  // Pure observation wrapper: records goalCompile status/error and per-step symbolic decision latency
  // without altering any Core behavior.
  return {
    flowStore,
    close: () => innerHost.close(),
    prepare: async (request) => {
      const prepT0 = performance.now();
      const binding = await innerHost.prepare(request);
      const compileMs = Number((performance.now() - prepT0).toFixed(2));
      const tracker = activeRef.current?.tracker;
      if (tracker) {
        if (binding.goalResolutionError) {
          const match = /symbolic_goal_compile_failed \(([^)]+)\): ([\s\S]*)/u.exec(binding.goalResolutionError);
          tracker.goalCompile = {
            status: "failed",
            code: match?.[1] ?? "unknown",
            error: binding.goalResolutionError,
            compileMs
          };
        } else if (binding.goal) {
          tracker.goalCompile = {
            status: "ok",
            goalKind: binding.goal.kind,
            goalId: binding.goal.id ?? null,
            goalSpec: binding.goal,
            compileMs
          };
        } else {
          tracker.goalCompile = { status: "missing", compileMs };
        }
        console.error(
          `    [${activeRef.current?.task?.id ?? "?"}] prepare: goalCompile=${tracker.goalCompile.status} kind=${tracker.goalCompile.goalKind ?? "-"} id=${tracker.goalCompile.goalId ?? "-"} ${compileMs}ms`
        );
      }
      const wrappedDecide = binding.decideStep
        ? (stepInput) => {
            const t0 = performance.now();
            try {
              const dec = binding.decideStep(stepInput);
              const ms = performance.now() - t0;
              tracker?.stepDurationsMs.push(ms);
              if (tracker && (tracker.stepDurationsMs.length <= 2 || ms >= 250)) {
                console.error(
                  `    [${activeRef.current?.task?.id ?? "?"}] decide#${tracker.stepDurationsMs.length} status=${dec.status} action=${dec.action?.action ?? "-"} target=${dec.action?.targetNodeId ?? "-"} rule=${dec.proofTree?.winner?.ruleId ?? "-"} ${ms.toFixed(1)}ms`
                );
              }
              return dec;
            } catch (err) {
              tracker?.stepDurationsMs.push(performance.now() - t0);
              console.error(
                `    [${activeRef.current?.task?.id ?? "?"}] decide#${(tracker?.stepDurationsMs.length ?? 0)} THREW:`,
                err instanceof Error ? (err.stack ?? err.message) : err
              );
              throw err;
            }
          }
        : undefined;
      return {
        ...binding,
        ...(wrappedDecide ? { decideStep: wrappedDecide } : {})
      };
    }
  };
}
