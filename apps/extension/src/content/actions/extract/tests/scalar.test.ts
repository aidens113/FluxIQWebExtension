// T1 coverage of the extract verb's one decision: a read the capability
// refused is reported as a refusal, never as a value (decision D2).
//
// The verb takes every page capability as an injected dependency, so this runs
// in Node with no DOM. What the capability refuses -- a sensitive control in
// every mode, and a container's sensitive contents -- is proven against a real
// page by `e2e/content/tests/actions.spec.ts`.

import assert from "node:assert/strict";
import test from "node:test";
import { environmentDataResultSchema } from "@fluxiq/contracts/environment-nodes";
import { WEB_AUTOMATION_FAILURE_CODES, webAutomationFailureRecord } from "@fluxiq-web-extension/domain/client";
import { extractAction } from "../scalar";
import { actionReadCapture } from "./read-capture";
import type { ActionResultEvidence, ExtractedElementValue, ResolvedTarget } from "../../../action-runtime";
import type { ContentActionDependencies } from "../../types";
import type { BrowserActionCommand, BrowserActionResult, BrowserActionValidation, DomElementDescriptor } from "../../../types";

const COMMAND: BrowserActionCommand = { commandId: "cmd-extract", actionType: "web.dom.extract", selector: "#secret" };
const ELEMENT = {} as Element;
const DESCRIPTOR: DomElementDescriptor = { selector: "#secret", tagName: "input" } as DomElementDescriptor;
const TARGET: ResolvedTarget = { element: ELEMENT, resolution: { strategy: "selector", candidateCount: 1 } };
/** Stands in for a value the page holds; no row may see it on a refusal. */
const SENTINEL = "SYNTHETIC_EXTRACT_SENTINEL";

type Recorded =
  | { builder: "rejected"; code: string; expected: string; actual: string; evidence: ActionResultEvidence | undefined }
  | { builder: "success"; message: string; validation: BrowserActionValidation; evidence: ActionResultEvidence | undefined };

/** Dependencies whose result builders record what they were handed; any other capability the verb reaches throws. */
function dependencies(read: ExtractedElementValue): { deps: ContentActionDependencies; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const built = (status: BrowserActionResult["status"]): BrowserActionResult => ({
    commandId: COMMAND.commandId,
    actionType: COMMAND.actionType,
    status,
    validation: { status: "none", reason: "evidence-only" },
    startedAt: 1,
    finishedAt: 2
  });
  const provided: Partial<ContentActionDependencies> = {
    readCapture: actionReadCapture().port,
    resolveTarget: () => TARGET,
    describeElement: () => DESCRIPTOR,
    extractElement: () => read,
    captureSnapshot: () => ({
      url: "https://example.test/",
      title: "Example",
      viewport: { width: 1280, height: 720, scrollX: 0, scrollY: 0 },
      interactiveElements: []
    }),
    rejected: (_action, _startedAt, code, expected, actual, evidence) => {
      calls.push({ builder: "rejected", code, expected, actual, evidence });
      return built("failed");
    },
    success: (_action, _startedAt, message, validation, evidence) => {
      calls.push({ builder: "success", message, validation, evidence });
      return built("succeeded");
    }
  };
  const deps = new Proxy(provided as ContentActionDependencies, {
    get(target, property: string | symbol) {
      const found = (target as unknown as Record<string | symbol, unknown>)[property];
      if (found !== undefined || typeof property === "symbol" || property === "readCapture") return found;
      return () => {
        throw new Error(`the extract verb reached an unexpected capability: ${property}`);
      };
    }
  });
  return { deps, calls };
}

test("a refused read is rejected as sensitive_value and carries no extracted", async () => {
  const { deps, calls } = dependencies({ ok: false, refusal: "sensitive_value" });
  const result = await extractAction(COMMAND, deps, 1);

  assert.equal(result.status, "failed");
  assert.equal(calls.length, 1);
  const [call] = calls;
  assert.equal(call?.builder, "rejected");
  if (call?.builder !== "rejected") return;
  assert.equal(call.code, "sensitive_value");
  assert.equal(call.expected, "a readable element that is not a sensitive control");
  assert.equal(call.actual, "the target is a sensitive control, so its value is never read");
  // The element is described and the resolution rides, so a Flow still learns
  // what was refused and how it was found -- but nothing was read.
  assert.equal(call.evidence?.element, DESCRIPTOR);
  assert.deepEqual(call.evidence?.resolution, TARGET.resolution);
  assert.equal(call.evidence?.datasetCaptures?.[0]?.state, "complete");
  assert.equal(call.evidence !== undefined && "extracted" in call.evidence, false);
});

test("an allowed read succeeds with an evidence-only validation", async () => {
  const { deps, calls } = dependencies({ ok: true, value: SENTINEL });
  const result = await extractAction(COMMAND, deps, 1);

  assert.equal(result.status, "succeeded");
  assert.equal(calls.length, 1);
  const [call] = calls;
  assert.equal(call?.builder, "success");
  if (call?.builder !== "success") return;
  assert.equal(call.message, "Value extracted.");
  assert.deepEqual(call.validation, { status: "none", reason: "evidence-only" });
  assert.equal(call.evidence?.extracted, undefined);
  assert.equal(call.evidence?.recordsCapture?.captureId, "capture.rows.1");
  assert.equal(call.evidence?.readPreview?.sampledCount, 0);
  assert.equal(call.evidence?.element, DESCRIPTOR);
  assert.deepEqual(call.evidence?.resolution, TARGET.resolution);
  const parsed = environmentDataResultSchema.safeParse(call.evidence?.data);
  assert.equal(parsed.success, true, parsed.success ? undefined : JSON.stringify(parsed.error.issues));
  assert.deepEqual(parsed.success ? parsed.data.columns : [], [{ key: "value" }]);
  assert.equal(parsed.success ? parsed.data.recordsCapture?.captureId : undefined, "capture.rows.1");
});

test("web-automation.read works without readCapture, returning inline EnvironmentDataResult rows and declared columns", async () => {
  const { deps, calls } = dependencies({ ok: true, value: "Stock: 12" });
  delete (deps as { readCapture?: unknown }).readCapture;
  const cmd: BrowserActionCommand = {
    commandId: "cmd-env-read",
    actionType: "web-automation.read",
    target: { ref: "0:badge" }
  } as unknown as BrowserActionCommand;
  const result = await extractAction(cmd, deps, 1);
  assert.equal(result.status, "succeeded");
  const [call] = calls;
  assert.equal(call?.builder, "success");
  if (call?.builder !== "success") return;
  const parsed = environmentDataResultSchema.safeParse(call.evidence?.data);
  assert.equal(parsed.success, true, parsed.success ? undefined : JSON.stringify(parsed.error.issues));
  if (!parsed.success) return;
  assert.deepEqual(parsed.data.columns, [{ key: "value" }]);
  assert.deepEqual(parsed.data.rows, [{ value: "Stock: 12" }]);
  assert.deepEqual(parsed.data.coverage, { complete: true });
});

test("web-automation.read with fields extracts multi-column row with stable sorted listKey, encoded URL place, and fallback support", async (t) => {
  const scope = globalThis as unknown as Record<string, unknown>;
  const prevLocation = scope.location;
  scope.location = { href: "https://arxiv.org/abs/2501.00001" };
  t.after(() => {
    if (prevLocation === undefined) delete scope.location;
    else scope.location = prevLocation;
  });

  const resolvedTargets = new Map<string, Element>([
    ["0:h1", { tagName: "H1", id: "title" } as unknown as Element],
    ["0:authors", { tagName: "DIV", id: "authors" } as unknown as Element]
  ]);
  const calls: Array<{ builder: string; evidence: ActionResultEvidence | undefined }> = [];
  const deps = {
    resolveTarget: (action: BrowserActionCommand): ResolvedTarget => {
      const ref = action.target?.ref ?? "";
      const found = resolvedTargets.get(ref);
      if (!found) {
        const err = new Error("missing target");
        err.name = "TargetResolutionError";
        throw err;
      }
      return { element: found, resolution: { strategy: "ref" as ResolvedTarget["resolution"]["strategy"], candidateCount: 1 } };
    },
    describeElement: (el: Element) => ({ selector: `#${(el as { id?: string }).id ?? "x"}` } as DomElementDescriptor),
    extractElement: (el: Element): ExtractedElementValue => {
      const id = (el as { id?: string }).id;
      if (id === "title") return { ok: true, value: "Paper Title One" };
      if (id === "authors") return { ok: true, value: "Ada Lovelace" };
      return { ok: true, value: "" };
    },
    success: (action: BrowserActionCommand, startedAt: number, _msg: string, validation: BrowserActionValidation, evidence: ActionResultEvidence | undefined) => {
      calls.push({ builder: "success", evidence });
      return { commandId: action.commandId, actionType: action.actionType, status: "succeeded", validation, startedAt, finishedAt: startedAt + 1 };
    }
  } as unknown as ContentActionDependencies;

  // Test fallback when target ref is missing on one page (must still resolve via fallback, not throw TargetResolutionError)
  const { TargetResolutionError } = await import("../../../action-runtime");
  (deps as { resolveTarget: (action: BrowserActionCommand) => ResolvedTarget }).resolveTarget = (action: BrowserActionCommand) => {
    const ref = action.target?.ref ?? "";
    const found = resolvedTargets.get(ref);
    if (!found) {
      throw new TargetResolutionError(
        "missing target",
        webAutomationFailureRecord(WEB_AUTOMATION_FAILURE_CODES.TARGET_NOT_FOUND, {
          expected: "target",
          actual: "missing"
        }),
        { strategy: "ref" as ResolvedTarget["resolution"]["strategy"], candidateCount: 0 }
      );
    }
    return { element: found, resolution: { strategy: "ref" as ResolvedTarget["resolution"]["strategy"], candidateCount: 1 } };
  };

  const result = await extractAction({
    commandId: "cmd-env-multi-read",
    actionType: "web-automation.read",
    parameters: {
      fields: [
        { name: "title", target: "0:h1" },
        { name: "authors", target: "0:authors" },
        { name: "license", target: "0:missing", fallback: "CC-BY-4.0" }
      ]
    }
  } as unknown as BrowserActionCommand, deps, 1);

  assert.equal(result.status, "succeeded");
  const parsed = environmentDataResultSchema.safeParse(calls[0]?.evidence?.data);
  assert.equal(parsed.success, true, parsed.success ? undefined : JSON.stringify(parsed.error.issues));
  if (!parsed.success) return;
  assert.deepEqual(parsed.data.columns, [{ key: "title" }, { key: "authors" }, { key: "license" }]);
  assert.deepEqual(parsed.data.rows, [{ title: "Paper Title One", authors: "Ada Lovelace", license: "CC-BY-4.0" }]);
  assert.equal(parsed.data.list?.key, "record:authors,license,title");
  assert.match(parsed.data.list?.place ?? "", /^url=arxiv\.org_abs_2501\.00001~[0-9a-f]{16}$/u);
  assert.deepEqual(parsed.data.coverage, { complete: true });

  // Second detail page gets distinct place with same listKey so Core appends into an N-row table.
  scope.location = { href: "https://arxiv.org/abs/2501.00002" };
  const result2 = await extractAction({
    commandId: "cmd-env-multi-read-2",
    actionType: "web-automation.read",
    parameters: {
      fields: {
        license: { fallback: "MIT" },
        title: "0:h1",
        authors: { target: "0:authors" }
      }
    }
  } as unknown as BrowserActionCommand, deps, 1);
  assert.equal(result2.status, "succeeded");
  const parsed2 = environmentDataResultSchema.safeParse(calls[1]?.evidence?.data);
  assert.equal(parsed2.success, true);
  if (!parsed2.success) return;
  assert.equal(parsed2.data.list?.key, "record:authors,license,title");
  assert.notEqual(parsed2.data.list?.place, parsed.data.list?.place);

  // URLs longer than 128 chars still emit a collision-resistant schema-valid place key without truncation errors.
  scope.location = { href: `https://arxiv.org/abs/${"long_segment_".repeat(12)}2501` };
  const result3 = await extractAction({
    commandId: "cmd-env-multi-read-3",
    actionType: "web-automation.read",
    parameters: { fields: [{ name: "title", target: "0:h1" }] }
  } as unknown as BrowserActionCommand, deps, 1);
  assert.equal(result3.status, "succeeded");
  const parsed3 = environmentDataResultSchema.safeParse(calls[2]?.evidence?.data);
  assert.equal(parsed3.success, true, parsed3.success ? undefined : JSON.stringify(parsed3.error.issues));
  if (!parsed3.success) return;
  assert.match(parsed3.data.list?.place ?? "", /^url=u~[0-9a-f]{32}$/u);
});
