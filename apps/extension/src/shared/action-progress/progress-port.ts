// What a running command's waits tell a person (t1099, `client.action_progress`).
//
// A wait inside a command -- the page still loading, a site that asked FluxIQ to
// slow down, a retry's back-off, a humanness pause -- used to be silent: the chat
// showed the step before it, and a person could not tell a slow page from a
// stuck run. The code that waits says what it waits on through this port, and
// the port decides whether it is worth telling (`action-progress-waits.ts`).
//
// Only the closed words of Core's contract cross it: a kind and a reason, and
// the wait's length when it is known. Never anything read off a page.

import type { ClientGatewayActionProgressKind, ClientGatewayActionProgressReason } from "@fluxiq/contracts/client-gateway";

/** How long a wait must last, or be planned to last, before a person is told of it. */
export const NOTICEABLE_WAIT_MS = 400;

/** Every kind but `acting`, which is the port's own word for a told wait having ended. */
export type ActionProgressWaitKind = Exclude<ClientGatewayActionProgressKind, "acting">;

export type ActionProgressPort = {
  /**
   * A wait starts; the returned function ends it, and is safe to call more than
   * once. `knownMs`, when the waiter knows the wait's length before it starts,
   * tells a long one at once with its seconds and never tells a short one.
   */
  wait(kind: ActionProgressWaitKind, reason?: ClientGatewayActionProgressReason, knownMs?: number): () => void;
  /**
   * The command's humanness pauses, planned in one piece (a misclick's pause,
   * the gaps of a typed text, a scroll's dwell), told once per command and only
   * when they total `NOTICEABLE_WAIT_MS` or more. A typed text's gaps are one
   * pause, never one per keystroke.
   */
  humanness(plannedMs: number): () => void;
};
