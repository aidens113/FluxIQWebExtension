// Test support for the adapter's read tests. Every read is dispatched with a complete private capture
// required (`ed147b910`): the client answers with the capture's receipts, and the domain reads the rows
// back through the project's capture reader inside a trusted build scope. A fake client that answers a
// read with an inline `extracted` value no longer produces a result, so these tests answer as a client does.

import { runWithAutomationStudioEvidenceBuildScope } from "fluxiq/automation";
import type { AutomationStudioDatasetCaptureReader } from "fluxiq/automation";
import type { JsonObject } from "fluxiq/core";
import { captureFixture } from "../llm-evidence/node-run/tests/capture-fixture";

/** What a client sends for a complete capture of `rows`, and the reader the project holds for it. */
export function completeCapture(rows: JsonObject[], kind: "scalar" | "list" = "list"): { payload: JsonObject; reader: AutomationStudioDatasetCaptureReader } {
  const fixture = captureFixture(rows);
  if (kind === "scalar") fixture.payload.readPreview = { kind: "read_sample", countKind: "scalar_values", totalCount: rows.length, sampledCount: 0, omittedCount: rows.length, values: [] };
  return { payload: fixture.payload, reader: fixture.reader };
}

/** The `programs.automationStudio` slice a fake FluxIQ needs so the dispatch can read a capture back. */
export function captureReaderPrograms(reader: AutomationStudioDatasetCaptureReader): { runDatasets: { datasetCaptureReader: () => AutomationStudioDatasetCaptureReader } } {
  return { runDatasets: { datasetCaptureReader: () => reader } };
}

/** Run `run` inside the trusted scope that names the project a capture belongs to. */
export async function inBuildScope<T>(run: () => T | Promise<T>): Promise<T> {
  return await runWithAutomationStudioEvidenceBuildScope({ projectId: "project", flowId: "flow", buildId: "build" }, async () => await run());
}
