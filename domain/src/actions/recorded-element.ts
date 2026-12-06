import type { JsonObject } from "fluxiq/core";
import type { WebAutomationElementContext, WebAutomationElementFingerprint } from "./types";

/**
 * Normalizes a recorded element descriptor into `WebAutomationElementFingerprint`
 * without pulling in deleted legacy output-node or scoring layers.
 */
export function webAutomationRecordedElement(value: unknown): WebAutomationElementFingerprint | undefined {
  const element = objectValue(value);
  if (!element) return undefined;
  const attributes = elementAttributes(element.attributes);
  const testId = elementTestId(element, attributes);
  const accessibleName = stringValue(element.accessibleName) ?? stringValue(attributes?.["aria-label"]);
  const context = elementContext(element.context);
  const classNames = Array.isArray(element.classNames)
    ? element.classNames.filter((item): item is string => typeof item === "string")
    : undefined;
  const normalized = compact({
    selector: stringValue(element.selector),
    xpath: stringValue(element.xpath),
    id: stringValue(element.id),
    classNames,
    visibleText: stringValue(element.visibleText),
    tagName: stringValue(element.tagName),
    text: stringValue(element.text),
    value: stringValue(element.value),
    role: stringValue(element.role),
    implicitRole: stringValue(element.implicitRole),
    drawing: stringValue(element.drawing),
    name: stringValue(element.name),
    href: stringValue(element.href),
    inputType: stringValue(element.inputType),
    checked: booleanValue(element.checked),
    testId,
    accessibleName,
    label: stringValue(element.label),
    attributes,
    context,
    readsWords: booleanValue(element.readsWords) === true ? true : undefined
  }) as WebAutomationElementFingerprint;
  return Object.keys(normalized).length > 0 ? normalized : undefined;
}

function elementContext(value: unknown): WebAutomationElementContext | undefined {
  const context = objectValue(value);
  if (!context) return undefined;
  const fields = compact({
    formId: stringValue(context.formId),
    formName: stringValue(context.formName),
    formAction: stringValue(context.formAction),
    fieldsetLegend: stringValue(context.fieldsetLegend),
    landmark: stringValue(context.landmark),
    landmarkName: stringValue(context.landmarkName),
    dialog: stringValue(context.dialog),
    heading: stringValue(context.heading),
    listPosition: listPosition(context.listPosition),
    tablePosition: tablePosition(context.tablePosition),
    record: elementRecord(context.record),
    shadowHosts: shadowHosts(context.shadowHosts)
  });
  return Object.keys(fields).length > 0 ? fields as WebAutomationElementContext : undefined;
}

function listPosition(value: unknown): WebAutomationElementContext["listPosition"] {
  const position = objectValue(value);
  const index = numberValue(position?.index);
  const total = numberValue(position?.total);
  return index === undefined || total === undefined ? undefined : { index, total };
}

function elementRecord(value: unknown): WebAutomationElementContext["record"] {
  const record = objectValue(value);
  if (!record) return undefined;
  const values = Array.isArray(record.values)
    ? [...new Set(record.values.filter((item): item is string => typeof item === "string").map((item) => item.replace(/\s+/gu, " ").trim()).filter(Boolean))]
    : undefined;
  const fields = compact({
    keyAttribute: stringValue(record.keyAttribute),
    key: stringValue(record.key),
    text: stringValue(record.text),
    values: values && values.length > 0 ? values : undefined
  });
  return Object.keys(fields).length > 0 ? fields as NonNullable<WebAutomationElementContext["record"]> : undefined;
}

function shadowHosts(value: unknown): string[] | undefined {
  if (!Array.isArray(value) || value.length === 0) return undefined;
  const hosts = value.filter((item): item is string => typeof item === "string" && item.trim() !== "");
  return hosts.length === value.length ? hosts : undefined;
}

function tablePosition(value: unknown): WebAutomationElementContext["tablePosition"] {
  const position = objectValue(value);
  const row = numberValue(position?.row);
  const column = numberValue(position?.column);
  if (row === undefined || column === undefined) return undefined;
  const columnHeader = stringValue(position?.columnHeader);
  return columnHeader === undefined ? { row, column } : { row, column, columnHeader };
}

function elementAttributes(value: unknown): Record<string, string> | undefined {
  const attributes = objectValue(value);
  if (!attributes) return undefined;
  const strings: Record<string, string> = {};
  for (const [name, item] of Object.entries(attributes)) {
    if (typeof item === "string") strings[name] = item;
  }
  return strings;
}

function elementTestId(element: JsonObject, attributes: Record<string, string> | undefined): string | undefined {
  return stringValue(element.testId)
    ?? stringValue(attributes?.["data-testid"])
    ?? stringValue(attributes?.["data-test"])
    ?? stringValue(attributes?.["data-cy"]);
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

function booleanValue(value: unknown): boolean | undefined {
  return typeof value === "boolean" ? value : undefined;
}
