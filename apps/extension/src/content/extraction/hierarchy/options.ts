import type { AutomationStudioDatasetCaptureBegin, AutomationStudioDatasetCaptureWriter } from "fluxiq/automation";
import type { WebHierarchyPrivacyMask } from "./privacy-mask";

export type WebHierarchyCaptureOptions = {
  roots: readonly Element[];
  writer: AutomationStudioDatasetCaptureWriter;
  begin: AutomationStudioDatasetCaptureBegin;
  provenance: { readId: string; sourceId: string; capturedAt: number };
  privacyMasks?: readonly WebHierarchyPrivacyMask[];
  /** Transport work unit only; never a record, field or total-capture limit. */
  chunkBytes?: number;
};
