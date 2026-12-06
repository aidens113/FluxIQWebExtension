import type { ClientGatewayStateUpdate } from "@fluxiq/client-gateway-websocket";
import { environmentViewWithoutSecrets, type EnvironmentView } from "@fluxiq/contracts/environment-nodes";
import type { JsonObject } from "fluxiq/core";
import { WEB_AUTOMATION_DOMAIN_ID } from "../../constants";
import { WEB_AUTOMATION_ENVIRONMENT_VIEW_INPUT_ID } from "./types";

/**
 * Builds the `client.state_update` payload Core's `registerEnvironment(fluxiq, webEnvironment)`
 * expects, stripping secret attribute values before the view leaves the browser.
 */
export function createWebAutomationEnvironmentViewUpdate(view: EnvironmentView): ClientGatewayStateUpdate {
  return {
    state: { view: environmentViewWithoutSecrets(view) as unknown as JsonObject },
    metadata: {
      domainId: WEB_AUTOMATION_DOMAIN_ID,
      inputId: WEB_AUTOMATION_ENVIRONMENT_VIEW_INPUT_ID
    }
  };
}
