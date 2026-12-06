import type { JsonObject, JsonValue } from "fluxiq/core";
import { webAutomationRecordedExtraction } from "../../actions/extraction";
import { webAutomationRecordedElement } from "../../actions/recorded-element";
import { isSensitiveElementDescriptor } from "../../sensitivity";
import { webAutomationRecordedElementKey, webAutomationSecretBinding, webAutomationUploadBinding } from "../bindings";
import { webAutomationUrlPath } from "../url-path";

export function recordedOutputPayload(outputId: string, payload: JsonObject): JsonObject {
  return withRecordedFrame(outputId, payload, recordedParameters(outputId, payload));
}

function withRecordedFrame(outputId: string, payload: JsonObject, parameters: JsonObject): JsonObject {
  const browserFrameId = frameIdValue(payload.browserFrameId);
  if (browserFrameId === undefined || !outputId.startsWith("web.dom.")) return parameters;
  if (Object.keys(parameters).length === 0) return parameters;
  const browserFrameUrlPath = browserFrameId > 0 ? httpUrlPath(payload.url) : undefined;
  return { ...parameters, browserFrameId, ...(browserFrameUrlPath !== undefined ? { browserFrameUrlPath } : {}) };
}

function frameIdValue(value: unknown): number | undefined {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : undefined;
}

function httpUrlPath(value: unknown): string | undefined {
  if (typeof value !== "string" || !URL.canParse(value)) return undefined;
  const url = new URL(value);
  return url.protocol === "http:" || url.protocol === "https:" ? url.pathname : undefined;
}

function recordedParameters(outputId: string, payload: JsonObject): JsonObject {
  const element = webAutomationRecordedElement(payload.element);
  const selector = stringValue(element?.selector);
  const visualTarget = objectValue(payload.visualTarget);
  const target = compact({ ...(element ? { element } : {}), ...(visualTarget ? { visualTarget } : {}) });
  const hasTarget = Object.keys(target).length > 0;
  if (outputId === "web.browser.navigate") return compact({ url: stringValue(payload.url) });
  if (outputId === "web.dom.click" || outputId === "web.dom.clear" || outputId === "web.dom.hover") return compact({ selector, ...(hasTarget ? target : {}) });
  if (outputId === "web.dom.type") return compact({ selector, text: recordedTypedText(payload), ...(hasTarget ? target : {}) });
  if (outputId === "web.dom.select") return compact({ selector, value: stringValue(payload.inputValue) ?? "", ...(hasTarget ? target : {}) });
  if (outputId === "web.dom.keypress") return compact({ selector, key: stringValue(payload.key) ?? "", ...(hasTarget ? target : {}) });
  if (outputId === "web.dom.scroll") {
    const scroll = objectValue(payload.scroll);
    return compact({ x: numberValue(scroll?.x), y: numberValue(scroll?.y) });
  }
  if (outputId === "web.dom.check") {
    const checked = recordedCheckedState(payload);
    return compact({ selector, checked, ...(hasTarget ? target : {}) });
  }
  if (outputId === "web.dom.wait_for_selector") return compact({ selector, ...(hasTarget ? target : {}) });
  if (outputId === "web.dom.wait_for_text") return compact({ text: stringValue(payload.inputValue) ?? stringValue(payload.title) });
  if (outputId === "web.dom.extract") {
    const definition = webAutomationRecordedExtraction(payload.extraction);
    const read = definition?.form === "value" ? definition.read as unknown as JsonValue : undefined;
    return compact({ selector, ...(hasTarget ? target : {}), ...(read !== undefined ? { extract: read } : {}) });
  }
  if (outputId === "web.dom.extract_list") {
    const definition = webAutomationRecordedExtraction(payload.extraction);
    return definition?.form === "list" ? { extractList: definition.request as unknown as JsonValue } : {};
  }
  if (outputId === "web.dom.upload") return recordedUploadParameters(payload, selector, target);
  if (outputId === "web.browser.tab") return recordedTabParameters(payload);
  return {};
}

function recordedUploadParameters(payload: JsonObject, selector: string | undefined, target: JsonObject): JsonObject {
  const key = webAutomationRecordedElementKey(payload);
  if (key === undefined) return {};
  const element = objectValue(target.element);
  const fileTarget = element === undefined ? target : { ...target, element: Object.fromEntries(Object.entries(element).filter(([name]) => name !== "value")) as JsonObject };
  return compact({ selector, upload: webAutomationUploadBinding(key), ...fileTarget });
}

function recordedTabParameters(payload: JsonObject): JsonObject {
  const tab = objectValue(payload.tab);
  if (tab?.operation === "close") return { tab: { operation: "close" } };
  if (tab?.operation !== "switch") return {};
  const urlPath = webAutomationUrlPath(tab.urlPath);
  return { tab: { operation: "switch", ...(urlPath !== undefined ? { urlPath } : {}) } };
}

function recordedTypedText(payload: JsonObject): JsonValue {
  const recorded = stringValue(payload.inputValue);
  if (recorded !== undefined) return recorded;
  if (!isSensitiveElementDescriptor(payload.element)) return "";
  const key = webAutomationRecordedElementKey(payload);
  return key === undefined ? "" : webAutomationSecretBinding(key);
}

function recordedCheckedState(payload: JsonObject): boolean | undefined {
  const element = objectValue(payload.element);
  if (!element) return undefined;
  if (typeof element.checked === "boolean") return element.checked;
  const ariaChecked = stringValue(objectValue(element.attributes)?.["aria-checked"]);
  if (ariaChecked === "true") return true;
  if (ariaChecked === "false") return false;
  return stringValue(element.inputType)?.toLowerCase() === "radio" || stringValue(element.role)?.toLowerCase() === "radio"
    ? true
    : undefined;
}

function compact(value: Record<string, unknown>): JsonObject {
  return Object.fromEntries(Object.entries(value).filter(([, item]) => item !== undefined)) as JsonObject;
}

function objectValue(value: unknown): JsonObject | undefined {
  return value && typeof value === "object" && !Array.isArray(value) ? value as JsonObject : undefined;
}

function stringValue(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

function numberValue(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}
