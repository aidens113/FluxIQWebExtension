// The calls the panel makes on a run, as a browser test sees them. Since t1114 the panel starts, follows, stops and
// reads every run through `@fluxiq/sdk` over Core's FluxNode API, authenticated by the panel session cookie:
//   POST runs                 starts a run; answers its state at once (`running`), never its ending
//   GET  runs/{id}            the run's state, with `result` once it has ended
//   GET  runs/{id}/events     the event stream the run view follows
//   POST runs/{id}/control    take over and hand back
//   POST runs/{id}/stop       stop
//   GET  runs/{id}/evidence   the run's attempts and spend
// The panel no longer answers a run only when it ends, so a suite waits on the start
// and then on the run's ending.

/** The FluxNode API mount the panel's SDK client talks to. */
export const FLUXNODE_RUNS_PATH = "/api/fluxnode/v1/runs";

/** The endings of a run (`running` is not one). The first is a success. */
const FLUXNODE_ENDINGS = new Set(["achieved", "failed", "stopped", "budget_out", "waiting_for_person"]);

export type PanelRunAction = "start" | "state" | "events" | "control" | "stop" | "evidence";

/** Which panel call on a run a request is, or `undefined` for any other request. */
export function panelRunCall(method: string, url: string): { action: PanelRunAction; runId?: string } | undefined {

  const pathname = new URL(url, "http://panel.invalid").pathname;
  const at = pathname.indexOf(FLUXNODE_RUNS_PATH);
  if (at < 0) return undefined;
  const rest = pathname.slice(at + FLUXNODE_RUNS_PATH.length).split("/").filter(part => part !== "");
  const verb = method.toUpperCase();
  if (rest.length === 0) return verb === "POST" ? { action: "start" } : undefined;
  const runId = rest[0]!;
  if (rest.length === 1) return verb === "GET" ? { action: "state", runId } : undefined;
  if (rest.length !== 2) return undefined;
  if (rest[1] === "events" && verb === "GET") return { action: "events", runId };
  if (rest[1] === "evidence" && verb === "GET") return { action: "evidence", runId };
  if (rest[1] === "control" && verb === "POST") return { action: "control", runId };
  if (rest[1] === "stop" && verb === "POST") return { action: "stop", runId };
  return undefined;
}

/** Whether a request is the panel starting a run. */
export function isPanelRunStart(method: string, url: string): boolean {
  return panelRunCall(method, url)?.action === "start";
}

/** The path of one run's resource under the API mount; `suffix` is `events`, `stop`, `control` or `evidence`. */
export function panelRunPath(runId: string, suffix?: "events" | "stop" | "control" | "evidence"): string {
  return `${FLUXNODE_RUNS_PATH}/${encodeURIComponent(runId)}${suffix ? `/${suffix}` : ""}`;
}

export type PanelRunState = {
  runId: string; name: string; state: string; ended: boolean; succeeded: boolean; message: string;
  /** What the body says of the run's work so far (its cost and what waits), so a wait can tell a run still working from one standing still. */
  progress?: string;
};

/** Reads a run's state body (the start answer or `GET runs/{id}`); `undefined` when it is not one. */
export function panelRunStateOf(body: unknown): PanelRunState | undefined {
  if (typeof body !== "object" || body === null) return undefined;
  const run = body as { runId?: unknown; name?: unknown; state?: unknown; cost?: unknown; waitingCount?: unknown; result?: { status?: unknown; message?: unknown; summary?: unknown } };
  if (typeof run.runId !== "string" || run.runId === "" || typeof run.state !== "string") return undefined;
  const result = typeof run.result === "object" && run.result !== null ? run.result : undefined;
  const text = typeof result?.message === "string" ? result.message : typeof result?.summary === "string" ? result.summary : "";
  return { runId: run.runId, name: typeof run.name === "string" ? run.name : "", state: run.state, ended: FLUXNODE_ENDINGS.has(run.state), succeeded: run.state === "achieved", message: text, progress: JSON.stringify([run.state, run.cost ?? null, run.waitingCount ?? null]) };
}

/**
 * Whether a start request lets the model take part. The panel's "No LLM intervention" run sends
 * `options.budgetUsd: 0` (replay only); every other start may spend, and a body that cannot be read cannot be shown
 * to be provider-free.
 */
export function startRequestsModelRun(body: string | null): boolean {
  if (!body) return false;
  try {
    const parsed: unknown = JSON.parse(body);
    if (typeof parsed !== "object" || parsed === null) return true;
    const options = (parsed as { options?: { budgetUsd?: unknown } }).options;
    return options?.budgetUsd !== 0;
  } catch {
    return true;
  }
}
