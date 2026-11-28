// Runs one wait with the port told of it, and the wait ended however it ends.

import type { ClientGatewayActionProgressReason } from "@fluxiq/contracts/client-gateway";
import type { ActionProgressPort, ActionProgressWaitKind } from "./progress-port";

/** `run` as a wait of `kind` and `reason` on `port`; with no port, `run` alone, exactly as before. */
export async function reportedWait<T>(
  port: ActionProgressPort | undefined,
  kind: ActionProgressWaitKind,
  reason: ClientGatewayActionProgressReason | undefined,
  run: () => Promise<T>,
  knownMs?: number
): Promise<T> {
  if (port === undefined) return await run();
  const end = port.wait(kind, reason, knownMs);
  try {
    return await run();
  } finally {
    end();
  }
}
