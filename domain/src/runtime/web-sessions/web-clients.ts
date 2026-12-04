// The browsers a web run acts through, as Core waits for one (its `AutomationRuntimeClients`): with none connected, a run
// waits for the person to connect their browser, before any model is asked, rather than meeting the refusal of each read
// and act in turn (`../llm-evidence/capture.ts` `selectSession`, `../../io/gateway-output-dispatcher.ts`).
//
// Connected means a paired extension serving this domain's web actions is ready and connected: the one lent to this run
// where one is, and otherwise a person's own, never one the engine manages for another run. A browser a person is
// recording in is connected too: it is busy, and what refuses it says so. Two browsers are connected; which of them acts
// is `./pick-web-session.ts`'s to say.

import type { ClientGatewaySession } from "@fluxiq/client-gateway-websocket";
import { AutomationStudioHostLeaseScope } from "fluxiq/automation";
import { isEligibleWebSession } from "./eligible-web-session";

/** Said to the person a run waits for. */
const CONNECT = "Connect your browser by opening the FluxIQ extension in it, then carry this on.";

/** What Core reads off the boundary as `clients`. */
export type WebAutomationClients = {
  /** What a person does when no browser is connected. */
  readonly connect: string;
  connected(): boolean;
};

export function webAutomationClients(sessions: () => readonly ClientGatewaySession[]): WebAutomationClients {
  return {
    connect: CONNECT,
    connected: () => {
      const lent = AutomationStudioHostLeaseScope.current();
      return sessions().some((session) => (lent === undefined ? session.managedHostId === undefined : session.sessionId === lent.sessionId) && isEligibleWebSession({ ...session, activeRecordingId: null }));
    }
  };
}
