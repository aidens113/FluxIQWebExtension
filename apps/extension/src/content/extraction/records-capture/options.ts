import type { AutomationStudioDatasetCaptureWriter } from "fluxiq/automation";
import type { JsonObject } from "../../types";
import type { CaptureSourceCheck } from "../capture-stream";

export type WebRecordsCaptureOptions = {
  records: Iterable<JsonObject>;
  writer: AutomationStudioDatasetCaptureWriter;
  begin: { datasetId: string; sourceKey: string; schemaKey: "web.records.v1"; mediaType: "application/json" };
  check: CaptureSourceCheck;
  chunkBytes: number;
  issues?: readonly string[];
};
