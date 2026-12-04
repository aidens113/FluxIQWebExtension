import type { FluxNodeRunClient } from "./run-client";

/** The endings a run can be carried on from. */
const CARRIED_ON_FROM = ["waiting_for_person", "budget_out", "stopped"] as const;
const PAGE = 200;

/** An attempt, and when it started: a run it ran in ended after that. */
export type AttemptAsked = { readonly attemptId: string; readonly startedAtMs: number };

const record = (value: unknown): Record<string, unknown> => (value !== null && typeof value === "object" ? value as Record<string, unknown> : {});

/**
 * The FluxNode run each attempt last ended in and can be carried on from, by attempt id; an attempt with none is left out.
 * Core's record of an attempt names the run of its own it happened in, never the FluxNode run, so it is found by the
 * FluxNode runs' own results, which name their attempt. Reads only runs that ended after the earliest attempt started.
 */
export async function runsOfAttempts(client: FluxNodeRunClient, attempts: readonly AttemptAsked[]): Promise<Record<string, unknown>> {
  if (attempts.length === 0) return {};
  const found = new Map<string, { startedAt: number; state: unknown }>();
  const wanted = new Set(attempts.map(({ attemptId }) => attemptId));
  const earliest = Math.min(...attempts.map(({ startedAtMs }) => startedAtMs));
  for (const state of CARRIED_ON_FROM) {
    const followed = new Set<string>();
    let cursor: string | undefined;
    do {
      const page = await client.listRuns({ state, limit: PAGE, ...(cursor === undefined ? {} : { cursor }) });
      for (const run of page.runs) {
        if (run.endedAt === undefined || run.endedAt < earliest) continue;
        const read = await client.getRun(run.runId);
        const attemptId = record(record(read).result).attemptId;
        if (typeof attemptId !== "string" || !wanted.has(attemptId)) continue;
        const startedAt = run.startedAt ?? 0;
        const held = found.get(attemptId);
        if (held === undefined || held.startedAt < startedAt) found.set(attemptId, { startedAt, state: read });
      }
      cursor = page.nextCursor;
      // A cursor the server already gave is its defect: said, never read round again.
      if (cursor !== undefined && followed.has(cursor)) throw new Error(`Core gave the runs page cursor ${cursor} twice.`);
      if (cursor !== undefined) followed.add(cursor);
    } while (cursor !== undefined);
  }
  return Object.fromEntries([...found].map(([attemptId, { state }]) => [attemptId, state]));
}
