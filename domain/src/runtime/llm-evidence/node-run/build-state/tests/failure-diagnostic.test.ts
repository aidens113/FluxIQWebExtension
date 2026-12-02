// The memories a call's writes failed to keep, said on its diagnostic in the
// shape Core records (`../failure-diagnostic.ts`, t1124).

import assert from "node:assert/strict";
import test from "node:test";
import { webNodeBuildStateDiagnostic } from "..";

test("no failure leaves the call's diagnostic exactly as it was, absent or not", () => {
  assert.equal(webNodeBuildStateDiagnostic(undefined, []), undefined);
  const refusal = { schemaVersion: "web-build-refusal.v1", code: "web.action.rejected.target_unobserved" };
  assert.equal(webNodeBuildStateDiagnostic(refusal, []), refusal);
});

test("failures join the call's own diagnostic as two lists of codes in the same order", () => {
  const refusal = { schemaVersion: "web-build-refusal.v1", code: "web.action.rejected.target_unobserved" };
  const said = webNodeBuildStateDiagnostic(refusal, [{ name: "web.printed-handles", reason: "ENOSPC" }, { name: "web.shown-addresses:brief-2", reason: "domain_build_state.key_invalid" }]);
  assert.deepEqual(said, {
    ...refusal,
    buildStateUnsaved: ["web.printed-handles", "web.shown-addresses:brief-2"],
    buildStateReasons: ["ENOSPC", "domain_build_state.key_invalid"]
  });
});

test("a name or reason outside Core's code alphabet is spelled inside it, so Core never drops the diagnostic", () => {
  const said = webNodeBuildStateDiagnostic(undefined, [{ name: "not a key", reason: "" }, { name: "x".repeat(200), reason: "Error" }]);
  assert.deepEqual(said?.buildStateUnsaved, ["not_a_key", "x".repeat(128)]);
  assert.deepEqual(said?.buildStateReasons, ["unspelled", "Error"]);
});
