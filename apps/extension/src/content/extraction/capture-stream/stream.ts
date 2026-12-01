import { createAutomationStudioDatasetCaptureDigest } from "@fluxiq/contracts/dataset-capture-digest";
import type { AutomationStudioDatasetCaptureWriter } from "fluxiq/automation";
import { captureBytesBase64 } from "./base64";
import type { CaptureSourceCheck } from "./check";

/** Acknowledged framed parts; boundaries constrain transient work, never the captured data. */
export class CaptureStream {
  private sequence = 0;
  private byteCount = 0;
  private recordCount = 0;
  private readonly digest = createAutomationStudioDatasetCaptureDigest();
  private readonly encoder = new TextEncoder();

  constructor(private readonly writer: AutomationStudioDatasetCaptureWriter, private readonly captureId: string, private readonly chunkBytes: number, private readonly check: CaptureSourceCheck) {}

  async record(tokens: Iterable<string>): Promise<void> {
    const buffer = new Uint8Array(this.chunkBytes);
    let used = 0, partIndex = 0;
    const send = async (finalPart: boolean): Promise<void> => {
      this.check("write");
      const bytes = buffer.subarray(0, used);
      const digest = createAutomationStudioDatasetCaptureDigest();
      digest.update(bytes);
      const chunk = { captureId: this.captureId, sequence: this.sequence, recordIndex: this.recordCount, partIndex, finalPart, bytesBase64: captureBytesBase64(bytes), digest: digest.digestHex() };
      const acknowledgement = await this.writer.append(chunk);
      if (acknowledgement.nextSequence !== this.sequence + 1) throw new Error("source.invalid_acknowledgement");
      this.digest.update(bytes);
      this.byteCount += used;
      this.sequence += 1;
      partIndex += 1;
      used = 0;
      this.check("write");
    };
    for (const token of tokens) {
      const encoded = this.encoder.encode(token);
      for (let offset = 0; offset < encoded.length;) {
        if (used === buffer.length) await send(false);
        const take = Math.min(buffer.length - used, encoded.length - offset);
        buffer.set(encoded.subarray(offset, offset + take), used);
        used += take;
        offset += take;
      }
    }
    if (used === 0) throw new Error("source.empty_record");
    await send(true);
    this.recordCount += 1;
  }

  totals(): { recordCount: number; byteCount: number; chunkCount: number; digest: string } { return { recordCount: this.recordCount, byteCount: this.byteCount, chunkCount: this.sequence, digest: this.digest.digestHex() }; }
}
