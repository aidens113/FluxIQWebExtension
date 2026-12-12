import type { AutomationStudioDatasetCaptureReceipt } from "fluxiq/automation";
import { CaptureStream, captureJsonTokens } from "../capture-stream";
import type { WebRecordsCaptureOptions } from "./options";

/** One framed JSON object per complete logical row; work units never cap rows or values. */
export async function captureWebRecords(options: WebRecordsCaptureOptions): Promise<AutomationStudioDatasetCaptureReceipt> {
  if (!Number.isSafeInteger(options.chunkBytes) || options.chunkBytes < 1) throw new Error("source.invalid_chunk_size");
  let captureId: string | undefined;
  let stream: CaptureStream | undefined;
  let finished = false;
  try {
    options.check("write");
    const ref = await options.writer.begin({ ...options.begin });
    captureId = ref.captureId;
    if (ref.version !== 1 || !captureId || ref.datasetId !== options.begin.datasetId) throw new Error("source.invalid_acknowledgement");
    options.check("write");
    stream = new CaptureStream(options.writer, captureId, options.chunkBytes, options.check);
    for (const row of options.records) {
      options.check();
      if (!row || typeof row !== "object" || Array.isArray(row)) throw new Error("source.invalid_record");
      await stream.record(captureJsonTokens(row), false);
      options.check("write");
    }
    await stream.flush();
    options.check("phase");
    const issues = [...new Set(options.issues ?? [])].sort();
    const receipt = await options.writer.finish({ captureId, ...stream.totals(), state: issues.length ? "incomplete" : "complete", exclusions: { count: 0, reasons: [] }, issues });
    finished = true;
    options.check("phase");
    return receipt;
  } catch (error) {
    if (stream !== undefined) await stream.settleInFlight();
    const issue = error instanceof Error && /^source\.[a-z_]+$/u.test(error.message) ? error.message : "source.capture_failed";
    if (captureId === undefined || finished) throw new Error(issue, { cause: error });
    try { return await options.writer.fail({ captureId, issue }); }
    catch { throw new Error("source.storage_failed"); }
  }
}
