// Test support: a fake SDK client that records each call and answers from what a test gives it. Provider-free, no network.

import type { FluxNodeRunClient, RunEventRecord } from "../run-client";

export type FakeClientOptions = {
  /** Events `follow` yields, in order, with the options' delay between them. */
  events?: ReadonlyArray<RunEventRecord & Record<string, unknown>>;
  /** Waits before each yielded event; with the signal it honours abort, as the SDK's follow does. */
  eventDelayMs?: number;
  running?: ReadonlyArray<string>;
  /** Runs `listRuns` lists by state, newest first, with the result `getRun` answers for each. */
  runs?: ReadonlyArray<{ runId: string; state: string; startedAt: number; endedAt: number; result: Record<string, unknown> }>;
  /** How many of `runs` one page of `listRuns` holds. */
  pageSize?: number;
  failWith?: Error;
};

export function fakeClient(options: FakeClientOptions = {}): { client: FluxNodeRunClient; calls: Array<[string, ...unknown[]]> } {
  const calls: Array<[string, ...unknown[]]> = [];
  const fail = (): void => {
    if (options.failWith !== undefined) throw options.failWith;
  };
  const client: FluxNodeRunClient = {
    async startRun(request) {
      calls.push(["startRun", request]);
      fail();
      return { runId: "run-1", name: String(request.name ?? "resumed") };
    },
    async startFlowRun(flowId, home, request) {
      calls.push(["startFlowRun", flowId, home, request]);
      fail();
      return { runId: "run-1", name: `flow.${flowId}` };
    },
    async *follow(runId, after, signal) {
      calls.push(["follow", runId, after]);
      fail();
      for (const event of options.events ?? []) {
        if ((options.eventDelayMs ?? 0) > 0) {
          await new Promise<void>((resolve) => {
            const timer = setTimeout(resolve, options.eventDelayMs);
            signal?.addEventListener("abort", () => {
              clearTimeout(timer);
              resolve();
            }, { once: true });
          });
        }
        if (signal?.aborted) return;
        if (event.seq > (after ?? 0)) yield event;
      }
    },
    async answer(runId, answer) {
      calls.push(["answer", runId, answer]);
      fail();
      return {};
    },
    async stop(runId, reason) {
      calls.push(["stop", runId, reason]);
      fail();
      return {};
    },
    async control(runId, action) {
      calls.push(["control", runId, action]);
      fail();
      return {};
    },
    async getRun(runId) {
      calls.push(["getRun", runId]);
      fail();
      const held = options.runs?.find((run) => run.runId === runId);
      return held === undefined ? { runId, state: "running" } : { runId, state: held.state, result: held.result };
    },
    async listRuns(query) {
      calls.push(["listRuns", query]);
      fail();
      if (options.runs !== undefined) {
        const matching = options.runs.filter((run) => run.state === query.state);
        const from = query.cursor === undefined ? 0 : matching.findIndex((run) => run.runId === query.cursor) + 1;
        const page = matching.slice(from, from + (options.pageSize ?? 50));
        return { runs: page.map(({ result: _result, ...run }) => run), ...(from + page.length < matching.length ? { nextCursor: page.at(-1)?.runId } : {}) };
      }
      return { runs: (options.running ?? []).map((runId) => ({ runId, state: "running" })) };
    }
  };
  return { client, calls };
}
