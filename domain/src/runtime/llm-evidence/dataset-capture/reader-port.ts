import type { AutomationStudioDatasetCaptureDataValue, AutomationStudioDatasetCaptureReceipt, AutomationStudioDatasetCaptureRef } from "fluxiq/automation";

/** Trusted host capability; complete records never enter the serialized evidence result. */
export type WebLlmDatasetCaptureReadPort = (input: { projectId: string; recordsCapture: AutomationStudioDatasetCaptureRef; datasetCaptures: AutomationStudioDatasetCaptureReceipt[]; signal?: AbortSignal }) => Promise<AutomationStudioDatasetCaptureDataValue>;
