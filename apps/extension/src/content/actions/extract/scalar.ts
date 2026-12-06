import type {
  EnvironmentDataColumn,
  EnvironmentDataList,
  EnvironmentDataResult
} from "@fluxiq/contracts/environment-nodes";
import { webAutomationReadSample } from "@fluxiq-web-extension/domain/client";
import type { AutomationStudioDatasetCaptureReceipt } from "fluxiq/automation";
import type { ResolvedTarget } from "../../action-runtime";
import type { BrowserActionCommand, BrowserActionResult, JsonObject, JsonValue } from "../../types";
import { parameterString, resolveActionRef } from "../action-parameters";
import type { ContentActionDependencies } from "../types";
import { environmentAttributeForRead } from "./inferred-list";

export type ReadFieldSpec = {
  readonly name: string;
  readonly targetRef?: string | undefined;
  readonly fallback?: string | undefined;
};

const URL_PLACE_WIRE = /^[A-Za-z0-9_.~-]{1,128}$/u;

export async function extractAction(action: BrowserActionCommand, deps: ContentActionDependencies, startedAt: number): Promise<BrowserActionResult> {
  const capture = deps.readCapture;
  const isEnvironmentRead = action.actionType === "web-automation.read";
  if (!capture && !isEnvironmentRead) throw new Error("source.capture_required");
  const req = readRequest(action);
  const fields = parseReadFields(action);
  if (fields !== undefined) {
    return await extractMultiFieldRead(action, deps, startedAt, fields, req, capture, isEnvironmentRead);
  }
  const { element, resolution } = deps.resolveTarget(action);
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
    if (original.state !== "complete" && original.state !== "incomplete") {
      return deps.success(action, startedAt, "Original capture is incomplete.", {
        status: "failed",
        expected: "complete durable original capture",
        actual: original.state
      }, { datasetCaptures: [original], resolution });
    }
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
    if (records.state !== "complete" && records.state !== "incomplete") {
      return deps.success(action, startedAt, "Value capture is incomplete.", {
        status: "failed",
        expected: "complete durable value capture",
        actual: records.state
      }, { datasetCaptures, resolution });
    }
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
  } catch (error) {
    return deps.failure(action, error, startedAt, datasetCaptures.length ? { datasetCaptures, resolution } : undefined);
  } finally {
    source.close();
  }
}

async function extractMultiFieldRead(
  action: BrowserActionCommand,
  deps: ContentActionDependencies,
  startedAt: number,
  fields: readonly ReadFieldSpec[],
  req: JsonObject | undefined,
  capture: ContentActionDependencies["readCapture"],
  isEnvironmentRead: boolean
): Promise<BrowserActionResult> {
  const resolvedByField = fields.map((field) => ({ field, resolved: resolveFieldTarget(action, deps, field) }));
  const watchedTargets = resolvedByField.flatMap((entry) => (entry.resolved ? [entry.resolved] : []));
  const firstResolved = watchedTargets[0];
  const columns: EnvironmentDataColumn[] = fields.map((field) => ({ key: field.name }));
  const list = multiFieldListDescriptor(fields, readCurrentPageUrl());

  if (!capture) {
    try {
      const row: Record<string, JsonValue> = {};
      for (const { field, resolved } of resolvedByField) {
        if (!resolved) {
          row[field.name] = field.fallback ?? null;
          continue;
        }
        const read = deps.extractElement(resolved.element, req);
        if (!read.ok) {
          return deps.rejected(
            action,
            startedAt,
            read.refusal,
            "a readable element that is not a sensitive control",
            "the target is a sensitive control, so its value is never read",
            { element: deps.describeElement(resolved.element), resolution: resolved.resolution, refusedBeforeDispatch: true }
          );
        }
        row[field.name] = valueOrFallback(read.value, field.fallback);
      }
      const data: EnvironmentDataResult = { columns, rows: [row], list, coverage: { complete: true } };
      return deps.success(action, startedAt, "Values extracted.", { status: "none", reason: "evidence-only" }, {
        ...(firstResolved ? { element: deps.describeElement(firstResolved.element), resolution: firstResolved.resolution } : {}),
        ...(isEnvironmentRead ? {} : { snapshot: deps.captureSnapshot() }),
        data: data as unknown as JsonValue,
        readPreview: webAutomationReadSample(fields.map((field) => row[field.name] ?? null), "scalar_values")
      });
    } catch (error) {
      return deps.failure(action, error, startedAt, firstResolved ? { resolution: firstResolved.resolution } : undefined);
    }
  }

  const elements = watchedTargets.map((target) => target.element);
  const source = capture.watch(elements);
  const datasetCaptures: AutomationStudioDatasetCaptureReceipt[] = [];
  try {
    const original = await capture.hierarchy(elements);
    datasetCaptures.push(original);
    source.check("phase");
    if (original.state !== "complete" && original.state !== "incomplete") {
      return deps.success(action, startedAt, "Original capture is incomplete.", {
        status: "failed",
        expected: "complete durable original capture",
        actual: original.state
      }, { datasetCaptures: [original], ...(firstResolved ? { resolution: firstResolved.resolution } : {}) });
    }
    const row: Record<string, JsonValue> = {};
    for (const { field, resolved } of resolvedByField) {
      if (!resolved) {
        row[field.name] = field.fallback ?? null;
        continue;
      }
      const read = deps.extractElement(resolved.element, req, source);
      source.check("phase");
      if (!read.ok) {
        return deps.rejected(
          action,
          startedAt,
          read.refusal,
          "a readable element that is not a sensitive control",
          "the target is a sensitive control, so its value is never read",
          {
            element: deps.describeElement(resolved.element),
            resolution: resolved.resolution,
            datasetCaptures: [original],
            refusedBeforeDispatch: true
          }
        );
      }
      row[field.name] = valueOrFallback(read.value, field.fallback);
    }
    const records = await capture.records([row], source.check);
    datasetCaptures.push(records);
    source.check("phase");
    if (records.state !== "complete" && records.state !== "incomplete") {
      return deps.success(action, startedAt, "Value capture is incomplete.", {
        status: "failed",
        expected: "complete durable value capture",
        actual: records.state
      }, { datasetCaptures, ...(firstResolved ? { resolution: firstResolved.resolution } : {}) });
    }
    const recordsCapture = { version: 1 as const, captureId: records.captureId, datasetId: records.datasetId };
    const data: EnvironmentDataResult = { columns, recordsCapture, list, coverage: { complete: true } };
    return deps.success(action, startedAt, "Values extracted.", { status: "none", reason: "evidence-only" }, {
      ...(firstResolved ? { element: deps.describeElement(firstResolved.element), resolution: firstResolved.resolution } : {}),
      ...(isEnvironmentRead ? {} : { snapshot: deps.captureSnapshot() }),
      datasetCaptures,
      recordsCapture,
      data: data as unknown as JsonValue,
      readPreview: webAutomationReadSample(fields.map((field) => row[field.name] ?? null), "scalar_values")
    });
  } catch (error) {
    return deps.failure(
      action,
      error,
      startedAt,
      datasetCaptures.length
        ? { datasetCaptures, ...(firstResolved ? { resolution: firstResolved.resolution } : {}) }
        : firstResolved
          ? { resolution: firstResolved.resolution }
          : undefined
    );
  } finally {
    source.close();
  }
}

function resolveFieldTarget(
  action: BrowserActionCommand,
  deps: ContentActionDependencies,
  field: ReadFieldSpec
): ResolvedTarget | undefined {
  if (field.targetRef === undefined) return undefined;
  try {
    return resolveActionRef(action, deps, field.targetRef);
  } catch (error) {
    if (error instanceof Error && error.name === "TargetResolutionError" && field.fallback !== undefined) return undefined;
    throw error;
  }
}

function parseReadFields(action: BrowserActionCommand): ReadFieldSpec[] | undefined {
  const rawFields = action.parameters?.fields ?? (action as { fields?: unknown }).fields;
  if (rawFields === undefined) return undefined;
  const specs: ReadFieldSpec[] = [];
  if (Array.isArray(rawFields)) {
    for (const item of rawFields) {
      if (!item || typeof item !== "object" || Array.isArray(item)) continue;
      const record = item as Record<string, unknown>;
      const name = typeof record.name === "string" ? record.name.trim() : "";
      if (!name) continue;
      const targetRef = typeof record.target === "string" && record.target.trim().length > 0 ? record.target.trim() : undefined;
      const fallback = typeof record.fallback === "string" ? record.fallback : undefined;
      specs.push({
        name,
        ...(targetRef !== undefined ? { targetRef } : {}),
        ...(fallback !== undefined ? { fallback } : {})
      });
    }
    return specs.length > 0 ? specs : undefined;
  }
  if (typeof rawFields === "object" && rawFields !== null) {
    for (const [rawName, spec] of Object.entries(rawFields)) {
      const name = rawName.trim();
      if (!name) continue;
      if (typeof spec === "string" && spec.trim().length > 0) {
        specs.push({ name, targetRef: spec.trim() });
        continue;
      }
      if (spec && typeof spec === "object" && !Array.isArray(spec)) {
        const record = spec as Record<string, unknown>;
        const targetRef = typeof record.target === "string" && record.target.trim().length > 0 ? record.target.trim() : undefined;
        const fallback = typeof record.fallback === "string" ? record.fallback : undefined;
        specs.push({
          name,
          ...(targetRef !== undefined ? { targetRef } : {}),
          ...(fallback !== undefined ? { fallback } : {})
        });
      }
    }
    return specs.length > 0 ? specs : undefined;
  }
  return undefined;
}

function valueOrFallback(value: JsonValue, fallback: string | undefined): JsonValue {
  if (fallback === undefined) return value;
  if (value === null || value === undefined || value === "") return fallback;
  return value;
}

function multiFieldListDescriptor(fields: readonly ReadFieldSpec[], currentUrl: string | undefined): EnvironmentDataList {
  const key = `record:${fields.map((field) => field.name).sort().join(",")}`;
  const place = urlPlaceToken(currentUrl);
  return { key, ...(place !== undefined ? { place } : {}) };
}

function readCurrentPageUrl(): string | undefined {
  if (typeof location !== "undefined" && typeof location.href === "string" && location.href.length > 0) return location.href;
  if (typeof document !== "undefined" && typeof document.URL === "string" && document.URL.length > 0) return document.URL;
  return undefined;
}

function urlPlaceToken(rawUrl: string | undefined): string | undefined {
  if (!rawUrl || !URL.canParse(rawUrl)) return undefined;
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return undefined;
  const normalized = `${parsed.origin}${parsed.pathname}${parsed.search}`;
  const slugRaw = `${parsed.hostname}${parsed.pathname}${parsed.search}`
    .replace(/[^A-Za-z0-9_.~-]+/gu, "_")
    .replace(/^_+|_+$/gu, "");
  const hash = fnv64Hex(normalized);
  const candidate = slugRaw ? `${slugRaw}~${hash}` : `u~${hash}`;
  if (URL_PLACE_WIRE.test(candidate)) return `url=${candidate}`;
  return `url=u~${fnv64Hex(normalized)}${fnv64Hex(normalized, 0x100001b3, 0x9e3779b9)}`;
}

function fnv64Hex(input: string, seedHi = 0xcbf29ce4, seedLo = 0x84222325): string {
  let hi = seedHi;
  let lo = seedLo;
  for (let i = 0; i < input.length; i += 1) {
    const ch = input.charCodeAt(i);
    lo = Math.imul(lo ^ ch, 0x000001b3) >>> 0;
    hi = Math.imul(hi ^ (ch + i), 0x01000193) >>> 0;
  }
  return `${hi.toString(16).padStart(8, "0")}${lo.toString(16).padStart(8, "0")}`;
}

function declaredScalarColumns(req: JsonObject | undefined): EnvironmentDataColumn[] {
  const mode = typeof req?.mode === "string" ? req.mode : undefined;
  const attribute = mode === "attribute" && typeof req?.attribute === "string" && req.attribute.trim()
    ? environmentAttributeForRead(req.attribute)
    : undefined;
  return [{ key: "value", ...(attribute !== undefined ? { attribute } : {}) }];
}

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
