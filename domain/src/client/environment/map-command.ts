import type { ClientGatewayActionCommand } from "@fluxiq/client-gateway-websocket";
import type { JsonObject } from "fluxiq/core";
import type { WebAutomationDialogRequest, WebAutomationOptionSelector, WebAutomationScrollRequest, WebAutomationTabRequest } from "../../actions/types";
import { webAutomationUnresolvedSecretParameters, webAutomationUploadBindingPath } from "../bindings";
import { webAutomationUrlPath } from "../url-path";
import { WEB_AUTOMATION_FAILURE_CODES, webAutomationFailureRecord } from "../../runtime/failure";
import type { WebAutomationActionRejection } from "../gateway-mapping";
import { parseEnvironmentRef } from "./ref";
import {
  webAutomationEnvironmentActionName,
  type WebAutomationEnvironmentActionCommand,
  type WebAutomationEnvironmentActionName
} from "./types";

const TARGET_REQUIRED_ACTIONS: ReadonlySet<WebAutomationEnvironmentActionName> = new Set([
  "click", "hover", "type", "clear", "select", "check", "upload", "download"
]);

/**
 * Maps a `"web-automation.<action>"` gateway command onto the browser command
 * the extension executes, parsing `<frameId>:<token>` refs to route DOM actions
 * to the right frame and refusing malformed refs or unsupplied parameters
 * before acting (`effect: "unacted"`).
 */
export function mapWebAutomationEnvironmentActionCommand(
  command: Omit<ClientGatewayActionCommand, "lasting"> & { commandId: string }
): WebAutomationEnvironmentActionCommand | WebAutomationActionRejection {
  const actionName = webAutomationEnvironmentActionName(command.actionType);
  if (actionName === undefined) {
    return invalidParameter(command, "a declared web-automation action", `${command.actionType} is not declared`);
  }
  const parameters = command.parameters ?? {};
  const uploadPath = webAutomationUploadBindingPath(parameters.upload) ?? webAutomationUploadBindingPath(parameters.files);
  const unmet = [...webAutomationUnresolvedSecretParameters(parameters), ...(uploadPath !== undefined ? [{ parameter: "files", path: uploadPath }] : [])];
  if (unmet.length > 0) {
    return {
      commandId: command.commandId,
      status: "rejected",
      actionType: command.actionType,
      message: `Not dispatched: these parameters need values supplied at run time that this run did not supply: ${unmet.map((entry) => `${entry.parameter} (${entry.path})`).join(", ")}`,
      failure: {
        ...webAutomationFailureRecord(WEB_AUTOMATION_FAILURE_CODES.USER_INTERVENTION_REQUIRED, {
          expected: `values supplied at run time for ${unmet.map((entry) => entry.path).join(", ")}`,
          actual: "the run supplied none, so the action was not dispatched"
        }),
        effect: "unacted"
      }
    };
  }

  const refResolution = resolveCommandRef(actionName, command.target, parameters);
  if (!refResolution.ok) return invalidParameter(command, refResolution.expected, refResolution.actual);

  const tabResult = actionName === "tab" ? readTabRequest(parameters) : { ok: true as const, tab: undefined };
  if (!tabResult.ok) return invalidParameter(command, tabResult.expected, tabResult.actual);

  const dialogResult = actionName === "dialog" ? readDialogRequest(parameters) : { ok: true as const, dialog: undefined };
  if (!dialogResult.ok) return invalidParameter(command, dialogResult.expected, dialogResult.actual);

  const url = stringValue(parameters.url);
  const newTab = booleanValue(parameters.new_tab) ?? booleanValue(parameters.newTab);
  const option = actionName === "select" ? readSelectOption(parameters) : undefined;
  const scroll = actionName === "scroll" ? readScrollRequest(parameters) : undefined;
  const checked = actionName === "check" ? booleanValue(parameters.checked) : undefined;

  return compactObject({
    commandId: command.commandId,
    actionType: command.actionType as WebAutomationEnvironmentActionCommand["actionType"],
    target: refResolution.ref !== undefined ? { ref: refResolution.ref } : undefined,
    parameters,
    frameId: refResolution.frameId,
    url,
    newTab,
    text: anyStringValue(parameters.text),
    key: stringValue(parameters.key),
    checked,
    option,
    scroll,
    tab: tabResult.tab,
    dialog: dialogResult.dialog,
    timeoutMs: numberValue(command.timeoutMs ?? parameters.timeoutMs),
    ...(typeof command.humanness === "number" ? { humanness: command.humanness } : {}),
    ...(command.humannessMisclick === true ? { humannessMisclick: true as const } : {}),
    options: parameters
  }) as unknown as WebAutomationEnvironmentActionCommand;
}

type RefResolution =
  | { ok: true; ref?: string | undefined; frameId?: number | undefined }
  | { ok: false; expected: string; actual: string };

function resolveCommandRef(
  actionName: WebAutomationEnvironmentActionName,
  target: JsonObject | undefined,
  parameters: JsonObject
): RefResolution {
  const targetRef = target?.ref;
  if (actionName === "read_list") {
    const raw = parameters.list ?? targetRef;
    const parsed = parseEnvironmentRef(raw);
    if (!parsed) return { ok: false, expected: "a valid environment node ref for list", actual: "list ref was missing or malformed" };
    return { ok: true, ref: raw as string, frameId: parsed.frameId };
  }
  if (actionName === "next_page") {
    const rawList = parameters.list ?? targetRef;
    const parsedList = parseEnvironmentRef(rawList);
    if (!parsedList) return { ok: false, expected: "a valid environment node ref for list", actual: "list ref was missing or malformed" };
    if (parameters.control !== undefined) {
      const parsedControl = parseEnvironmentRef(parameters.control);
      if (!parsedControl) return { ok: false, expected: "a valid environment node ref for control", actual: "control ref was malformed" };
      return { ok: true, ref: parameters.control as string, frameId: parsedControl.frameId };
    }
    return { ok: true, ref: rawList as string, frameId: parsedList.frameId };
  }
  if (actionName === "read") {
    const raw = targetRef ?? parameters.target;
    if (raw !== undefined) {
      const parsed = parseEnvironmentRef(raw);
      if (!parsed) return { ok: false, expected: "a valid environment node ref for read", actual: "target ref was malformed" };
      return { ok: true, ref: raw as string, frameId: parsed.frameId };
    }
    if (parameters.fields === undefined) {
      return { ok: false, expected: "target ref or fields for read", actual: "target ref and fields were both missing" };
    }
    return resolveReadFieldsFrame(parameters.fields);
  }
  if (TARGET_REQUIRED_ACTIONS.has(actionName)) {
    const raw = targetRef ?? parameters.target;
    const parsed = parseEnvironmentRef(raw);
    if (!parsed) return { ok: false, expected: `a valid environment node ref for ${actionName}`, actual: "target ref was missing or malformed" };
    return { ok: true, ref: raw as string, frameId: parsed.frameId };
  }
  const optionalRaw = targetRef ?? parameters.target;
  if (optionalRaw === undefined) return { ok: true };
  const parsed = parseEnvironmentRef(optionalRaw);
  if (!parsed) return { ok: false, expected: `a valid environment node ref for ${actionName}`, actual: "target ref was malformed" };
  return { ok: true, ref: optionalRaw as string, frameId: parsed.frameId };
}

function resolveReadFieldsFrame(fields: unknown): RefResolution {
  const entries = Array.isArray(fields)
    ? fields
    : fields && typeof fields === "object"
      ? Object.entries(fields).map(([name, spec]) =>
        typeof spec === "string"
          ? { name, target: spec }
          : spec && typeof spec === "object" && !Array.isArray(spec)
            ? { name, ...(spec as Record<string, unknown>) }
            : null
      )
      : undefined;
  if (!entries || entries.length === 0) {
    return { ok: false, expected: "non-empty fields for read", actual: "read fields were empty or malformed" };
  }
  let frameId: number | undefined;
  for (const entry of entries) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
      return { ok: false, expected: "valid read field objects", actual: "read field entry was malformed" };
    }
    const record = entry as Record<string, unknown>;
    const name = typeof record.name === "string" ? record.name.trim() : "";
    if (!name) return { ok: false, expected: "non-empty read field name", actual: "read field name was missing" };
    if (record.target !== undefined) {
      const parsed = parseEnvironmentRef(record.target);
      if (!parsed) {
        return { ok: false, expected: `a valid environment node ref for read field ${name}`, actual: "field target ref was malformed" };
      }
      if (frameId === undefined) frameId = parsed.frameId;
    } else if (typeof record.fallback !== "string") {
      return { ok: false, expected: `target or fallback for read field ${name}`, actual: "field had neither target nor fallback" };
    }
  }
  return frameId === undefined ? { ok: true } : { ok: true, frameId };
}

function readTabRequest(parameters: JsonObject): { ok: true; tab: WebAutomationTabRequest } | { ok: false; expected: string; actual: string } {
  const operation = parameters.operation;
  const url = stringValue(parameters.url);
  if (operation === "open") {
    return { ok: true, tab: { operation: "open", ...(url !== undefined ? { url } : {}) } };
  }
  if (operation === "switch") {
    const path = webAutomationUrlPath(url);
    return {
      ok: true,
      tab: {
        operation: "switch",
        ...(path !== undefined ? { urlPath: path } : url !== undefined ? { urlPattern: url } : {})
      }
    };
  }
  if (operation === "close") return { ok: true, tab: { operation: "close" } };
  return { ok: false, expected: "tab operation open, switch, or close", actual: "operation was missing or invalid" };
}

function readDialogRequest(parameters: JsonObject): { ok: true; dialog: WebAutomationDialogRequest } | { ok: false; expected: string; actual: string } {
  const answer = parameters.answer;
  if (answer !== "accept" && answer !== "dismiss") {
    return { ok: false, expected: "dialog answer accept or dismiss", actual: "answer was missing or invalid" };
  }
  const promptText = anyStringValue(parameters.text);
  return { ok: true, dialog: { response: answer, ...(promptText !== undefined ? { promptText } : {}) } };
}

function readSelectOption(parameters: JsonObject): WebAutomationOptionSelector | undefined {
  const label = stringValue(parameters.option);
  return label !== undefined ? { by: "label", label } : undefined;
}

function readScrollRequest(parameters: JsonObject): WebAutomationScrollRequest | undefined {
  if (parameters.direction === "into_view") return { mode: "toElement" };
  return undefined;
}

function invalidParameter(
  command: { commandId: string; actionType: string },
  expected: string,
  actual: string
): WebAutomationActionRejection {
  return {
    commandId: command.commandId,
    status: "rejected",
    actionType: command.actionType,
    message: `Not dispatched: ${command.actionType} requires ${expected}; ${actual}.`,
    failure: {
      ...webAutomationFailureRecord(WEB_AUTOMATION_FAILURE_CODES.INVALID_PARAMETER, { expected, actual }),
      effect: "unacted"
    }
  };
}

function anyStringValue(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

function stringValue(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function booleanValue(value: unknown): boolean | undefined {
  return typeof value === "boolean" ? value : undefined;
}

function numberValue(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function compactObject(value: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(value).filter(([, entry]) => entry !== undefined));
}
