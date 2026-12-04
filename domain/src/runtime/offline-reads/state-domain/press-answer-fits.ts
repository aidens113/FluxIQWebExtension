// Whether a press's recorded answer stands for a press sent now (Core's `recordedAnswerFits`, asked of acts as of
// reads). A key says which control and which call; it cannot say what the control showed when the recording pressed
// it, and that decides what the client does with a press that states the state it keeps (`ensureState`, t775): it
// presses a control that does not show it, and presses nothing on one that does
// (`apps/extension/src/content/actions/click.ts`). So, on `web.dom.click`:
//
// - **A skipped press** (`skipped: "already_in_state"`) found its control already in the state its command stated. It
//   stands only for a press that states a state the client can read. The same press sent plain would act on that
//   control (unsave the saved job), and a recorded no-op must never answer it as if it landed (t1134).
// - **A press that flipped its control** says what it changed (`toggle`, the state it left). Where that contradicts the
//   state a command states (it left the control out of it), the client would not have pressed for that command, so it
//   does not stand for it. This is the guard where the element's fingerprint carries no state to key on.
// - Anything else stands as before: a press that says nothing of its control, a failed one, a plain press, another act.
//
// A false refusal costs a gap, never a false match.

import type { ClientGatewayTraceOperation, ClientGatewayTraceRecordedPayload } from "fluxiq/client-gateway";
import { webToggleSignatureValue, type WebToggleSignature } from "../../../actions/toggle-signature";

const PRESS = "web.dom.click";
const ALREADY_IN_STATE = "already_in_state";

/** Whether a recorded `answer` stands for this press as it is sent (header); `true` for every other call. */
export function webTraceStatePressAnswerFits(operation: ClientGatewayTraceOperation, answer: ClientGatewayTraceRecordedPayload | null): boolean {
  if (operation.actionType !== PRESS || answer === null) return true;
  const payload = recordOf(answer.payload);
  const stated = webToggleSignatureValue(recordOf(operation.compared.parameters)?.ensureState);
  if (payload?.skipped === ALREADY_IN_STATE) return stated !== undefined;
  if (stated === undefined) return true;
  const left = webToggleSignatureValue(payload?.toggle);
  return left === undefined || !contradicts(stated, left);
}

/** Whether a press that left its control as `left` says it left it out of `stated`: the same signal, the other way. */
function contradicts(stated: WebToggleSignature, left: WebToggleSignature): boolean {
  if (stated.via === "attribute") return left.via === "attribute" && stated.attribute === left.attribute && stated.to !== left.to;
  if (left.via === "attribute" || stated.via !== left.via) return false;
  return stated.gains.some((word) => left.loses.includes(word)) || stated.loses.some((word) => left.gains.includes(word));
}

function recordOf(value: unknown): Record<string, unknown> | undefined {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : undefined;
}
