import { ACT_MARK_MESSAGE } from "../shared/act-mark-message";
import { ACTION_PROGRESS_MESSAGE } from "../shared/action-progress";
import { CONTENT_DATASET_CAPTURE } from "../shared/dataset-capture";
import { PAGE_MOVE_MARK_MESSAGE } from "../shared/extraction-continuation";
import { PAGE_LOAD_PACE_MESSAGE } from "../shared/protocol";

const DEDICATED_RUNTIME_MESSAGE_TYPES: ReadonlySet<string> = new Set([
  CONTENT_DATASET_CAPTURE,
  PAGE_LOAD_PACE_MESSAGE,
  ACTION_PROGRESS_MESSAGE,
  ACT_MARK_MESSAGE,
  PAGE_MOVE_MARK_MESSAGE
]);

/**
 * Whether a runtime message belongs to a dedicated per-command `chrome.runtime.onMessage`
 * listener rather than the general background router. Returning `false` from the general
 * listener stops it from answering with "Unknown FluxIQ extension message." ahead of
 * asynchronous dedicated listeners such as `DatasetCaptureCommands`.
 */
export function isDedicatedRuntimeMessage(message: unknown): boolean {
  if (typeof message !== "object" || message === null) return false;
  const type = (message as { type?: unknown }).type;
  return typeof type === "string" && DEDICATED_RUNTIME_MESSAGE_TYPES.has(type);
}
