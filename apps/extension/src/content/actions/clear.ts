// The clear verb: empty the resolved field, and prove it stayed empty.
//
// The post-condition is the same value read-back the type verb uses: a field
// that a page refills from its own `input` or `change` handler, and a target
// that never had a value to clear, report `failed` with Core's
// `output_not_observed` rather than a success that changed nothing.
//
// A field a person could not have reached -- disabled, hidden, or covered --
// is refused first, by the same actionability gate `web.dom.click` uses, so
// the result says why the field was unreachable instead of only that it did
// not end up empty.
//
// The read-back is where a secret could escape: a field the page refills is
// reported as still holding something, and quoting that something would return
// a password the clear failed to remove. An empty field is not a secret, so the
// passing case reads as it always did; the failing one names the leftover value
// by its length when the control is sensitive, by the one shared rule.
//
// Both validations carry `redacted: withheld`, which is how the domain learns
// the strings are already safe. Without it, a layer that cannot tell a redacted
// string from a leaked one replaces both with a marker on every sensitive
// control -- so "the field holds a withheld value of 12 characters" becomes
// nothing at all, on the exact failure an operator most needs to read: a field
// the page refilled after the clear emptied it.
//
// A target that has no value at all -- a `<span>`, a heading -- is not a field
// the clear failed to empty: clearing it fails the same way every time. So it
// fails with TARGET_NOT_ACTIONABLE, which is not retryable and which a repair
// may answer, as the type verb does (t486), rather than the read-back's
// retryable OUTPUT_NOT_OBSERVED.

import { WEB_AUTOMATION_FAILURE_CODES } from "@fluxiq-web-extension/domain/client";
import { isWithinSensitiveControl } from "../sensitive-text";
import type { BrowserActionCommand, BrowserActionResult } from "../types";
import type { ContentActionDependencies } from "./types";
import { describeFieldValue } from "./value-redaction";

export function clearAction(action: BrowserActionCommand, deps: ContentActionDependencies, startedAt: number): BrowserActionResult {
  const { element, resolution } = deps.resolveTarget(action);
  const withheld = isWithinSensitiveControl(element);
  const evidence = () => ({ element: deps.describeElement(element), snapshot: deps.captureSnapshot(), resolution });

  const report = deps.checkActionability(element);
  if (!report.actionable) {
    return deps.rejected(action, startedAt, report.code, "a target that can be cleared", report.detail, { ...evidence(), blockedAt: report.point, target: element, refusedBeforeDispatch: true });
  }

  if (!(element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement)) {
    return deps.success(action, startedAt, "The target has no value to clear.", {
      status: "failed",
      expected: "a field whose value can be emptied",
      actual: `the target is a <${element.tagName.toLowerCase()}>, which has no value`,
      redacted: withheld
    }, { ...evidence(), refusedBeforeDispatch: true }, WEB_AUTOMATION_FAILURE_CODES.TARGET_NOT_ACTIONABLE);
  }

  element.focus();
  deps.setElementValue(element, "");
  deps.dispatchInputEvents(element);

  const actual = element.value;
  const empty = actual === "";
  return deps.success(action, startedAt, empty ? "Field cleared." : "The field did not stay empty.", {
    status: empty ? "passed" : "failed",
    expected: "the field is empty",
    actual: empty ? "the field is empty" : `the field holds ${describeFieldValue(actual, withheld)}`,
    redacted: withheld
  }, evidence());
}
