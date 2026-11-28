import type { JsonObject, JsonValue } from "fluxiq/core";
import { canonicalWebLlmTargetHandle } from "../../handle-spelling";
import { WEB_RECOVERY_ENTER_FIELD_OPTION_ID, WEB_RECOVERY_NAVIGATE_OPTION_ID, WEB_RECOVERY_PRESS_OPTION_ID, WEB_RECOVERY_WAIT_OPTION_ID } from "../../harness-options";
import { webRunnableNode } from "../../node-run";
import { WEB_LLM_RUN_NODE_TOOL_ID } from "../../vocabulary";

/** Read only registered target-bearing slots; typed text and other data are never handles. */
export function webLlmContinuationTargetHandles(call: { toolId: string; input: JsonObject }): string[] | undefined {
  if (call.toolId === WEB_RECOVERY_PRESS_OPTION_ID || call.toolId === WEB_RECOVERY_ENTER_FIELD_OPTION_ID) return call.input.target === undefined ? undefined : handles([call.input.target]);
  if (call.toolId === WEB_RECOVERY_NAVIGATE_OPTION_ID || call.toolId === WEB_RECOVERY_WAIT_OPTION_ID) return [];
  if (call.toolId !== WEB_LLM_RUN_NODE_TOOL_ID) return undefined;
  const node = webRunnableNode(call.input.node);
  const parameters = record(call.input.parameters);
  if (!node || !parameters) return undefined;
  const declared = new Set(node.definition.parameters?.map((parameter) => parameter.id));
  const slots = ["target", "selector", "element"].filter((slot) => declared.has(slot)).map((slot) => parameters[slot]);
  if (declared.has("nextPage")) slots.push(record(parameters.nextPage)?.control);
  const found = handles(slots);
  return found?.length === 0 && node.definition.metadata?.elementTarget === true ? undefined : found;
}

function handles(values: Array<JsonValue | undefined>): string[] | undefined {
  const found: string[] = [];
  for (const value of values) {
    if (value === undefined) continue;
    const handle = canonicalWebLlmTargetHandle(typeof value === "string" ? value : record(value)?.handle);
    if (handle === undefined) return undefined;
    found.push(handle);
  }
  return found;
}

function record(value: JsonValue | undefined): JsonObject | undefined {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? value : undefined;
}
