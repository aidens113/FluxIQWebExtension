// The one command's waits, and which of them a person is told about (t1099).
//
// A wait is told only when it is noticeable: one still going `NOTICEABLE_WAIT_MS`
// after it started, or one whose known length is at least that, told at once
// with its seconds. A told wait that ends while the command goes on is followed
// by `acting`, unless an older told wait is still open, which is then told
// again. `close` is the command's result: every timer stops and nothing is ever
// told after it, since Core's `client.action_result` ends every wait itself.
//
// Pure apart from the injected timers and `emit`, so the background worker and
// the content script share it: the worker sends what it tells on the gateway
// socket, and the page sends it to the worker, which forwards it
// (`background/connection/action-progress/`).

import type { ClientGatewayActionProgress, ClientGatewayActionProgressReason } from "@fluxiq/contracts/client-gateway";
import { NOTICEABLE_WAIT_MS, type ActionProgressPort, type ActionProgressWaitKind } from "./progress-port";

/** The timers a wait's debounce runs on; injected by tests. */
export type ActionProgressTimers = {
  set(run: () => void, ms: number): unknown;
  clear(handle: unknown): void;
};

type OpenWait = {
  kind: ActionProgressWaitKind;
  reason: ClientGatewayActionProgressReason | undefined;
  /** The known length in whole seconds, said only the first time the wait is told. */
  seconds: number | undefined;
  told: boolean;
  timer: unknown;
};

const SYSTEM_TIMERS: ActionProgressTimers = {
  set: (run, ms) => setTimeout(run, ms),
  clear: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>)
};

/** A wait that will never be told: the command is over, or the pause is not worth telling. */
const UNTOLD = (): void => undefined;

export class ActionProgressWaits implements ActionProgressPort {
  private readonly open: OpenWait[] = [];
  private closed = false;
  private humannessTold = false;

  constructor(
    private readonly commandId: string,
    private readonly emit: (progress: ClientGatewayActionProgress) => void,
    private readonly timers: ActionProgressTimers = SYSTEM_TIMERS
  ) {}

  wait(kind: ActionProgressWaitKind, reason?: ClientGatewayActionProgressReason, knownMs?: number): () => void {
    if (this.closed) return UNTOLD;
    const known = knownMs !== undefined && Number.isFinite(knownMs) ? knownMs : undefined;
    // A wait known to be short ends before it would be told; a late timer is no reason to tell it.
    if (known !== undefined && known < NOTICEABLE_WAIT_MS) return UNTOLD;
    const wait: OpenWait = { kind, reason, seconds: known === undefined ? undefined : Math.max(1, Math.round(known / 1_000)), told: false, timer: undefined };
    this.open.push(wait);
    if (known !== undefined) this.tell(wait);
    else wait.timer = this.timers.set(() => this.tell(wait), NOTICEABLE_WAIT_MS);
    let ended = false;
    return () => {
      if (ended) return;
      ended = true;
      this.end(wait);
    };
  }

  humanness(plannedMs: number): () => void {
    if (this.closed || this.humannessTold || !(plannedMs >= NOTICEABLE_WAIT_MS)) return UNTOLD;
    this.humannessTold = true;
    return this.wait("humanness", undefined, plannedMs);
  }

  /** The command's result: nothing is told after it. Safe to call more than once. */
  close(): void {
    this.closed = true;
    for (const wait of this.open) this.timers.clear(wait.timer);
    this.open.length = 0;
  }

  private tell(wait: OpenWait): void {
    wait.timer = undefined;
    if (this.closed) return;
    wait.told = true;
    this.send(wait.kind, wait.reason, wait.seconds);
    wait.seconds = undefined;
  }

  private end(wait: OpenWait): void {
    this.timers.clear(wait.timer);
    const at = this.open.indexOf(wait);
    if (at >= 0) this.open.splice(at, 1);
    if (this.closed || !wait.told) return;
    const still = this.open.filter((open) => open.told).at(-1);
    if (still !== undefined) this.send(still.kind, still.reason, undefined);
    else this.send("acting", undefined, undefined);
  }

  /** Written field by field, never spread, so the contract checks every key (`contractSpreadPaths`). */
  private send(kind: ClientGatewayActionProgress["kind"], reason: ClientGatewayActionProgressReason | undefined, seconds: number | undefined): void {
    const progress: ClientGatewayActionProgress = { commandId: this.commandId, kind };
    if (reason !== undefined) progress.reason = reason;
    if (seconds !== undefined) progress.seconds = seconds;
    try {
      this.emit(progress);
    } catch {
      /* best-effort: telling a person what a wait is for must never fail the command that waits */
    }
  }
}
