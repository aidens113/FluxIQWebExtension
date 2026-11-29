import type { AutomationStudioDatasetCaptureWriter } from "@fluxiq/contracts/records";
import { CONTENT_DATASET_CAPTURE, type ContentDatasetCaptureContext } from "../../shared/dataset-capture";
import { createContentDatasetCaptureWriter } from "./writer";

type Access = { writer: AutomationStudioDatasetCaptureWriter; begin: { datasetId: string; sourceKey: string; mediaType: "application/json" }; provenance: { readId: string; sourceId: string; capturedAt: number }; chunkBytes: number };
const commands = new Map<string, Access>();

/** The caller receives server-issued names and an acknowledged writer, never storage ownership. */
export function contentDatasetCapture(commandId: string): Access | undefined { return commands.get(commandId); }

/** Context exists only during the addressed command; unrelated messages cannot install a writer. */
export async function withContentDatasetCapture<T>(commandId: string, context: ContentDatasetCaptureContext | undefined, operation: () => Promise<T>): Promise<T> {
  if (context === undefined) {
    if (commands.has(commandId)) throw new Error("capture.context_busy");
    return operation();
  }
  if (!context || context.grant?.version !== 1 || typeof context.token !== "string" || !context.token || !Number.isSafeInteger(context.grant.chunkBytes) || context.grant.chunkBytes < 1 || commands.has(commandId)) throw new Error("capture.invalid_context");
  const writer = createContentDatasetCaptureWriter({ commandId, grant: context.grant, send: (request) => chrome.runtime.sendMessage({ type: CONTENT_DATASET_CAPTURE, token: context.token, request }) });
  commands.set(commandId, { writer, begin: { datasetId: context.grant.datasetId, sourceKey: context.grant.sourceKey, mediaType: "application/json" }, provenance: { readId: commandId, sourceId: context.grant.sourceKey, capturedAt: Date.now() }, chunkBytes: context.grant.chunkBytes });
  try { return await operation(); } finally { commands.delete(commandId); }
}
