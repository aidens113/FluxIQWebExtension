// A stand-in for the part of a FluxNode server the extension's Stop touches, for the cancellation specs.
//
// What the specs prove is the extension's side: the real side panel's Stop reaches FluxNode's API through the SDK
// (`GET runs?state=running` when only a build is named, `POST runs/{runId}/stop` for the run), the run it stops does not
// start its next step, its late result is never kept, the panel shows the ending and hides Stop, and nothing saved
// changes. That Core's own FluxNode run really ends `stopped` with what it had is proven in Core
// (`service/fluxnode/tests/fluxnode-runs.test.ts`). No paid call is made: the run's slow step is a promise the Stop
// releases.

import { createHash } from "node:crypto";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { Socket } from "node:net";

const BASE = "/api/fluxnode/v1";
const NO_COST = { calls: 0, tokens: 0, usd: 0 };

/** What the activity feed names the work the Stop is for: a build of a Flow, or a run. */
export type StandInSubject = { kind: "build" | "run"; flowId: string; label: string; phase: string };

/** A run with a slow step, a step after it, and a late result the run must not keep once Stopped. */
export type StandInRun = {
  readonly runId: string;
  readonly executed: string[];
  readonly kept: string[];
  readonly stopRequests: string[];
  readonly listed: string[];
  readonly saved: Record<string, unknown>;
  /** Resolves once the slow step has begun. */
  readonly started: Promise<void>;
  /** Resolves with how the run ended once it has. */
  readonly finished: Promise<"stopped" | "completed">;
  /** Whether the run is still going. */
  running(): boolean;
  /** A person's Stop reached the run. */
  stop(): void;
  /** Lets the slow step return, as a provider's late answer would. */
  release(): void;
};

export function standInRun(runId: string): StandInRun {
  let release!: () => void;
  let begun!: () => void;
  let stopped = false;
  let running = true;
  const gate = new Promise<void>((resolve) => { release = resolve; });
  const started = new Promise<void>((resolve) => { begun = resolve; });
  const executed: string[] = [];
  const kept: string[] = [];
  const finished = (async () => {
    executed.push("slow");
    begun();
    await gate;
    // A late result of a stopped run is refused, and the step after it never starts.
    if (stopped) return "stopped" as const;
    kept.push("late-result");
    executed.push("after");
    return "completed" as const;
  })().finally(() => { running = false; });
  const stop = () => {
    stopped = true;
    release();
  };
  return { runId, executed, kept, stopRequests: [], listed: [], saved: { flow: "unchanged" }, started, finished, release, stop, running: () => running };
}

export type StandInServer = { port: number; close(): Promise<void> };

function frame(type: string, payload: unknown): Buffer {
  const bytes = Buffer.from(JSON.stringify({ id: `isolated-${Date.now()}`, protocolVersion: "0.1", timestamp: Date.now(), type, payload }));
  const header = bytes.length < 126 ? Buffer.from([0x81, bytes.length]) : Buffer.from([0x81, 126, bytes.length >> 8, bytes.length & 255]);
  return Buffer.concat([header, bytes]);
}

function reply(res: ServerResponse, body: unknown): void {
  res.writeHead(200, { "content-type": "application/json" });
  res.end(JSON.stringify(body));
}

/** The run as the stop answers it: ended, stopped, with what it had. */
function stoppedState(runId: string) {
  const result = { runId, name: "stop.proof", flowId: "flow.stop-proof", flowPath: "nodes/stop/proof", status: "stopped", verdict: { label: "unverified" }, path: "explored", cost: NO_COST, timings: { startedAt: 1, endedAt: 2, durationMs: 1 } };
  return { runId, name: "stop.proof", state: "stopped", startedAt: 1, eventsPath: `${BASE}/runs/${runId}/events`, cost: NO_COST, result };
}

/**
 * Serves the gateway socket (a session, then the work's activity) and the FluxNode paths the Stop uses. The work is
 * announced live 100 ms after the socket opens, and its final activity is sent once the Stop has ended the run.
 */
export async function startStandInServer(options: { projectId: string; run: StandInRun; subject: StandInSubject }): Promise<StandInServer> {
  const { projectId, subject, run } = options;
  const sockets = new Set<Socket>();
  const activity = (final: boolean) => ({
    activityId: `${subject.kind}:${run.runId}`,
    sequence: final ? 2 : 1,
    subject: { kind: subject.kind, id: run.runId, projectId, flowId: subject.flowId },
    phase: final ? "failed" : subject.phase,
    label: final ? subject.label : "Working on it",
    at: new Date().toISOString(),
    ...(final ? { final: true } : {})
  });
  const server: Server = createServer(async (req: IncomingMessage, res: ServerResponse) => {
    for await (const _chunk of req) {
      // The body is not needed: the path names the run.
    }
    const url = new URL(req.url ?? "/", "http://stand-in");
    if (req.method === "GET" && url.pathname === `${BASE}/runs`) {
      const state = url.searchParams.get("state") ?? "";
      run.listed.push(state);
      const live = state === "running" && run.running();
      reply(res, { runs: live ? [{ runId: run.runId, name: "stop.proof", state: "running", startedAt: 1, cost: NO_COST }] : [] });
      return;
    }
    if (req.method === "POST" && url.pathname === `${BASE}/runs/${run.runId}/stop`) {
      run.stopRequests.push(run.runId);
      run.stop();
      await run.finished;
      for (const socket of sockets) socket.write(frame("server.activity", activity(true)));
      reply(res, stoppedState(run.runId));
      return;
    }
    reply(res, { ok: true, payload: { conversations: [] } });
  });
  server.on("upgrade", (req, socket: Socket) => {
    const accept = createHash("sha1").update(`${req.headers["sec-websocket-key"]}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`).digest("base64");
    socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`);
    sockets.add(socket);
    socket.on("error", () => sockets.delete(socket));
    socket.on("close", () => sockets.delete(socket));
    let ready = false;
    socket.on("data", () => {
      if (ready) return;
      ready = true;
      socket.write(frame("server.session_ready", { sessionId: "isolated", token: "isolated-public-test-token", projectId }));
      setTimeout(() => {
        if (!socket.destroyed) socket.write(frame("server.activity", activity(false)));
      }, 100);
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const port = (server.address() as { port: number }).port;
  return {
    port,
    close: async () => {
      run.release();
      for (const socket of sockets) socket.destroy();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  };
}
