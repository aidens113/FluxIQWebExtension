import type { ClientGatewayCapability } from "@fluxiq/client-gateway-websocket";
import { WEB_AUTOMATION_DOMAIN_ID } from "../constants";
import { webEnvironment } from "../environment";
import { WEB_AUTOMATION_ENVIRONMENT_ACTION_TYPES } from "./environment";

export const WEB_AUTOMATION_ENVIRONMENT_ACTIONS_CAPABILITY_ID = `${WEB_AUTOMATION_DOMAIN_ID}.actions` as const;

const actionsCapability: ClientGatewayCapability = {
  id: WEB_AUTOMATION_ENVIRONMENT_ACTIONS_CAPABILITY_ID,
  kind: "action",
  actionTypes: [...WEB_AUTOMATION_ENVIRONMENT_ACTION_TYPES],
  metadata: {
    domainId: WEB_AUTOMATION_DOMAIN_ID,
    environment: webEnvironment.id,
    runtime: webEnvironment.runtime,
    answersReconcile: true
  }
};

export const WEB_AUTOMATION_ENVIRONMENT_ACTIONS_CAPABILITY: ClientGatewayCapability = Object.freeze(actionsCapability);

export const webAutomationClientCapabilities: ClientGatewayCapability[] = [
  WEB_AUTOMATION_ENVIRONMENT_ACTIONS_CAPABILITY
];
