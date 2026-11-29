import type { AutomationStudioDatasetCaptureReceipt } from "fluxiq/automation";
import type { JsonObject } from "../../types";
import type { WebHierarchyPrivacyMask, WebHierarchySourceWatch } from "../hierarchy";
import type { CaptureSourceCheck } from "../capture-stream";

/** Available only for the outer trusted browser command, never selected by action parameters. */
export type WebReadCapture = {
  watch(roots: readonly Element[], masks?: readonly WebHierarchyPrivacyMask[]): WebHierarchySourceWatch;
  hierarchy(roots: readonly Element[], masks?: readonly WebHierarchyPrivacyMask[]): Promise<AutomationStudioDatasetCaptureReceipt>;
  records(rows: Iterable<JsonObject>, check: CaptureSourceCheck, issues?: readonly string[]): Promise<AutomationStudioDatasetCaptureReceipt>;
};
