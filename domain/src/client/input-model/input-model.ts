import type { JsonObject } from "fluxiq/core";
import { webAutomationExtractListRequestValue, webAutomationRecordedExtraction } from "../../actions/extraction";
import type { WebAutomationActionType } from "../../actions/types";
import { WEB_AUTOMATION_EVENTS, type WebAutomationEventType } from "../../constants";
import { webAutomationSecretBindingPath, webAutomationUploadBindingPath } from "../bindings";
import { recordedOutputPayload } from "./payloads";

export const WEB_AUTOMATION_INPUT_IDS = {
  browserState: "web.browser.state",
  recordingEvidence: "web.recording.evidence",
  navigationRequested: "web.user.navigation_requested",
  elementClicked: "web.user.element_clicked",
  textEntered: "web.user.text_entered",
  fieldCleared: "web.user.field_cleared",
  optionSelected: "web.user.option_selected",
  checkboxToggled: "web.user.checkbox_toggled",
  keyPressed: "web.user.key_pressed",
  pageScrolled: "web.user.page_scrolled",
  filesChosen: "web.user.files_chosen",
  tabSwitched: "web.user.tab_switched",
  tabClosed: "web.user.tab_closed",
  dataExtractionDefined: "web.user.data_extraction_defined"
} as const;

export type WebAutomationInputId = typeof WEB_AUTOMATION_INPUT_IDS[keyof typeof WEB_AUTOMATION_INPUT_IDS];

export type WebAutomationRecordedInputPayload = {
  kind: string;
  url: string;
  title: string;
  sequence: number;
  element?: JsonObject;
  inputValue?: string;
  key?: string;
  scroll?: JsonObject;
  tab?: JsonObject;
  extraction?: JsonObject;
  metadata?: JsonObject;
};

export type WebAutomationRecordedAction = {
  inputId: WebAutomationInputId;
  outputId: WebAutomationActionType;
  parameters: JsonObject;
};

export function webAutomationEventTypeForClientKind(kind: string): WebAutomationEventType {
  if (kind === "content.ready") return WEB_AUTOMATION_EVENTS.clientReady;
  if (kind === "browser.tab") return WEB_AUTOMATION_EVENTS.tabStateChanged;
  if (kind === "browser.navigation") return WEB_AUTOMATION_EVENTS.pageNavigated;
  if (kind === "dom.click") return WEB_AUTOMATION_EVENTS.elementClicked;
  if (kind === "dom.input") return WEB_AUTOMATION_EVENTS.elementInputChanged;
  if (kind === "dom.change") return WEB_AUTOMATION_EVENTS.elementChanged;
  if (kind === "dom.submit") return WEB_AUTOMATION_EVENTS.formSubmitted;
  if (kind === "dom.focus") return WEB_AUTOMATION_EVENTS.elementFocused;
  if (kind === "dom.blur") return WEB_AUTOMATION_EVENTS.elementBlurred;
  if (kind === "dom.keydown") return WEB_AUTOMATION_EVENTS.keyboardPressed;
  if (kind === "dom.wheel") return WEB_AUTOMATION_EVENTS.mouseWheel;
  if (kind === "dom.scroll") return WEB_AUTOMATION_EVENTS.scrollChanged;
  if (kind === "dom.mutation") return WEB_AUTOMATION_EVENTS.domMutated;
  if (kind === "dom.snapshot") return WEB_AUTOMATION_EVENTS.snapshotCaptured;
  if (kind === "data.extract") return WEB_AUTOMATION_EVENTS.dataExtractionDefined;
  if (kind === "action.result") return WEB_AUTOMATION_EVENTS.actionExecuted;
  return WEB_AUTOMATION_EVENTS.clientError;
}

export function webAutomationRecordedAction(eventType: string, payload: JsonObject, metadata: JsonObject = {}): WebAutomationRecordedAction | undefined {
  const inputId = recordedActionInputId(eventType, payload, metadata);
  if (inputId === undefined) return undefined;
  const outputId = OUTPUT_FOR_ACTION_INPUT.get(inputId);
  if (outputId === undefined) return undefined;
  const parameters = recordedOutputPayload(outputId, payload);
  return hasExecutableParameters(outputId, parameters) ? { inputId, outputId, parameters } : undefined;
}

export function webAutomationInputIdForRecordedEvent(payload: WebAutomationRecordedInputPayload): WebAutomationInputId | undefined {
  return webAutomationRecordedAction(webAutomationEventTypeForClientKind(payload.kind), payload, payload.metadata)?.inputId;
}

const OUTPUT_FOR_ACTION_INPUT = new Map<WebAutomationInputId, WebAutomationActionType>([
  [WEB_AUTOMATION_INPUT_IDS.navigationRequested, "web.browser.navigate"],
  [WEB_AUTOMATION_INPUT_IDS.elementClicked, "web.dom.click"],
  [WEB_AUTOMATION_INPUT_IDS.textEntered, "web.dom.type"],
  [WEB_AUTOMATION_INPUT_IDS.fieldCleared, "web.dom.clear"],
  [WEB_AUTOMATION_INPUT_IDS.optionSelected, "web.dom.select"],
  [WEB_AUTOMATION_INPUT_IDS.checkboxToggled, "web.dom.check"],
  [WEB_AUTOMATION_INPUT_IDS.keyPressed, "web.dom.keypress"],
  [WEB_AUTOMATION_INPUT_IDS.pageScrolled, "web.dom.scroll"],
  [WEB_AUTOMATION_INPUT_IDS.filesChosen, "web.dom.upload"],
  [WEB_AUTOMATION_INPUT_IDS.tabSwitched, "web.browser.tab"],
  [WEB_AUTOMATION_INPUT_IDS.tabClosed, "web.browser.tab"],
  [WEB_AUTOMATION_INPUT_IDS.dataExtractionDefined, "web.dom.extract_list"]
]);

const REQUIRED_BY_OUTPUT: Readonly<Partial<Record<WebAutomationActionType, readonly string[]>>> = {
  "web.browser.navigate": ["url"],
  "web.dom.click": ["selector"],
  "web.dom.type": ["selector", "text"],
  "web.dom.clear": ["selector"],
  "web.dom.hover": ["selector"],
  "web.dom.select": ["selector"],
  "web.dom.wait_for_selector": ["selector"],
  "web.dom.wait_for_text": ["text"],
  "web.dom.extract": ["selector"],
  "web.dom.extract_hierarchy": ["selector"],
  "web.dom.check": ["selector"],
  "web.dom.assert": ["assert"],
  "web.dom.extract_list": ["extractList"],
  "web.dom.next_page": ["nextPage"],
  "web.dom.upload": ["selector", "upload"],
  "web.dom.dialog": ["dialog"],
  "web.browser.tab": ["tab"]
};

const RECORDING_START_REASON = "recording_start";
const SELECT_VALUE_CHANGE_KEYS = new Set(["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Home", "End", "PageUp", "PageDown"]);

function recordedActionInputId(eventType: string, payload: JsonObject, metadata: JsonObject): WebAutomationInputId | undefined {
  switch (eventType) {
    case WEB_AUTOMATION_EVENTS.pageNavigated:
      return metadata.transition === "typed" && metadata.reason !== RECORDING_START_REASON
        ? WEB_AUTOMATION_INPUT_IDS.navigationRequested
        : undefined;
    case WEB_AUTOMATION_EVENTS.elementClicked:
      return WEB_AUTOMATION_INPUT_IDS.elementClicked;
    case WEB_AUTOMATION_EVENTS.keyboardPressed:
      return isSelectValueChangeKeyPress(payload) ? undefined : WEB_AUTOMATION_INPUT_IDS.keyPressed;
    case WEB_AUTOMATION_EVENTS.scrollChanged:
      return WEB_AUTOMATION_INPUT_IDS.pageScrolled;
    case WEB_AUTOMATION_EVENTS.tabStateChanged:
      return recordedTabInputId(payload);
    case WEB_AUTOMATION_EVENTS.dataExtractionDefined: {
      const definition = webAutomationRecordedExtraction(payload.extraction);
      return definition?.form === "list" ? WEB_AUTOMATION_INPUT_IDS.dataExtractionDefined : undefined;
    }
    case WEB_AUTOMATION_EVENTS.elementInputChanged:
    case WEB_AUTOMATION_EVENTS.elementChanged: {
      const element = objectValue(payload.element);
      if (stringValue(element?.inputType)?.toLowerCase() === "file") return payload.inputValue === "" || element?.hasValue === false ? undefined : WEB_AUTOMATION_INPUT_IDS.filesChosen;
      if (stringValue(element?.tagName)?.toLowerCase() === "select") return WEB_AUTOMATION_INPUT_IDS.optionSelected;
      if (isCheckableElement(element)) return WEB_AUTOMATION_INPUT_IDS.checkboxToggled;
      return payload.inputValue === "" ? WEB_AUTOMATION_INPUT_IDS.fieldCleared : WEB_AUTOMATION_INPUT_IDS.textEntered;
    }
    default:
      return undefined;
  }
}

function isCheckableElement(element: JsonObject | undefined): boolean {
  const inputType = stringValue(element?.inputType)?.toLowerCase();
  if (inputType === "checkbox" || inputType === "radio") return true;
  const role = stringValue(element?.role)?.toLowerCase();
  return role === "checkbox" || role === "radio" || role === "switch";
}

function isSelectValueChangeKeyPress(payload: JsonObject): boolean {
  const element = objectValue(payload.element);
  if (stringValue(element?.tagName)?.toLowerCase() !== "select") return false;
  const key = stringValue(payload.key);
  if (key === undefined) return false;
  return SELECT_VALUE_CHANGE_KEYS.has(key) || [...key].length === 1;
}

function hasExecutableParameters(outputId: WebAutomationActionType, parameters: JsonObject): boolean {
  const required = REQUIRED_BY_OUTPUT[outputId] ?? [];
  if (!required.every((key) => isExecutableRequiredParameter(key, parameters[key]))) return false;
  if (outputId === "web.dom.keypress") return isNonEmptyString(parameters.key);
  if (outputId === "web.dom.scroll") return typeof parameters.x === "number" || typeof parameters.y === "number";
  if (outputId === "web.dom.check") return typeof parameters.checked === "boolean";
  return true;
}

function isExecutableRequiredParameter(key: string, value: unknown): boolean {
  if (key === "upload") return webAutomationUploadBindingPath(value) !== undefined;
  if (key === "extractList") return webAutomationExtractListRequestValue(value) !== undefined;
  if (key === "tab") {
    const tab = objectValue(value);
    return tab?.operation === "close" || (tab?.operation === "switch" && isNonEmptyString(tab.urlPath));
  }
  return isNonEmptyString(value) || webAutomationSecretBindingPath(value) !== undefined;
}

function recordedTabInputId(payload: JsonObject): WebAutomationInputId | undefined {
  const operation = objectValue(payload.tab)?.operation;
  if (operation === "switch") return WEB_AUTOMATION_INPUT_IDS.tabSwitched;
  if (operation === "close") return WEB_AUTOMATION_INPUT_IDS.tabClosed;
  return undefined;
}

function isNonEmptyString(value: unknown): boolean {
  return typeof value === "string" && value.length > 0;
}

function objectValue(value: unknown): JsonObject | undefined {
  return value && typeof value === "object" && !Array.isArray(value) ? value as JsonObject : undefined;
}

function stringValue(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}
