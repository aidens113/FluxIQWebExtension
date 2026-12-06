import type { JsonObject } from "fluxiq/core";
import type { WebAutomationActionCommand } from "../../actions/types";
import { WEB_AUTOMATION_DOMAIN_ID } from "../../constants";
import { WEB_ENVIRONMENT_ACTION_NAMES, type WebEnvironmentActionName } from "../../environment/action-names";

/** The state input id Core's `registerEnvironment(fluxiq, webEnvironment)` reads views from. */
export const WEB_AUTOMATION_ENVIRONMENT_VIEW_INPUT_ID = `${WEB_AUTOMATION_DOMAIN_ID}.view` as const;

export type WebAutomationEnvironmentActionName = WebEnvironmentActionName;

export type WebAutomationEnvironmentActionType = `${typeof WEB_AUTOMATION_DOMAIN_ID}.${WebAutomationEnvironmentActionName}`;

export const WEB_AUTOMATION_ENVIRONMENT_ACTION_TYPES: readonly WebAutomationEnvironmentActionType[] = Object.freeze(
  WEB_ENVIRONMENT_ACTION_NAMES.map(
    (name): WebAutomationEnvironmentActionType => `${WEB_AUTOMATION_DOMAIN_ID}.${name}`
  )
);

const ENVIRONMENT_ACTION_PREFIX = `${WEB_AUTOMATION_DOMAIN_ID}.`;
const ENVIRONMENT_ACTION_SET: ReadonlySet<string> = new Set(WEB_AUTOMATION_ENVIRONMENT_ACTION_TYPES);

/** A mapped `"web-automation.<action>"` command carrying the client's ref target and raw parameters. */
export type WebAutomationEnvironmentActionCommand = Omit<WebAutomationActionCommand, "actionType"> & {
  actionType: WebAutomationEnvironmentActionType;
  target?: { ref?: string | undefined } | undefined;
  parameters?: JsonObject | undefined;
};

export function isWebAutomationEnvironmentActionType(value: string): value is WebAutomationEnvironmentActionType {
  return ENVIRONMENT_ACTION_SET.has(value);
}

export function webAutomationEnvironmentActionName(value: string): WebAutomationEnvironmentActionName | undefined {
  if (!isWebAutomationEnvironmentActionType(value)) return undefined;
  return value.slice(ENVIRONMENT_ACTION_PREFIX.length) as WebAutomationEnvironmentActionName;
}
