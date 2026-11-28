// Test support for the sources of told waits (t1099): a port that records each
// wait it is told of, and each one ended, and decides nothing. Whether a wait is
// short enough to stay untold is the real port's debounce, covered beside it.

import type { ActionProgressPort } from "..";

/** One wait a source told: its kind, and its reason and known length when it gave them. */
export type ToldWait = { kind: string; reason?: string; knownMs?: number };

export function recordingPort(): { told: ToldWait[]; ended: ToldWait[]; humanness: number[]; port: ActionProgressPort } {
  const told: ToldWait[] = [];
  const ended: ToldWait[] = [];
  const humanness: number[] = [];
  const port: ActionProgressPort = {
    wait(kind, reason, knownMs) {
      const entry: ToldWait = { kind };
      if (reason !== undefined) entry.reason = reason;
      if (knownMs !== undefined) entry.knownMs = knownMs;
      told.push(entry);
      return () => {
        ended.push(entry);
      };
    },
    humanness(plannedMs) {
      humanness.push(plannedMs);
      return () => undefined;
    }
  };
  return { told, ended, humanness, port };
}
