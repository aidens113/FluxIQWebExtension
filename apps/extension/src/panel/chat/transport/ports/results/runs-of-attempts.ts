import type { ChatResult, ChatTaskOutcome, FluxNodeRunResultView } from "@fluxiq/ui-components";
import { RUNTIME_MESSAGES } from "../../../../../shared/constants";
import type { PanelFluxNodeRunRequest } from "../../../../../shared/protocol";
import type { PanelStore } from "../../../../state";
import { asRecord, payloadOf } from "../../reply";

/** The FluxNode run each of `attempts` last ended in and can be carried on from, by attempt id: its result. */
export async function runsOfAttempts(request: PanelStore["request"], attempts: readonly ChatTaskOutcome["attempt"][]): Promise<ChatResult<ReadonlyMap<string, FluxNodeRunResultView>>> {
  const asked: PanelFluxNodeRunRequest = { op: "runsOfAttempts", attempts: attempts.map(({ attemptId, startedAtMs }) => ({ attemptId, startedAtMs })) };
  const answered = payloadOf(await request({ type: RUNTIME_MESSAGES.panelFluxNodeRun, ...asked }));
  if (!answered.ok) return answered;
  const results = new Map<string, FluxNodeRunResultView>();
  for (const [attemptId, state] of Object.entries(asRecord(answered.value.runs) ?? {})) {
    const result = asRecord(asRecord(state)?.result);
    if (result !== undefined) results.set(attemptId, result as unknown as FluxNodeRunResultView);
  }
  return { ok: true, value: results };
}
