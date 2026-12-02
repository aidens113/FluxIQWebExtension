// Whether a press took what a layer offered rather than answering the layer,
// so it is never the Flow's answer to an interruption (t1114 phase B3).
//
// An interruption is answered through its way out, never through its offer
// (Core t423, `flow_script.way_out_accepts`). Until t1114 that rule was a check
// on a Flow script a model submitted: an optional step, or a step in a handler,
// that declared `consequences: none` and pressed a control the client
// classified as accepting what its layer offered was refused. A FluxNode run
// submits no script. Its Flow is drafted from the presses that ran, and a press
// this domain says answered a layer (`./answered-layer.ts`, `interruption` on
// the draft statement) is the step Core writes optional. So the rule is kept
// here, where that claim is made: a press that took the offer is a step of the
// Flow like any other, never one the Flow runs only when a layer is there.
//
// **And Core is told (t1125).** The press's draft statement says `tookOffer`
// (`../run.ts`). Core's test from the start can make a step it finds missing
// optional (Core `runtime/flow-authoring/draft/sometimes-present.ts`); it never
// does for a step that says this, so a site that remembers the offer taken
// cannot turn the press into one the Flow skips. Core learns only that the press
// took an offer, never what the control looked like.
//
// **Only the client's own capture decides.** The control's meaning is read
// from the retained capture the press was made on (`../../control-intent/`):
// its words, its acting controls and whether it belongs to a consent layer,
// never anything the call carried. A response that only answers a consent
// layer ("Accept all" in a cookie banner) is the layer's way out and stays one.
//
// **A lasting declaration is the permission gate's.** As in the script check,
// only an explicitly empty declaration is read here: a press that declared what
// it lastingly does was put to Core's permission check before it ran
// (`../../permission.ts`), and that answer stands.

import type { WebLlmSnapshotBinding } from "../../sanitize";
import { canonicalWebLlmTargetHandle } from "../../handle-spelling";
import { collectWebLlmControlIntents } from "../../control-intent";

/**
 * Whether the press of `handle` on `before` declared nothing lasting (`declared`
 * is an empty list) and pressed a control the capture classified as accepting
 * what it offers, not as only answering a consent layer.
 */
export function webPressTookOffer(before: WebLlmSnapshotBinding | undefined, handle: string | undefined, declared: unknown): boolean {
  const target = canonicalWebLlmTargetHandle(handle);
  if (before === undefined || target === undefined || !Array.isArray(declared) || declared.length !== 0) return false;
  const intent = collectWebLlmControlIntents(before).get(target);
  return intent?.intent === "accept" && intent.responseOnly !== true;
}
