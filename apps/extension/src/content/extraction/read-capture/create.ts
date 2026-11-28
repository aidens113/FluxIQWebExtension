import type { AutomationStudioDatasetCaptureWriter } from "fluxiq/automation";
import { captureWebElementHierarchy, watchWebHierarchySource } from "../hierarchy";
import { captureWebRecords } from "../records-capture";
import type { WebReadCapture } from "./port";

/** Bind both producers to server-issued ownership and one command's provenance. */
export function createWebReadCapture(access: { writer: AutomationStudioDatasetCaptureWriter; begin: { datasetId: string; sourceKey: string; mediaType: "application/json" }; provenance: { readId: string; sourceId: string; capturedAt: number }; chunkBytes: number }): WebReadCapture {
  let occurrence = 0;
  return {
    watch: watchWebHierarchySource,
    hierarchy: (roots, privacyMasks) => captureWebElementHierarchy({ roots, writer: access.writer, begin: { ...access.begin, schemaKey: "web.hierarchy.v1" }, provenance: { ...access.provenance, readId: `${access.provenance.readId}:${occurrence++}` }, chunkBytes: access.chunkBytes, ...(privacyMasks === undefined ? {} : { privacyMasks }) }),
    records: (records, check, issues) => captureWebRecords({ records, writer: access.writer, begin: { ...access.begin, schemaKey: "web.records.v1" }, check, chunkBytes: access.chunkBytes, ...(issues === undefined ? {} : { issues }) })
  };
}
