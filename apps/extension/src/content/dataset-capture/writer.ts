import type { ClientGatewayDatasetCaptureAck, ClientGatewayDatasetCaptureGrant, ClientGatewayDatasetCaptureRequest } from "@fluxiq/contracts/client-gateway";
import type { AutomationStudioDatasetCaptureWriter } from "@fluxiq/contracts/records";

/** Each write waits for its exact server acknowledgement; no whole-source buffering or offline queue. */
export function createContentDatasetCaptureWriter(input: { commandId: string; grant: ClientGatewayDatasetCaptureGrant; send(request: ClientGatewayDatasetCaptureRequest): Promise<unknown>; requestId?: () => string }): AutomationStudioDatasetCaptureWriter {
  let turn: Promise<unknown> = Promise.resolve();
  const send = (operation: ClientGatewayDatasetCaptureRequest["operation"], value: ClientGatewayDatasetCaptureRequest["input"]): Promise<ClientGatewayDatasetCaptureAck> => {
    const requestId = input.requestId?.() ?? crypto.randomUUID();
    const request = { requestId, commandId: input.commandId, operation, input: value } as ClientGatewayDatasetCaptureRequest;
    const pending = turn.then(async () => {
      const response = await input.send(request);
      if (typeof response !== "object" || response === null) throw new Error("capture.invalid_acknowledgement");
      const ack = response as ClientGatewayDatasetCaptureAck;
      if (ack.requestId !== requestId || ack.commandId !== input.commandId || ack.operation !== operation || typeof ack.ok !== "boolean") throw new Error("capture.invalid_acknowledgement");
      if (!ack.ok) throw new Error(refusal(ack.code));
      if (typeof ack.result !== "object" || ack.result === null || Array.isArray(ack.result)) throw new Error("capture.invalid_acknowledgement");
      return ack;
    });
    // Only the queue tail settles; callers still receive the original rejected write.
    turn = pending.then(() => undefined, () => undefined);
    return pending;
  };
  return {
    begin: async (value) => {
      if (value.datasetId !== input.grant.datasetId || value.sourceKey !== input.grant.sourceKey) throw new Error("capture.not_authorized");
      const ack = await send("begin", value);
      if (!ack.ok || ack.operation !== "begin" || ack.result.version !== 1 || ack.result.datasetId !== input.grant.datasetId || typeof ack.result.captureId !== "string") throw new Error("capture.invalid_acknowledgement");
      return ack.result;
    },
    append: async (value) => {
      if (value.bytesBase64.length > Math.ceil(input.grant.chunkBytes / 3) * 4) throw new Error("capture.invalid_chunk");
      const ack = await send("append", value);
      if (!ack.ok || ack.operation !== "append" || !Number.isSafeInteger(ack.result.nextSequence) || ack.result.nextSequence <= value.sequence) throw new Error("capture.invalid_acknowledgement");
      return ack.result;
    },
    finish: async (value) => {
      const ack = await send("finish", value);
      if (!ack.ok || ack.operation !== "finish" || ack.result.version !== 1 || ack.result.captureId !== value.captureId || ack.result.datasetId !== input.grant.datasetId || (ack.result.state !== "complete" && ack.result.state !== "incomplete")) throw new Error("capture.invalid_acknowledgement");
      return ack.result;
    },
    fail: async (value) => {
      const ack = await send("fail", value);
      if (!ack.ok || ack.operation !== "fail" || ack.result.version !== 1 || ack.result.captureId !== value.captureId || ack.result.datasetId !== input.grant.datasetId || ack.result.state !== "failed") throw new Error("capture.invalid_acknowledgement");
      return ack.result;
    }
  };
}

function refusal(code: string): string {
  return ["capture.unsupported", "capture.not_authorized", "capture.invalid_request", "capture.invalid_chunk", "capture.storage_failed", "capture.interrupted", "capture.command_closed", "capture.conflict"].includes(code) ? code : "capture.invalid_acknowledgement";
}
