import type { WebHierarchyCaptureOptions } from "../index";
import type { CaptureWriter } from "./writer";

export function captureOptions(roots: readonly Element[], writer: CaptureWriter): WebHierarchyCaptureOptions {
  return { roots, writer, begin: { datasetId: "dataset.fixture", sourceKey: "source.fixture", schemaKey: "web.hierarchy.v1", mediaType: "application/json" }, provenance: { readId: "read.fixture", sourceId: "source.fixture", capturedAt: 1_000 }, chunkBytes: 1_024 };
}
