import type { AutomationStudioDatasetCaptureBegin, AutomationStudioDatasetCaptureChunk, AutomationStudioDatasetCaptureFinish, AutomationStudioDatasetCaptureReceipt, AutomationStudioDatasetCaptureWriter } from "fluxiq/automation";
import { CaptureWriter } from "../../hierarchy/tests/writer";

/** Independent framed stores for every capture sharing one trusted command. */
export class ReadCaptureWriter implements AutomationStudioDatasetCaptureWriter {
  readonly captures = new Map<string, { begin: AutomationStudioDatasetCaptureBegin; writer: CaptureWriter; receipt?: AutomationStudioDatasetCaptureReceipt }>();
  onBegin: ((input: AutomationStudioDatasetCaptureBegin) => void) | undefined;
  async begin(input: AutomationStudioDatasetCaptureBegin) {
    const captureId = `capture.${this.captures.size}`;
    const writer = new CaptureWriter();
    await writer.begin();
    this.captures.set(captureId, { begin: { ...input }, writer });
    this.onBegin?.(input);
    return { version: 1 as const, captureId, datasetId: "dataset.fixture" };
  }
  append(input: AutomationStudioDatasetCaptureChunk) { return this.captures.get(input.captureId)!.writer.append(input); }
  async finish(input: AutomationStudioDatasetCaptureFinish) { 
    const capture = this.captures.get(input.captureId)!; 
    const receipt = await capture.writer.finish(input); 
    capture.receipt = receipt; 
    return receipt; 
  }
  async fail(input: { captureId: string; issue: string }) { 
    const capture = this.captures.get(input.captureId)!; 
    const receipt = await capture.writer.fail(input); 
    capture.receipt = receipt; 
    return receipt; 
  }
  records(captureId: string): unknown[] { return this.captures.get(captureId)!.writer.recordsValue(); }
}
