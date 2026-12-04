// What the background asks of the SDK client (`@fluxiq/sdk/client`'s `FluxIQ`): one FluxNode run's calls and nothing
// else. Typed by use, so a test hands a fake and the real client is adapted in `connect-paired-client.ts`.

/** A run event as far as the relay reads it: its sequence number and kind. The rest travels on untouched. */
export type RunEventRecord = { readonly seq: number; readonly type: string };

export type FluxNodeRunClient = {
  startRun(request: Record<string, unknown>): Promise<{ readonly runId: string; readonly name: string }>;
  /** Runs an existing Flow of the project `home` as its FluxNode (Core resolves or registers it). */
  startFlowRun(flowId: string, home: string, request?: Record<string, unknown>): Promise<{ readonly runId: string; readonly name: string }>;
  follow(runId: string, after?: number, signal?: AbortSignal): AsyncIterable<RunEventRecord>;
  answer(runId: string, answer: Record<string, unknown>): Promise<unknown>;
  stop(runId: string, reason?: string): Promise<unknown>;
  control(runId: string, action: "take_over" | "hand_back"): Promise<unknown>;
  getRun(runId: string): Promise<unknown>;
  /** One page of the runs, newest first; `nextCursor` names the next page while there is one. */
  listRuns(query: { state?: string; limit?: number; cursor?: string }): Promise<{ readonly runs: ReadonlyArray<{ readonly runId: string; readonly state?: string; readonly startedAt?: number; readonly endedAt?: number | undefined }>; readonly nextCursor?: string | undefined }>;
};

/** The paired browser's client, or undefined while it is not paired. Read per call, so a token FluxIQ rotated is the one sent. */
export type FluxNodeRunClientSource = () => Promise<FluxNodeRunClient | undefined>;
