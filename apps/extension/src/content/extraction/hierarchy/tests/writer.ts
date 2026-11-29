import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import type { AutomationStudioDatasetCaptureChunk, AutomationStudioDatasetCaptureFinish, AutomationStudioDatasetCaptureReceipt, AutomationStudioDatasetCaptureWriter } from "fluxiq/automation";
import type { WebAutomationHierarchyRecord } from "@fluxiq-web-extension/domain/client";

/** An acknowledged, framed store fixture. Production persistence is independently tested against SQLite. */
export class CaptureWriter implements AutomationStudioDatasetCaptureWriter {
  readonly chunks: AutomationStudioDatasetCaptureChunk[] = [];
  readonly failures: string[] = [];
  begins = 0;
  finishes = 0;
  duplicates = false;
  onAppend: ((chunk: AutomationStudioDatasetCaptureChunk) => void | Promise<void>) | undefined;
  private records = 0;
  private part = 0;
  async begin() { this.begins += 1;
    return { version: 1 as const, captureId: "capture.fixture", datasetId: "dataset.fixture" }; }
  async append(chunk: AutomationStudioDatasetCaptureChunk): Promise<{ nextSequence: number }> {
    const accept = () => {
      if (chunk.sequence < this.chunks.length) { assert.deepEqual(chunk, this.chunks[chunk.sequence]);
        return; }
      assert.equal(chunk.sequence, this.chunks.length);
      assert.equal(chunk.recordIndex, this.records);
      assert.equal(chunk.partIndex, this.part);
      assert.equal(createHash("sha256").update(Buffer.from(chunk.bytesBase64, "base64")).digest("hex"), chunk.digest);
      this.chunks.push({ ...chunk });
      this.part += 1;
      if (chunk.finalPart) { this.records += 1;
        this.part = 0; }
    };
    accept();
    if (this.duplicates) accept();
    await this.onAppend?.(chunk);
    return { nextSequence: this.chunks.length };
  }
  async finish(input: AutomationStudioDatasetCaptureFinish): Promise<AutomationStudioDatasetCaptureReceipt> {
    this.finishes += 1;
    const bytes = this.bytes();
    assert.equal(input.chunkCount, this.chunks.length);
    assert.equal(input.recordCount, this.records);
    assert.equal(this.part, 0);
    assert.equal(input.byteCount, bytes.byteLength);
    assert.equal(input.digest, createHash("sha256").update(bytes).digest("hex"));
    return { version: 1, datasetId: "dataset.fixture", ...input };
  }
  async fail(input: { captureId: string; issue: string }): Promise<AutomationStudioDatasetCaptureReceipt> {
    this.failures.push(input.issue);
    return { version: 1, captureId: input.captureId, datasetId: "dataset.fixture", state: "failed", recordCount: this.records, byteCount: this.bytes().byteLength, chunkCount: this.chunks.length, exclusions: { count: 0, reasons: [] }, issues: [input.issue] };
  }
  bytes(): Buffer { return Buffer.concat(this.chunks.map((chunk) => Buffer.from(chunk.bytesBase64, "base64"))); }
  recordsValue(): WebAutomationHierarchyRecord[] {
    const records: WebAutomationHierarchyRecord[] = [];
    let parts: Buffer[] = [];
    for (const chunk of this.chunks) { parts.push(Buffer.from(chunk.bytesBase64, "base64"));
      if (chunk.finalPart) { records.push(JSON.parse(Buffer.concat(parts).toString("utf8")) as WebAutomationHierarchyRecord);
      parts = []; } }
    return records;
  }
}
