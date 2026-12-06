// The extract verb: read a value from the resolved target.
//
// Reading is not acting, so there is no post-condition to check and the
// validation is `evidence-only`. Whether the value is the expected one is an
// authored `web.dom.assert`, not this verb's business.
//
// A sensitive control is never read (decision D2). The capability refuses
// before it reads anything, and the refusal is reported the way every other
// reader's is: ACTION_REJECTED with `sensitive_value`, the element described
// by its descriptor, which carries no value, and no `extracted` at all.
//
// **What to read comes from `action.extract` now** (contract C3): the picker
// records a value extraction as a declared `{ mode, attribute? }`, checked by
// the domain on the way in and on the way out, instead of as a free-form
// `options` bag whose `mode` could be anything. `options` is still read when a
// command carries no `extract`, because every recording made before C3 names
// the mode there and those recordings still replay.

import type { EnvironmentDataColumn, EnvironmentDataResult } from "@fluxiq/contracts/environment-nodes";
import type { BrowserActionCommand, BrowserActionResult, JsonObject, JsonValue } from "../../types";
import type { ContentActionDependencies } from "../types";
import { environmentAttributeForRead } from "./inferred-list";
import { parameterString } from "../action-parameters";
import { webAutomationReadSample } from "@fluxiq-web-extension/domain/client";
import type { AutomationStudioDatasetCaptureReceipt } from "fluxiq/automation";

export async function extractAction(action: BrowserActionCommand, deps: ContentActionDependencies, startedAt: number): Promise<BrowserActionResult> {
  const capture = deps.readCapture;
  const isEnvironmentRead = action.actionType === "web-automation.read";
  if (!capture && !isEnvironmentRead) throw new Error("source.capture_required");
  const { element, resolution } = deps.resolveTarget(action);
  const req = readRequest(action);
  const columns = declaredScalarColumns(req);
  if (!capture) {
    try {
      const read = deps.extractElement(element, req);
      if (!read.ok) {
        return deps.rejected(
          action,
          startedAt,
          read.refusal,
          "a readable element that is not a sensitive control",
          "the target is a sensitive control, so its value is never read",
          { element: deps.describeElement(element), resolution, refusedBeforeDispatch: true }
        );
      }
      const data: EnvironmentDataResult = {
        columns,
        rows: [{ value: read.value }],
        coverage: { complete: true }
      };
      return deps.success(action, startedAt, "Value extracted.", { status: "none", reason: "evidence-only" }, {
        element: deps.describeElement(element),
        ...(isEnvironmentRead ? {} : { snapshot: deps.captureSnapshot() }),
        data: data as unknown as JsonValue,
        readPreview: webAutomationReadSample([read.value], "scalar_values"),
        resolution
      });
    } catch (error) {
      return deps.failure(action, error, startedAt, { resolution });
    }
  }

  const source = capture.watch([element]);
  const datasetCaptures: AutomationStudioDatasetCaptureReceipt[] = [];
  try {
  const original = await capture.hierarchy([element]);
  datasetCaptures.push(original);
  source.check("phase");
  if (original.state !== "complete" && original.state !== "incomplete") return deps.success(action, startedAt, "Original capture is incomplete.", { status: "failed", expected: "complete durable original capture", actual: original.state }, { datasetCaptures: [original], resolution });
  const read = deps.extractElement(element, req, source);
  source.check("phase");
  if (!read.ok) {
    return deps.rejected(
      action,
      startedAt,
      read.refusal,
      "a readable element that is not a sensitive control",
      "the target is a sensitive control, so its value is never read",
      { element: deps.describeElement(element), resolution, datasetCaptures: [original], refusedBeforeDispatch: true }
    );
  }
  const records = await capture.records([{ value: read.value }], source.check);
  datasetCaptures.push(records);
  source.check("phase");
  if (records.state !== "complete" && records.state !== "incomplete") return deps.success(action, startedAt, "Value capture is incomplete.", { status: "failed", expected: "complete durable value capture", actual: records.state }, { datasetCaptures, resolution });
  const recordsCapture = { version: 1 as const, captureId: records.captureId, datasetId: records.datasetId };
  const data: EnvironmentDataResult = {
    columns,
    recordsCapture,
    coverage: { complete: true }
  };
  return deps.success(action, startedAt, "Value extracted.", { status: "none", reason: "evidence-only" }, {
    element: deps.describeElement(element),
    ...(isEnvironmentRead ? {} : { snapshot: deps.captureSnapshot() }),
    datasetCaptures,
    recordsCapture,
    data: data as unknown as JsonValue,
    readPreview: webAutomationReadSample([read.value], "scalar_values"),
    resolution
  });
  } catch (error) { return deps.failure(action, error, startedAt, datasetCaptures.length ? { datasetCaptures, resolution } : undefined); }
  finally { source.close(); }
}

function declaredScalarColumns(req: JsonObject | undefined): EnvironmentDataColumn[] {
  const mode = typeof req?.mode === "string" ? req.mode : undefined;
  const attribute = mode === "attribute" && typeof req?.attribute === "string" && req.attribute.trim()
    ? environmentAttributeForRead(req.attribute)
    : undefined;
  return [{ key: "value", ...(attribute !== undefined ? { attribute } : {}) }];
}

/**
 * The read the reader is given: the command's structured `extract`, explicit
 * `parameters.mode`/`attribute`, or its legacy `options` when it has none.
 *
 * The structured read is copied field by field rather than passed through, so
 * the reader keeps taking one shape and a property the domain does not declare
 * cannot arrive with it.
 */
function readRequest(action: BrowserActionCommand): JsonObject | undefined {
  const extract = action.extract;
  if (extract !== undefined) {
    return extract.attribute === undefined ? { mode: extract.mode } : { mode: extract.mode, attribute: extract.attribute };
  }
  const mode = parameterString(action, "mode");
  if (mode !== undefined) {
    const attribute = parameterString(action, "attribute");
    return attribute === undefined ? { mode } : { mode, attribute };
  }
  return action.options;
}
