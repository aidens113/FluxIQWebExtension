import { createAutomationStudioDatasetCaptureDigest } from "@fluxiq/contracts/dataset-capture-digest";
import type { AutomationStudioDatasetCaptureWriter } from "fluxiq/automation";
import { captureBytesBase64 } from "./base64";
import type { CaptureSourceCheck } from "./check";

const PIPELINE_CONCURRENCY = 8;

/** Pipelined acknowledged framed parts; concurrency constrains transient work, never the captured data. */
export class CaptureStream {
  private sequence = 0;
  private byteCount = 0;
  private recordCount = 0;
  private readonly digest = createAutomationStudioDatasetCaptureDigest();
  private readonly encoder = new TextEncoder();
  private readonly inFlight = new Set<Promise<void>>();
  private readonly concurrency: number;
  private failure: { sequence: number; error: unknown } | undefined;

  constructor(private readonly writer: AutomationStudioDatasetCaptureWriter, private readonly captureId: string, private readonly chunkBytes: number, private readonly check: CaptureSourceCheck, concurrency = PIPELINE_CONCURRENCY) {
    if (!Number.isSafeInteger(concurrency) || concurrency < 1) throw new Error("source.invalid_concurrency");
    this.concurrency = concurrency;
  }

  async record(tokens: Iterable<string>, flush = true): Promise<void> {
    const buffer = new Uint8Array(this.chunkBytes);
    let used = 0, partIndex = 0;
    const waitForSlot = async (): Promise<void> => {
      while (this.inFlight.size >= this.concurrency) {
        await Promise.race(this.inFlight);
        if (this.failure !== undefined) {
          await this.settleInFlight();
          throw this.failure.error;
        }
      }
    };
    const dispatchChunk = (finalPart: boolean): void => {
      if (this.failure !== undefined) throw this.failure.error;
      this.check("write");
      const bytes = buffer.subarray(0, used);
      const digest = createAutomationStudioDatasetCaptureDigest();
      digest.update(bytes);
      const sequence = this.sequence;
      const expectedNextSequence = sequence + 1;
      const chunk = { captureId: this.captureId, sequence, recordIndex: this.recordCount, partIndex, finalPart, bytesBase64: captureBytesBase64(bytes), digest: digest.digestHex() };
      this.digest.update(bytes);
      this.byteCount += used;
      this.sequence += 1;
      partIndex += 1;
      used = 0;
      let appendPromise: Promise<{ nextSequence: number }>;
      try {
        appendPromise = this.writer.append(chunk);
      } catch (error) {
        this.noteFailure(sequence, error);
        throw this.failure!.error;
      }
      const settled = appendPromise.then((acknowledgement) => {
        if (!Number.isSafeInteger(acknowledgement.nextSequence) || acknowledgement.nextSequence < expectedNextSequence || acknowledgement.nextSequence > this.sequence) throw new Error("source.invalid_acknowledgement");
        if (this.failure === undefined) this.check("write");
      }).catch((error: unknown) => {
        this.noteFailure(sequence, error);
      }).finally(() => {
        this.inFlight.delete(settled);
      });
      this.inFlight.add(settled);
    };
    try {
      for (const token of tokens) {
        if (this.failure !== undefined) break;
        const encoded = this.encoder.encode(token);
        for (let offset = 0; offset < encoded.length;) {
          if (used === buffer.length) {
            if (this.inFlight.size >= this.concurrency) await waitForSlot();
            dispatchChunk(false);
          }
          const take = Math.min(buffer.length - used, encoded.length - offset);
          buffer.set(encoded.subarray(offset, offset + take), used);
          used += take;
          offset += take;
        }
      }
      if (this.failure !== undefined) {
        await this.settleInFlight();
        throw this.failure.error;
      }
      if (used === 0) throw new Error("source.empty_record");
      if (this.inFlight.size >= this.concurrency) await waitForSlot();
      dispatchChunk(true);
      this.recordCount += 1;
      if (flush) await this.flush();
    } catch (error) {
      await this.settleInFlight();
      throw error;
    }
  }

  async flush(): Promise<void> {
    await this.settleInFlight();
    if (this.failure !== undefined) throw this.failure.error;
  }

  async settleInFlight(): Promise<void> {
    while (this.inFlight.size > 0) await Promise.all([...this.inFlight]);
  }

  totals(): { recordCount: number; byteCount: number; chunkCount: number; digest: string } { return { recordCount: this.recordCount, byteCount: this.byteCount, chunkCount: this.sequence, digest: this.digest.digestHex() }; }

  private noteFailure(sequence: number, error: unknown): void {
    if (this.failure === undefined || sequence < this.failure.sequence) this.failure = { sequence, error };
  }
}
