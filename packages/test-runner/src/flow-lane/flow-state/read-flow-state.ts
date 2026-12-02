import { createHash } from "node:crypto";
import { RunnerFailure } from "../../failure.js";
import type { FluxIQHttpOptions } from "../../http-control/index.js";

/**
 * The saved Flow at one moment, as sha256 hashes of Core's own documents: the parent Flow and every Subflow graph it
 * owns, because Core writes a node patch onto the Subflow's graph Flow rather than the parent.
 *
 * - `contentHash`: every graph document whole; Core's apply stamp and timestamp move it on their own.
 * - `stepsHash`: each graph's nodes and edges only, what runs; a stamp or a timestamp does not move it, a change does.
 * - `graphs`: the parent first, then each Subflow graph by id, with its own hash and the `updatedAt` its document states.
 */
export type FlowState = Readonly<{
  contentHash: string;
  stepsHash: string;
  graphs: readonly Readonly<{ flowId: string; contentHash: string; updatedAt: number | null }>[];
}>;

/** The Flow reads the state comes from; `ExistingFluxIQControlClient` satisfies it. */
export type FlowStateControl = { automationStudioCall(endpoint: string, payload: Record<string, unknown>, bounds?: FluxIQHttpOptions, domainId?: string): Promise<unknown> };

/**
 * The saved Flow now: the parent and every Subflow graph it lists, read the way `readFlowNodes` reads them (`get-flow`,
 * `list-flow-subflows`; reads only). A payload with no Flow throws: a missing document is never hashed as an empty one.
 */
export async function readFlowState(control: FlowStateControl, scope: { projectId: string; flowId: string }, bounds: FluxIQHttpOptions): Promise<FlowState> {
  const listed = asRecord(await control.automationStudioCall("list-flow-subflows", { projectId: scope.projectId, flowId: scope.flowId, limit: 100, offset: 0 }, bounds));
  const paged = asRecord(listed?.page)?.subflows;
  const subflows: unknown[] = Array.isArray(listed?.subflows) ? listed.subflows : Array.isArray(paged) ? paged : [];
  const graphIds = [...new Set(subflows.map((value) => asRecord(value)?.graphFlowId).filter((id): id is string => typeof id === "string" && id.length > 0 && id !== scope.flowId))].sort();
  const documents: Array<{ flowId: string; document: Record<string, unknown> }> = [];
  for (const flowId of [scope.flowId, ...graphIds]) {
    const document = asRecord(asRecord(await control.automationStudioCall("get-flow", { projectId: scope.projectId, flowId }, bounds))?.flow);
    if (!document) throw new RunnerFailure("runtime.behavior", "Core's get-flow payload carried no Flow, so the saved Flow cannot be measured", { details: { reasonCode: "flow_state.flow_unreadable" } });
    documents.push({ flowId, document });
  }
  return {
    contentHash: hashJson(documents.map(({ document }) => document)),
    stepsHash: hashJson(documents.map(({ flowId, document }) => ({ flowId, nodes: document.nodes ?? [], edges: document.edges ?? [] }))),
    graphs: documents.map(({ flowId, document }) => ({ flowId, contentHash: hashJson(document), updatedAt: typeof document.updatedAt === "number" && Number.isFinite(document.updatedAt) ? document.updatedAt : null })),
  };
}

/** sha256 of key-sorted JSON: the hash `ExistingFluxIQControlClient.getExactFlow` gives a Flow document. */
function hashJson(value: unknown): string {
  return createHash("sha256").update(stableJson(value)).digest("hex");
}

function stableJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableJson).join(",")}]`;
  if (value && typeof value === "object") return `{${Object.entries(value as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b)).map(([key, item]) => `${JSON.stringify(key)}:${stableJson(item)}`).join(",")}}`;
  return JSON.stringify(value);
}

function asRecord(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : undefined;
}
