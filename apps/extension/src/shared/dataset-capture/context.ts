import type { ClientGatewayDatasetCaptureGrant, ClientGatewayDatasetCaptureRequest } from "@fluxiq/contracts/client-gateway";

export const CONTENT_DATASET_CAPTURE = "fluxiq.datasetCapture";
/** Private dispatch context, carried beside the action only to its addressed content instance. */
export type ContentDatasetCaptureContext = { grant: ClientGatewayDatasetCaptureGrant; token: string };
export type ContentDatasetCaptureMessage = { type: typeof CONTENT_DATASET_CAPTURE; token: string; request: ClientGatewayDatasetCaptureRequest };
