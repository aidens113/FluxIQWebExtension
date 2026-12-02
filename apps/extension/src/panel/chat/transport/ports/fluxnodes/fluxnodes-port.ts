import { fluxNodeRunPortOverSdk, type FluxNodeRunPort } from "@fluxiq/ui-components";
import type { PanelStore } from "../../../../state";
import { sdkClientOverMessages } from "./sdk-client-over-messages";

/**
 * The chat's FluxNode port (`ChatTransport.fluxNodes`): the chat wrapper's `fluxNodeRunPortOverSdk` over the SDK
 * client, which the background holds with the paired-client credential. Starting, following, answering, Stop, Take
 * over, Hand back and reading a run are every one a FluxNode call; the wrapper owns what the chat does with them.
 */
export function fluxNodesPort(request: PanelStore["request"]): FluxNodeRunPort {
  return fluxNodeRunPortOverSdk(sdkClientOverMessages(request));
}
