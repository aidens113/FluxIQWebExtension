// The saved Flow's own graph, read once the first FluxNode run saved it: its shape, what each action node was told to
// do (screened), its control nodes and edges, whether it can reach its own page, and the secret values its nodes ask
// a run for. An answer-first Flow may keep its steps in the task's memory rather than as graph nodes; such a Flow is
// read as `no_action_nodes`, said so in the snapshot, and its own-page check is not judged, since nothing in the graph
// could say whether its steps navigate.

import type { ResolvedScenarioWorkflow } from "@fluxiq-web-extension/test-contracts";
import type { FluxIQHttpOptions } from "../../../http-control/index.js";
import type { DeclaredSecret } from "../../declared-secrets.js";
import type { FlowNodeRecord } from "../../flow-action-types.js";
import { createdFlowAuthoredGraph } from "../authored-graph.js";
import { createdFlowAuthoredNodes } from "../authored-nodes.js";
import { createdFlowActionTypes, createdFlowShape } from "../flow-shape.js";
import { readCreatedFlowGraph } from "../graph-read.js";
import type { LiveInstructionTask } from "../instruction-task.js";
import { createdFlowOwnPage } from "../own-page.js";
import { createdFlowSecretInputs } from "../secrets.js";
import type { CreatedFlowGraphRead, CreatedFlowLaneControl } from "./types.js";

/** The graph as the snapshot keeps it, and what a later run needs of it: the action map and the nodes' secret requests. */
export type SavedFlowGraph = CreatedFlowGraphRead & Readonly<{
  actionTypes: ReadonlyMap<string, string>;
  /** Each declared secret value under the path a node reads it from; `{}` when no node asks for one. */
  secretInputs(input: { scenarioId: string; secrets: readonly DeclaredSecret[]; workflow: Pick<ResolvedScenarioWorkflow, "recordingScript"> }): Record<string, string>;
}>;

/** Whether any node names the output it dispatches, which is what makes it an action node. */
function hasActionNode(nodes: readonly FlowNodeRecord[]): boolean {
  return nodes.some((node) => (typeof node.parameterValues?.outputId === "string" && node.parameterValues.outputId !== "") || Boolean(node.outputActionId));
}

export async function readSavedFlowGraph(control: CreatedFlowLaneControl, scope: Readonly<{ projectId: string; flowId: string; task: LiveInstructionTask }>, bounds: FluxIQHttpOptions = {}): Promise<SavedFlowGraph> {
  const { nodes, edges } = await readCreatedFlowGraph(control, { projectId: scope.projectId, flowId: scope.flowId }, bounds);
  const read = hasActionNode(nodes) ? "action_nodes" as const : "no_action_nodes" as const;
  const actionTypes = read === "action_nodes" ? createdFlowActionTypes(nodes, scope.flowId) : new Map<string, string>();
  const shape = createdFlowShape(nodes, actionTypes);
  return Object.freeze({
    read,
    shape,
    authoredNodes: createdFlowAuthoredNodes(nodes, actionTypes),
    authoredGraph: createdFlowAuthoredGraph(nodes, actionTypes, edges),
    ownPage: read === "action_nodes" ? createdFlowOwnPage(scope.task, shape) : null,
    actionTypes,
    secretInputs: (input: Parameters<SavedFlowGraph["secretInputs"]>[0]) => createdFlowSecretInputs({ ...input, nodes }),
  });
}

/** The graph as the snapshot keeps it: data only, without the action map or the secret reader. */
export function savedFlowGraphRecord(graph: SavedFlowGraph): CreatedFlowGraphRead {
  return Object.freeze({ read: graph.read, shape: graph.shape, authoredNodes: graph.authoredNodes, authoredGraph: graph.authoredGraph, ownPage: graph.ownPage });
}
