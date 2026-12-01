import { createHash } from "node:crypto";
import type { AutomationStudioDatasetCaptureChunk, AutomationStudioDatasetCaptureReceipt, AutomationStudioDatasetCaptureRef, AutomationStudioDatasetCaptureReader } from "fluxiq/automation";
import type { JsonObject } from "fluxiq/core";
import { readAutomationStudioDatasetCaptureRecords } from "fluxiq/automation";
import { createWebAutomationLlmEvidenceRuntime, type WebLlmEvidenceGateway } from "../..";

/** Real JSON framing/digests for an authorized synthetic reader capability. */
export function captureFixture(records: JsonObject[], captureId = "capture.synthetic") {
  const ref: AutomationStudioDatasetCaptureRef = { version: 1, captureId, datasetId: "dataset.synthetic" };
  const chunks: AutomationStudioDatasetCaptureChunk[] = [], all = createHash("sha256");
  let byteCount = 0;
  for (const [recordIndex, record] of records.entries()) {
    const bytes = Buffer.from(JSON.stringify(record));
    all.update(bytes);
    byteCount += bytes.length;
    let partIndex = 0;
    for (let offset = 0; offset < bytes.length; offset += 4_096) {
      const part = bytes.subarray(offset, Math.min(bytes.length, offset + 4_096));
      chunks.push({ captureId: ref.captureId, sequence: chunks.length, recordIndex, partIndex: partIndex++, finalPart: offset + part.length === bytes.length, bytesBase64: part.toString("base64"), digest: createHash("sha256").update(part).digest("hex") });
    }
  }
  const receipt: AutomationStudioDatasetCaptureReceipt = { ...ref, state: "complete", recordCount: records.length, byteCount, chunkCount: chunks.length, digest: all.digest("hex"), exclusions: { count: 0, reasons: [] }, issues: [] };
  const reader: AutomationStudioDatasetCaptureReader = { getReceipt: async (captureId) => {
    if (captureId !== ref.captureId) throw new Error("capture.not_authorized");
    return receipt;
  }, chunks: async function* (input) {
    if (input.captureId !== ref.captureId) throw new Error("capture.not_authorized");
    for (const chunk of chunks) if (chunk.sequence > (input.afterSequence ?? -1)) yield chunk;
  } };
  return { ref, receipt, reader, payload: { recordsCapture: ref, datasetCaptures: [receipt], readPreview: { kind: "read_sample", countKind: "logical_rows", totalCount: records.length, sampledCount: 0, omittedCount: records.length, values: [] } } as unknown as JsonObject };
}

type DependencyArgs = Parameters<typeof createWebAutomationLlmEvidenceRuntime> extends [unknown, ...infer Rest] ? Rest : never;

/** Migrate historical successful read stubs through real framing and a command-local authorized reader. */
export function createCapturedRuntimeFixture(gateway: WebLlmEvidenceGateway, ...rest: DependencyArgs) {
  return createWebAutomationLlmEvidenceRuntime(capturedGateway(gateway), ...rest);
}

/** `gateway` with every successful read it answers framed as a complete capture, and the reader that opens it. */
export function capturedGateway(gateway: WebLlmEvidenceGateway): WebLlmEvidenceGateway {
  const captures = new Map<string, ReturnType<typeof captureFixture>>();
  return {
    ...gateway,
    executeAction: async (...args) => {
      const result = await gateway.executeAction(...args);
      const actionType = args[1].actionType;
      if (result.status !== "succeeded" || actionType !== "web.dom.extract" && actionType !== "web.dom.extract_list") return result;
      const payload = result.payload ?? {};
      const value = payload.extracted;
      const rows = actionType === "web.dom.extract" ? value === undefined ? [] : [{ value }] : Array.isArray(value) ? value.filter((row): row is JsonObject => row !== null && typeof row === "object" && !Array.isArray(row)) : [];
      const fixture = captureFixture(rows, `capture.fixture.${captures.size}`);
      if (actionType === "web.dom.extract") fixture.payload.readPreview = { kind: "read_sample", countKind: "scalar_values", totalCount: rows.length, sampledCount: 0, omittedCount: rows.length, values: [] };
      captures.set(fixture.ref.captureId, fixture);
      const descriptors = Object.getOwnPropertyDescriptors(payload);
      Object.assign(descriptors, Object.getOwnPropertyDescriptors(fixture.payload));
      return { ...result, payload: Object.defineProperties({}, descriptors) as JsonObject };
    },
    readDatasetCaptureRecords: async (input) => {
      const fixture = captures.get(input.recordsCapture.captureId);
      if (fixture === undefined) throw new Error("capture.not_authorized");
      return await readAutomationStudioDatasetCaptureRecords({ reader: fixture.reader, recordsCapture: input.recordsCapture, datasetCaptures: input.datasetCaptures, signal: input.signal });
    }
  };
}
