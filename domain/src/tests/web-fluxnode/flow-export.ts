// A web FluxNode's exported Flow, as `fluxNodes.exportFlow` writes one and `fluxNodes.importFlow` takes it
// (Core `framework/automation-service/service/fluxnode/flow-export.ts`, `flow-import/`). Core checks two digests
// on import, and Core's public package exports neither function, so they are taken here the way Core takes them;
// `webFluxNodeLane().importFlow` holds each to the digest Core's own import answers, so a drift fails loudly.
//
// - The spec hash: SHA-256 of the canonical JSON (keys sorted) of the spec's identity: runtime, goal with every run
//   of whitespace one space, start, scope (acts and sites sorted), and inputs and outputs where declared
//   (`@fluxiq/contracts` `fluxnode/spec/hash.ts`). This fixture declares no inputs or outputs.
// - The steps digest: SHA-256 of `JSON.stringify` of each proposed step's `[position, actionId, input]`, input keys
//   sorted (Core `answer-first/task-memory/steps-digest.ts`).

import { createHash } from "node:crypto";
import type { FluxIQ } from "fluxiq";
import { automationStudioFlowDraftStepIsProposed, type AutomationStudioFlowDraftStep } from "fluxiq/automation";
import type { JsonObject } from "fluxiq/core";

type FluxNodes = FluxIQ["programs"]["fluxNodes"];
export type WebFluxNodeImportRequest = Parameters<FluxNodes["importFlow"]>[1];
export type WebFluxNodeFlowExportDocument = WebFluxNodeImportRequest["flow"];
export type WebFluxNodeSpec = NonNullable<Parameters<FluxNodes["start"]>[1]["spec"]>;

const FORMAT = "fluxiq.fluxnode-flow";

function sorted(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sorted);
  if (typeof value === "object" && value !== null) {
    return Object.fromEntries(Object.entries(value as Record<string, unknown>).filter(([, each]) => each !== undefined).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([name, each]) => [name, sorted(each)]));
  }
  return value;
}

const sha256 = (text: string): string => createHash("sha256").update(text).digest("hex");

/** The spec hash Core files the FluxNode under (header). */
export function webFluxNodeSpecHash(spec: WebFluxNodeSpec): string {
  if (spec.inputs !== undefined || spec.outputs !== undefined) throw new Error("this fixture hashes specs without declared inputs or outputs");
  const scope: JsonObject = { acts: [...new Set(spec.scope.acts)].sort() };
  if (spec.scope.sites !== undefined) scope.sites = [...new Set(spec.scope.sites)].sort();
  if (spec.scope.apps !== undefined) scope.apps = [...new Set(spec.scope.apps)].sort();
  return sha256(JSON.stringify(sorted({ runtime: spec.runtime, goal: spec.goal.trim().replace(/\s+/gu, " "), start: spec.start, scope })));
}

/** The digest Core names a saved Flow's proposed steps by (header). */
export function webFluxNodeStepsDigest(steps: readonly Pick<AutomationStudioFlowDraftStep, "position" | "actionId" | "input">[]): string {
  return sha256(JSON.stringify(steps.map((step) => [step.position, step.actionId, sorted(step.input)])));
}

/** A web FluxNode export of `steps` for `spec`, at Flow version 1, unpinned. */
export function webFluxNodeFlowExport(spec: WebFluxNodeSpec, steps: readonly AutomationStudioFlowDraftStep[], flowPath = `nodes/${spec.name.replaceAll(".", "/")}`): WebFluxNodeFlowExportDocument {
  const stepsDigest = webFluxNodeStepsDigest(steps.filter(automationStudioFlowDraftStepIsProposed));
  return {
    format: FORMAT, formatVersion: 1, name: spec.name, specHash: webFluxNodeSpecHash(spec), flowId: `flow.${spec.name}`, flowPath,
    flowVersion: 1, pinned: false, exportedAt: 1, stepsDigest,
    flow: { artifact: { metadata: { fluxNode: { spec } } } as unknown as JsonObject, saved: { steps, stepsDigest } as unknown as JsonObject }
  } as WebFluxNodeFlowExportDocument;
}
