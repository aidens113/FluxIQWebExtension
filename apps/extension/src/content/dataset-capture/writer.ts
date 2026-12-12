import type { ClientGatewayDatasetCaptureAck, ClientGatewayDatasetCaptureGrant, ClientGatewayDatasetCaptureRequest } from "@fluxiq/contracts/client-gateway";
import type { AutomationStudioDatasetCaptureWriter } from "@fluxiq/contracts/records";

const PIPELINE_CONCURRENCY = 8;

type QueuedAppend = {
  start(): void;
  abort(error: unknown): void;
};

type CaptureState = {
  active: number;
  closing: boolean;
  inFlight: Set<Promise<void>>;
  waiters: QueuedAppend[];
  drainWaiters: Array<() => void>;
  failure?: unknown;
};

/** Pipelined acknowledged writes with bounded in-flight concurrency and ordered control barriers. */
export function createContentDatasetCaptureWriter(input: { commandId: string; grant: ClientGatewayDatasetCaptureGrant; send(request: ClientGatewayDatasetCaptureRequest): Promise<unknown>; requestId?: () => string; concurrency?: number }): AutomationStudioDatasetCaptureWriter {
  const concurrency = input.concurrency ?? PIPELINE_CONCURRENCY;
  if (!Number.isSafeInteger(concurrency) || concurrency < 1) throw new Error("capture.invalid_request");
  const captures = new Map<string, CaptureState>();
  let barrier: Promise<void> = Promise.resolve();
  let pendingBegins = 0;

  const stateOf = (captureId: string): CaptureState => {
    let state = captures.get(captureId);
    if (!state) {
      state = { active: 0, closing: false, inFlight: new Set(), waiters: [], drainWaiters: [] };
      captures.set(captureId, state);
    }
    return state;
  };

  const notifyDrain = (state: CaptureState): void => {
    if (state.active === 0 && state.inFlight.size === 0 && state.waiters.length === 0) {
      while (state.drainWaiters.length > 0) state.drainWaiters.shift()!();
    }
  };

  const wakeFailure = (state: CaptureState): void => {
    const failure = state.failure;
    while (state.waiters.length > 0) state.waiters.shift()!.abort(failure);
    notifyDrain(state);
  };

  const pumpWaiters = (state: CaptureState): void => {
    if (state.failure !== undefined) {
      wakeFailure(state);
      return;
    }
    while (pendingBegins === 0 && state.active < concurrency && state.waiters.length > 0) {
      state.active += 1;
      state.waiters.shift()!.start();
    }
    notifyDrain(state);
  };

  const release = (state: CaptureState): void => {
    state.active -= 1;
    pumpWaiters(state);
  };

  const dispatch = async (operation: ClientGatewayDatasetCaptureRequest["operation"], value: ClientGatewayDatasetCaptureRequest["input"]): Promise<ClientGatewayDatasetCaptureAck> => {
    const requestId = input.requestId?.() ?? crypto.randomUUID();
    const request = { requestId, commandId: input.commandId, operation, input: value } as ClientGatewayDatasetCaptureRequest;
    const response = await input.send(request);
    if (typeof response !== "object" || response === null) throw new Error("capture.invalid_acknowledgement");
    const ack = response as ClientGatewayDatasetCaptureAck;
    if (ack.requestId !== requestId || ack.commandId !== input.commandId || ack.operation !== operation || typeof ack.ok !== "boolean") throw new Error("capture.invalid_acknowledgement");
    if (!ack.ok) throw new Error(refusal(ack.code));
    if (typeof ack.result !== "object" || ack.result === null || Array.isArray(ack.result)) throw new Error("capture.invalid_acknowledgement");
    return ack;
  };

  const drainCapture = async (state: CaptureState): Promise<void> => {
    while (state.active > 0 || state.inFlight.size > 0 || state.waiters.length > 0) {
      if (state.inFlight.size > 0) await Promise.all([...state.inFlight]);
      else await new Promise<void>((resolve) => state.drainWaiters.push(resolve));
    }
  };

  const runControl = <T>(isBegin: boolean, work: () => Promise<T>): Promise<T> => {
    if (isBegin) pendingBegins += 1;
    const run = barrier.then(work);
    const settle = (): void => {
      if (!isBegin) return;
      pendingBegins -= 1;
      if (pendingBegins === 0) for (const state of captures.values()) pumpWaiters(state);
    };
    barrier = run.then(settle, settle);
    return run;
  };

  const sendAppend = (state: CaptureState, value: Parameters<AutomationStudioDatasetCaptureWriter["append"]>[0]): Promise<{ nextSequence: number }> => {
    const run = dispatch("append", value).then((ack) => {
      if (!ack.ok || ack.operation !== "append" || !Number.isSafeInteger(ack.result.nextSequence) || ack.result.nextSequence <= value.sequence) throw new Error("capture.invalid_acknowledgement");
      return ack.result;
    });
    const settled = run.then(
      () => undefined,
      (error: unknown) => {
        if (state.failure === undefined) state.failure = error;
      }
    ).finally(() => {
      state.inFlight.delete(settled);
      release(state);
    });
    state.inFlight.add(settled);
    return run;
  };

  return {
    begin: (value) => {
      if (value.datasetId !== input.grant.datasetId || value.sourceKey !== input.grant.sourceKey) return Promise.reject(new Error("capture.not_authorized"));
      return runControl(true, async () => {
        const ack = await dispatch("begin", value);
        if (!ack.ok || ack.operation !== "begin" || ack.result.version !== 1 || ack.result.datasetId !== input.grant.datasetId || typeof ack.result.captureId !== "string") throw new Error("capture.invalid_acknowledgement");
        return ack.result;
      });
    },
    append: (value) => {
      if (value.bytesBase64.length > Math.ceil(input.grant.chunkBytes / 3) * 4) return Promise.reject(new Error("capture.invalid_chunk"));
      const state = stateOf(value.captureId);
      if (state.closing) return Promise.reject(new Error("capture.command_closed"));
      if (state.failure !== undefined) return Promise.reject(state.failure);
      if (pendingBegins === 0 && state.active < concurrency && state.waiters.length === 0) {
        state.active += 1;
        return sendAppend(state, value);
      }
      return new Promise<{ nextSequence: number }>((resolve, reject) => {
        state.waiters.push({
          start: () => {
            sendAppend(state, value).then(resolve, reject);
          },
          abort: reject
        });
      });
    },
    finish: (value) => {
      const state = captures.get(value.captureId);
      if (state) state.closing = true;
      return runControl(false, async () => {
        if (state) {
          await drainCapture(state);
          if (state.failure !== undefined) {
            captures.delete(value.captureId);
            throw state.failure;
          }
        }
        try {
          const ack = await dispatch("finish", value);
          if (!ack.ok || ack.operation !== "finish" || ack.result.version !== 1 || ack.result.captureId !== value.captureId || ack.result.datasetId !== input.grant.datasetId || (ack.result.state !== "complete" && ack.result.state !== "incomplete")) throw new Error("capture.invalid_acknowledgement");
          return ack.result;
        } finally {
          captures.delete(value.captureId);
        }
      });
    },
    fail: (value) => {
      const state = captures.get(value.captureId);
      if (state) {
        state.closing = true;
        if (state.failure === undefined) state.failure = new Error("capture.interrupted");
        wakeFailure(state);
      }
      return runControl(false, async () => {
        if (state) await drainCapture(state);
        try {
          const ack = await dispatch("fail", value);
          if (!ack.ok || ack.operation !== "fail" || ack.result.version !== 1 || ack.result.captureId !== value.captureId || ack.result.datasetId !== input.grant.datasetId || ack.result.state !== "failed") throw new Error("capture.invalid_acknowledgement");
          return ack.result;
        } finally {
          captures.delete(value.captureId);
        }
      });
    }
  };
}

function refusal(code: string): string {
  return ["capture.unsupported", "capture.not_authorized", "capture.invalid_request", "capture.invalid_chunk", "capture.storage_failed", "capture.interrupted", "capture.command_closed", "capture.conflict"].includes(code) ? code : "capture.invalid_acknowledgement";
}
