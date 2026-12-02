// The fixture's Flow on the job-board scenario: press "Search jobs", then save the first job listed. The second
// press is a lasting act (it creates a saved job), granted by the FluxNode's `change` scope, so a replay holds a
// result with no read and no answer, and checking is off: the run's own acts are its result.
//
// The steps are drafted by the web evidence runtime exactly as a model's core.run_node calls draft them (target by
// the shown handle, the runtime saving the element it resolved), then the page is put back to a fresh search.

import type { AutomationStudioFlowDraftStep } from "fluxiq/automation";
import type { JsonObject } from "fluxiq/core";
import { webFluxNodeFlowExport, type WebFluxNodeFlowExportDocument, type WebFluxNodeSpec } from "./flow-export";
import { JOB_BOARD_SITE, JOB_BOARD_START } from "./job-board-page";
import { WEB_FLUXNODE_RUNTIME, type WebFluxNodeLane } from "./lane";

export const SAVE_JOB_GOAL = "Search the job listings and save the first job listed.";

/**
 * The FluxNode. No judge is asked. With `checked`, the developer's own check confirms the result (the lane passes it),
 * so the run's recording is one whose result had a live yes; without, the result is taken unchecked.
 */
export function jobBoardSaveJobSpec(name: string, checked = false): WebFluxNodeSpec {
  return { name, runtime: WEB_FLUXNODE_RUNTIME, goal: SAVE_JOB_GOAL, start: JOB_BOARD_START, scope: { sites: [JOB_BOARD_SITE], acts: ["change"] }, hasCheck: checked, options: { judge: "off" } } as WebFluxNodeSpec;
}

/** The two decisions a model makes to do the task by hand: the handles the page view shows for the two controls. */
export const SAVE_JOB_CALLS: readonly JsonObject[] = Object.freeze([
  { node: "web.output.dom-click", parameters: { target: { handle: "t1" } }, consequences: [] },
  { node: "web.output.dom-click", parameters: { target: { handle: "t2" } }, consequences: ["create_new"] }
]);

/**
 * The decisions a model makes to do the task by hand in an exploring run: declare the task action-only (no data to
 * process), press the two controls, then complete. A FluxNode run has no chat to read the declaration from, so the
 * model makes it through Core's tool, as any FluxNode run of an action-only task does.
 */
export function saveJobExplorationScript(summary = "Searched the listings and saved the first job listed."): JsonObject[] {
  return [
    { kind: "tool_call", callId: "declare.result-processing", toolId: "core.set_result_processing", input: { process: null, why: "The task saves a job; it asks for no data." } },
    ...SAVE_JOB_CALLS.map((input, index): JsonObject => ({ kind: "tool_call", callId: `explore.${index + 1}`, toolId: "core.run_node", input: structuredClone(input) })),
    { kind: "complete", result: { summary } }
  ];
}

/** Drafts the two steps through `lane`'s evidence runtime and returns the export a FluxNode named `name` imports. */
export async function jobBoardSaveJobExport(lane: WebFluxNodeLane, name: string, checked = false): Promise<{ spec: WebFluxNodeSpec; steps: AutomationStudioFlowDraftStep[]; flow: WebFluxNodeFlowExportDocument }> {
  const steps: AutomationStudioFlowDraftStep[] = [];
  for (const [index, call] of SAVE_JOB_CALLS.entries()) steps.push(lane.savedStep(index + 1, await lane.runNode(structuredClone(call))));
  lane.page.reset();
  lane.commands.length = 0;
  const spec = jobBoardSaveJobSpec(name, checked);
  return { spec, steps, flow: webFluxNodeFlowExport(spec, steps) };
}
