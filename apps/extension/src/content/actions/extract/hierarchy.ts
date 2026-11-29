import type { BrowserActionCommand, BrowserActionResult } from "../../types";
import type { ContentActionDependencies } from "../types";

/** Read the resolved published container; no CSS or field construction is requested from the model. */
export async function extractHierarchyAction(action: BrowserActionCommand, deps: ContentActionDependencies, startedAt: number): Promise<BrowserActionResult> {
  if (!deps.readCapture) throw new Error("source.capture_required");
  const { element, resolution } = deps.resolveTarget(action);
  const receipt = await deps.readCapture.hierarchy([element]);
  return deps.success(action, startedAt, receipt.state === "complete" ? "Loaded element hierarchy captured." : "Loaded element hierarchy capture is incomplete.", receipt.state === "complete"
    ? { status: "none", reason: "evidence-only" }
    : { status: "failed", expected: "complete durable loaded-root capture", actual: receipt.state }, {
      datasetCaptures: [receipt], recordsCapture: { version: 1, captureId: receipt.captureId, datasetId: receipt.datasetId }, resolution,
      readPreview: { kind: "read_sample", countKind: "root_occurrences", totalCount: receipt.recordCount, sampledCount: 0, omittedCount: receipt.recordCount, values: [] }
    });
}
