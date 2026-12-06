// A command that does not say whether its act can last is refused before it is
// recorded or reaches a page; one that says, either way, is not this check's.

import assert from "node:assert/strict";
import test from "node:test";
import { webAutomationLastingMissingRejection } from "../lasting-missing";

test("a command without a boolean `lasting` is refused, naming the command and nothing it carried", () => {
  for (const lasting of [undefined, "true", 1, null]) {
    const rejection = webAutomationLastingMissingRejection({ commandId: "command.1", actionType: "web.dom.click", lasting });
    assert.equal(rejection?.status, "rejected", String(lasting));
    assert.equal(rejection?.commandId, "command.1");
    assert.equal(rejection?.actionType, "web.dom.click");
    assert.equal(rejection?.failure.code, "web.action.invalid_parameter");
    assert.equal(rejection?.failure.retryable, false);
    assert.equal(rejection?.failure.effect, "unacted");
  }
});

test("a command that says whether its act can last is not refused, whichever it says", () => {
  for (const lasting of [true, false]) {
    assert.equal(webAutomationLastingMissingRejection({ commandId: "command.1", actionType: "web.dom.type", lasting }), undefined);
  }
});
