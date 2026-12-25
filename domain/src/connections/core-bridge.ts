import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import type {
  ContrastiveProofTree,
  GoalSpec,
  KnowledgeGap,
  KnowledgePack
} from "@fluxiq/contracts/connections";
import type { JsonObject, JsonValue } from "@fluxiq/contracts/core";
import type { Environment, EnvironmentView } from "@fluxiq/contracts/environment-nodes";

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
export const DEFAULT_CORE_ROOT = path.resolve(findRepoRoot(HERE), "..", "FluxIQ_Connections_Experimental");

export interface CoreVerificationIssue {
  readonly code: string;
  readonly severity: "error" | "warning";
  readonly message: string;
  readonly packId?: string;
  readonly ruleId?: string;
  readonly attribute?: string;
  readonly action?: string;
}

export interface CoreVerificationResult {
  readonly ok: boolean;
  readonly issues: readonly CoreVerificationIssue[];
}

export interface CoreCompiledKnowledgeBase {
  readonly modelDigest: string;
  readonly packIds: readonly string[];
  readonly facts: readonly unknown[];
  readonly lexicon: readonly unknown[];
  readonly factRules: readonly unknown[];
  readonly transitionRules: readonly unknown[];
  readonly methodRules: readonly unknown[];
}

export interface CoreSymbolicRunOutcome {
  readonly status: "achieved" | "knowledge_gap" | "waiting_for_person" | "permission_refused" | "failed";
  readonly endingCode: string;
  readonly path: "replayed" | "explored" | "repaired";
  readonly reasoningDecisions: number;
  readonly llmCalls: 0;
  readonly recordings: readonly unknown[];
  readonly proofTrees: readonly ContrastiveProofTree[];
  readonly dataReturned: readonly JsonValue[];
  readonly offline: {
    readonly status: string;
    readonly checkedRecordings?: number;
    readonly summary?: string;
    readonly reason?: string;
    readonly failedStepIndex?: number;
  };
  readonly reason?: string;
  readonly gap?: KnowledgeGap;
  readonly finalView?: EnvironmentView;
}

export interface CoreConnectionsRuntime {
  readonly verifyKnowledgeBase: (
    packs: readonly KnowledgePack[],
    environment?: Environment,
    options?: { readonly rejectShadowedRules?: boolean }
  ) => CoreVerificationResult;
  readonly compileKnowledgeBase: (
    packs: readonly KnowledgePack[],
    environment?: Environment
  ) => CoreCompiledKnowledgeBase;
  readonly runSymbolicFluxNode: (input: {
    readonly environment: Environment;
    readonly kb: CoreCompiledKnowledgeBase;
    readonly goal: GoalSpec;
    readonly options?: { readonly reasoner?: "symbolic"; readonly offlineEngine?: boolean; readonly recordings?: boolean };
    readonly getView: () => Promise<EnvironmentView> | EnvironmentView;
    readonly dispatch: (request: {
      readonly action: string;
      readonly params: JsonObject;
      readonly targetNodeId?: string;
      readonly targetRef?: string;
      readonly safety: string;
    }) => Promise<{ readonly ok: boolean; readonly view?: EnvironmentView; readonly data?: JsonValue; readonly error?: string }>;
    readonly savedReplay?: {
      readonly replay: () => Promise<{ readonly ok: boolean; readonly needsRepair?: boolean; readonly dataReturned?: readonly JsonValue[]; readonly finalView?: EnvironmentView; readonly reason?: string }>;
    };
    readonly onLastingPermission?: (request: {
      readonly environmentId: string;
      readonly action: string;
      readonly lastingClass: string;
      readonly targetIdentity: string;
      readonly safety: string;
    }) => Promise<{ readonly allowed: boolean; readonly waitForPerson?: boolean; readonly reason?: string }>;
    readonly verifyOffline?: (recordings: readonly unknown[]) => Promise<{ readonly ok: boolean; readonly checkedSteps?: number; readonly summary?: string; readonly reason?: string }>;
  }) => Promise<CoreSymbolicRunOutcome>;
  readonly FLUXIQ_GLOBAL_MODEL_V1: KnowledgePack;
  readonly FLUXIQ_GLOBAL_MODEL_V0: KnowledgePack;
}

export interface CoreModelDbMeta {
  readonly filePath: string;
  readonly packId: string;
  readonly layer: string;
  readonly digest: string;
  readonly factCount: number;
  readonly lexiconCount: number;
  readonly ruleCount: number;
  readonly symbolCount: number;
  readonly fileSizeBytes: number;
}

export interface CoreModelDbModule {
  readonly writeKnowledgePackToModelDb: (input: {
    readonly filePath: string;
    readonly pack: KnowledgePack;
    readonly withTrigram?: boolean;
    readonly withProvenance?: boolean;
  }) => Promise<CoreModelDbMeta>;
  readonly openLayeredModelDatabase: (input: {
    readonly globalPath: string;
    readonly envPaths?: readonly string[];
  }) => Promise<{
    readonly getStats: () => Promise<Record<string, unknown>>;
    readonly lookupFactsByPredicateAndArg0: (predicate: string, arg0: string) => Promise<unknown[]>;
    readonly lookupLexiconByTokens: (tokens: readonly string[]) => Promise<unknown[]>;
    readonly lookupRulesByTriggers: (query: Record<string, readonly string[]>) => Promise<unknown[]>;
    readonly getAllRules: () => Promise<unknown[]>;
    readonly close: () => Promise<void>;
  }>;
  readonly hasFxkmKbProvider: boolean;
  readonly createFxkmKbQueryProvider?: (store: unknown) => unknown;
}

/** Resolves the experimental Core checkout root (`FLUXIQ_CORE_ROOT` or sibling `../FluxIQ_Connections_Experimental`). */
export function resolveCoreRoot(explicit?: string): string {
  const envRoot = process.env.FLUXIQ_CORE_ROOT?.trim();
  return path.resolve(explicit ?? (envRoot && envRoot.length > 0 ? envRoot : DEFAULT_CORE_ROOT));
}

/**
 * Dynamically loads Core's compiled Connections runtime from the sibling experimental checkout
 * without adding direct `fluxiq/dist/*` static imports inside `domain/src`.
 */
export async function loadCoreConnectionsRuntime(coreRoot?: string): Promise<CoreConnectionsRuntime> {
  const root = resolveCoreRoot(coreRoot);
  const entry = path.join(root, "packages", "fluxiq", "dist", "runtime", "connections", "index.js");
  const mod = (await import(pathToFileURL(entry).href)) as Record<string, unknown>;
  return mod as unknown as CoreConnectionsRuntime;
}

/** Dynamically loads Core's compiled `.fxkm` Model DB writer/reader (and optional live `KBQueryProvider`). */
export async function loadCoreModelDbModule(coreRoot?: string): Promise<CoreModelDbModule> {
  const root = resolveCoreRoot(coreRoot);
  const modelDbDir = path.join(root, "packages", "fluxiq", "dist", "framework", "persistence", "automation", "connections", "model-db");
  const mod = (await import(pathToFileURL(path.join(modelDbDir, "index.js")).href)) as Record<string, unknown>;
  let createFxkmKbQueryProvider: ((store: unknown) => unknown) | undefined;
  if (typeof mod.createFxkmKbQueryProvider === "function") {
    createFxkmKbQueryProvider = mod.createFxkmKbQueryProvider as (store: unknown) => unknown;
  } else {
    try {
      const providerMod = (await import(pathToFileURL(path.join(modelDbDir, "fxkm-kb-provider.js")).href)) as Record<string, unknown>;
      if (typeof providerMod.createFxkmKbQueryProvider === "function") {
        createFxkmKbQueryProvider = providerMod.createFxkmKbQueryProvider as (store: unknown) => unknown;
      }
    } catch {
      createFxkmKbQueryProvider = undefined;
    }
  }
  return {
    writeKnowledgePackToModelDb: mod.writeKnowledgePackToModelDb as CoreModelDbModule["writeKnowledgePackToModelDb"],
    openLayeredModelDatabase: mod.openLayeredModelDatabase as CoreModelDbModule["openLayeredModelDatabase"],
    hasFxkmKbProvider: createFxkmKbQueryProvider !== undefined,
    ...(createFxkmKbQueryProvider !== undefined ? { createFxkmKbQueryProvider } : {})
  };
}
