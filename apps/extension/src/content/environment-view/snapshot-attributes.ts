import type { EnvironmentNodeAttributeMap } from "@fluxiq/contracts/environment-nodes";
import { sanitizeDescriptorAttribute } from "../descriptor-attributes";
import { isVolatileIdentifier } from "../selector";
import type { DomElementDescriptor } from "../types";
import { addressAttributes } from "./address";
import { normalizedText } from "./identity-readers";

const CONTROL_TAGS = new Set(["a", "button", "input", "select", "textarea", "summary"]);
const CONTROL_ROLES = new Set([
  "button", "link", "checkbox", "radio", "switch", "tab", "menuitem",
  "menuitemcheckbox", "menuitemradio", "option", "combobox", "textbox",
  "searchbox", "slider", "spinbutton", "listbox", "treeitem"
]);
const BUTTON_TYPES = new Set(["submit", "button", "reset", "image"]);
const FIELD_ROLES = new Set(["textbox", "searchbox", "spinbutton"]);
const TEXT_KINDS = new Set([
  "li", "td", "th", "dt", "dd", "figcaption", "caption", "legend", "blockquote", "img", "time"
]);
const PRESERVED_SEMANTIC_ROLES = new Set([
  "status", "alert", "progressbar", "combobox", "listbox", "tablist",
  "navigation", "main", "table", "row", "columnheader", "rowheader",
  "region", "dialog", "alertdialog",
  "banner", "contentinfo", "complementary", "search", "toolbar"
]);
const RECORD_TAGS = new Set(["li", "tr", "article"]);
const EXPLICIT_RECORD_ROLES = new Set(["listitem", "row", "article"]);
const INTERNAL_ATTR_PREFIX = "data-fluxiq-";
const HELD_SECRET_ATTRS = new Set(["value", "checked", "selected", "label", "aria-valuenow", "aria-valuetext"]);

export const SHOWN_ATTRIBUTE_NAMES = new Set([
  "kind", "text", "name", "title", "description", "placeholder", "value", "options",
  "checked", "unchecked", "open", "closed", "selected", "pressed", "current", "marked",
  "disabled", "required", "readonly", "invalid", "focused",
  "column", "datetime", "link", "group", "layer", "modal", "covered", "coveredBy", "covers", "unavailable", "frame",
  "zone", "listRole", "aboveList", "regionRole", "controlShape", "origin",
  "struck", "prominence", "visualRole", "iconMeaning", "entityType"
]);

const ROLE_KINDS: Readonly<Record<string, string>> = {
  link: "link",
  button: "button",
  checkbox: "checkbox",
  radio: "radio",
  switch: "switch",
  textbox: "field",
  searchbox: "field[search]",
  combobox: "combobox",
  spinbutton: "field",
  listbox: "listbox",
  tab: "tab",
  menuitem: "menuitem",
  menuitemcheckbox: "menuitem",
  menuitemradio: "menuitem",
  option: "option",
  slider: "slider",
  treeitem: "treeitem",
  img: "img"
};

/** Computes shown attributes for a serialized `DomElementDescriptor`. */
export function shownFromDescriptor(
  desc: DomElementDescriptor,
  extra: {
    readonly frameId: number;
    readonly sensitive: boolean;
    readonly focused: boolean;
    readonly pageUrl: string;
    readonly dialog: { label?: string | undefined; modal: boolean; kind?: string | undefined } | undefined;
    readonly coveredByRef: string | undefined;
    readonly coversCount: number | undefined;
  }
): EnvironmentNodeAttributeMap {
  const out: EnvironmentNodeAttributeMap = {};
  const tag = desc.tagName.toLowerCase();
  const control = isControlDescriptor(desc);
  const attrs = desc.attributes ?? {};

  const textVal = normalizedText(desc.readableText ?? desc.ownText ?? desc.text ?? desc.visibleText);
  const authored = normalizedText(attrs["aria-label"] ?? desc.name);
  const alt = normalizedText(attrs.alt);
  const title = normalizedText(attrs.title);
  const words = textVal ?? authored ?? alt ?? title;

  const role = normalizedText(desc.role)?.toLowerCase();
  const semanticRoleKind = role !== undefined && PRESERVED_SEMANTIC_ROLES.has(role) ? role : undefined;
  const kind = control
    ? controlKindForDescriptor(desc)
    : words === undefined
      ? semanticRoleKind
      : textKindForTag(tag) ?? semanticRoleKind ?? (textVal ? undefined : role ?? tag);

  if (kind) out.kind = kind;
  if (words !== undefined) out.text = words;

  if (tag === "time" && !extra.sensitive) {
    const datetime = normalizedText(attrs.datetime);
    if (datetime) out.datetime = datetime;
  }

  const explicitName = authored ?? alt;
  if (explicitName && explicitName !== words) out.name = explicitName;
  if (title && title !== words) out.title = title;

  const description = normalizedText(attrs["aria-description"]);
  if (description && description !== words) out.description = description;

  const placeholder = normalizedText(attrs.placeholder);
  if (placeholder && placeholder !== words) out.placeholder = placeholder;

  if (!extra.sensitive) {
    if (tag === "select") {
      if (desc.options && desc.options.length > 0) {
        out.options = desc.options.map((opt) => opt.label);
        if (desc.selectedValue !== undefined) {
          const matchedOpt = desc.options.find((opt) => opt.value === desc.selectedValue);
          if (matchedOpt) out.value = matchedOpt.label;
        }
      }
    } else if (desc.value !== undefined) {
      out.value = desc.value;
    } else if (desc.selectedValue !== undefined) {
      out.value = desc.selectedValue;
    }

    if (desc.checked === true) out.checked = true;
    else if (desc.checked === false) out.unchecked = true;
  }

  const expanded = attrs["aria-expanded"]?.trim().toLowerCase();
  if (expanded === "true") out.open = true;
  else if (expanded === "false") out.closed = true;
  else if (tag === "summary" && attrs["data-open"] !== undefined) out.open = true;

  if (attrs["aria-selected"]?.trim().toLowerCase() === "true") out.selected = true;
  if (attrs["aria-pressed"]?.trim().toLowerCase() === "true") out.pressed = true;
  const current = normalizedText(attrs["aria-current"]);
  if (current && current.toLowerCase() !== "false") out.current = true;
  if (desc.setApart === true) out.marked = true;
  if (attrs.disabled !== undefined || attrs["aria-disabled"]?.trim().toLowerCase() === "true" || desc.cursor === "not-allowed") {
    out.disabled = true;
  }
  if (attrs.required !== undefined || attrs["aria-required"]?.trim().toLowerCase() === "true") out.required = true;
  if (attrs.readonly !== undefined || attrs["aria-readonly"]?.trim().toLowerCase() === "true") out.readonly = true;
  if (attrs["aria-invalid"]?.trim().toLowerCase() === "true") out.invalid = true;
  if (extra.focused) out.focused = true;

  if (desc.context?.tablePosition?.columnHeader && words !== undefined) {
    out.column = desc.context.tablePosition.columnHeader;
  }
  if (desc.context?.fieldsetLegend && control) out.group = desc.context.fieldsetLegend;

  if ((tag === "a" || tag === "area") && desc.href && !extra.sensitive) {
    const fakeEl = {
      tagName: tag.toUpperCase(),
      getAttribute: (name: string) => (name === "href" ? desc.href! : attrs[name] ?? null)
    } as unknown as Element;
    const addr = addressAttributes(fakeEl, extra.pageUrl);
    if (addr.link) out.link = addr.link;
  }

  if (extra.dialog) {
    out.layer = extra.dialog.kind ?? "dialog";
    if (!out.kind) out.kind = "dialog";
    if (extra.dialog.modal) out.modal = true;
  } else if (extra.coversCount !== undefined && extra.coversCount > 0) {
    out.layer = "layer";
    if (!out.kind) out.kind = "layer";
  }

  if (extra.coveredByRef) {
    out.covered = true;
    out.coveredBy = extra.coveredByRef;
  }
  if (extra.coversCount !== undefined && extra.coversCount > 0) {
    out.covers = extra.coversCount;
  }
  const optionalShown = desc as DomElementDescriptor & {
    readonly struck?: boolean;
    readonly prominence?: string;
    readonly visualRole?: string;
    readonly iconMeaning?: string;
    readonly entityType?: string;
  };
  if (optionalShown.struck === true) out.struck = true;
  if (optionalShown.prominence !== undefined) out.prominence = optionalShown.prominence;
  if (optionalShown.visualRole !== undefined) out.visualRole = optionalShown.visualRole;
  if (optionalShown.iconMeaning !== undefined) out.iconMeaning = optionalShown.iconMeaning;
  if (optionalShown.entityType !== undefined) out.entityType = optionalShown.entityType;
  if (extra.frameId > 0) out.frame = extra.frameId;

  return out;
}

/** Computes matched identity attributes for a serialized `DomElementDescriptor`. */
export function matchedFromDescriptor(
  desc: DomElementDescriptor,
  pageUrl: string,
  sensitive: boolean
): EnvironmentNodeAttributeMap {
  const out: EnvironmentNodeAttributeMap = {};
  out.tag = desc.tagName.toLowerCase();

  const role = normalizedText(desc.role ?? desc.implicitRole)?.toLowerCase();
  if (role) out.role = role;

  if (desc.accessibleName) out.accessibleName = desc.accessibleName;
  if (!sensitive && desc.label) out.label = desc.label;
  if (desc.testId) out.testId = desc.testId;
  if (desc.id && !isVolatileIdentifier(desc.id)) out.elementId = desc.id;

  const hosts = desc.context?.shadowHosts;
  const selector = hosts && hosts.length > 0 ? `${hosts.join(" >> ")} >> ${desc.selector}` : desc.selector;
  if (selector) out.selector = selector;

  if (desc.xpath) out.xpath = desc.xpath;

  if (desc.href && !sensitive && URL.canParse(desc.href, pageUrl)) {
    const resolved = new URL(desc.href, pageUrl);
    if ((resolved.protocol === "http:" || resolved.protocol === "https:") && !resolved.username && !resolved.password) {
      out.href = resolved.href;
    }
  }

  if (desc.classNames && desc.classNames.length > 0) {
    out.classNames = desc.classNames;
  }

  if (desc.attributes) {
    const entries: Array<[string, string]> = [];
    for (const [key, val] of Object.entries(desc.attributes)) {
      const lower = key.toLowerCase();
      if (lower === "class" || lower.startsWith(INTERNAL_ATTR_PREFIX)) continue;
      if (lower === "id" && isVolatileIdentifier(val.trim())) continue;
      if (sensitive && HELD_SECRET_ATTRS.has(lower)) continue;
      const sanitized = sanitizeDescriptorAttribute(key, val);
      if (sanitized === undefined) continue;
      entries.push([key, sanitized]);
    }
    if (entries.length > 0) out.attributes = Object.fromEntries(entries);
  }

  if (desc.drawing) out.drawing = desc.drawing;

  if (desc.context?.record) {
    const rec = desc.context.record;
    if (rec.key) out.recordKey = rec.keyAttribute ? `${rec.keyAttribute}:${rec.key}` : rec.key;
    else if (rec.text) out.recordKey = rec.text;
  }
  if (desc.context?.dialog) out.dialogName = desc.context.dialog;

  return out;
}

/** Secret attribute list for a sensitive `DomElementDescriptor`. */
export function secretNamesForDescriptor(desc: DomElementDescriptor): string[] | undefined {
  if (desc.sensitive !== true) return undefined;
  const tag = desc.tagName.toLowerCase();
  if (tag === "select") return ["value", "options"];
  const type = desc.inputType?.toLowerCase();
  if (type === "checkbox" || type === "radio" || desc.role === "switch") return ["checked"];
  return ["value"];
}

/** Declared actions for a serialized `DomElementDescriptor`. */
export function actionsForDescriptor(desc: DomElementDescriptor): string[] {
  const actions: string[] = [];
  if (isControlDescriptor(desc)) {
    const tag = desc.tagName.toLowerCase();
    const kind = controlKindForDescriptor(desc);
    if (tag === "input" && desc.inputType?.toLowerCase() === "file") {
      actions.push("upload");
    } else if (tag === "select") {
      actions.push("select");
    } else if (normalizedText(desc.role)?.toLowerCase() === "combobox") {
      const editable = tag === "textarea" || isEditableDescriptor(desc)
        || (tag === "input" && desc.inputType?.toLowerCase() !== "checkbox" && desc.inputType?.toLowerCase() !== "radio" && desc.inputType?.toLowerCase() !== "range" && desc.inputType?.toLowerCase() !== "file" && !BUTTON_TYPES.has(desc.inputType?.toLowerCase() || "text"));
      const ro = desc.attributes?.readonly !== undefined || desc.attributes?.["aria-readonly"] === "true";
      actions.push(...(!editable || ro ? ["click", "select"] : ["click", "type", "clear", "select"]));
    } else if (isFieldDescriptor(desc)) {
      const ro = desc.attributes?.readonly !== undefined || desc.attributes?.["aria-readonly"] === "true";
      actions.push(...(ro ? ["click"] : ["click", "type", "clear"]));
    } else if (kind === "checkbox" || kind === "radio" || kind === "switch") {
      actions.push("click", "check");
    } else if (tag === "a" && desc.attributes?.download !== undefined) {
      actions.push("click", "download");
    } else {
      actions.push("click");
    }
    if (/^on(?:mouse|pointer)(?:enter|over)$/iu.test(Object.keys(desc.attributes ?? {}).find((k) => /^on(?:mouse|pointer)(?:enter|over)$/iu.test(k)) ?? "") && actions.length > 0) {
      actions.push("hover");
    }
  }
  if (desc.listWayOn !== undefined) actions.push("read_list");
  if (desc.listWayOn === "next_page" || desc.listWayOn === "load_more") actions.push("next_page");
  return actions;
}

/** True when a descriptor with no other shown content should stay emitted as an F2 list record. */
export function isRecordDescriptor(desc: DomElementDescriptor, childCount: number): boolean {
  if (desc.repeatCount !== undefined && childCount > 0) return true;
  if (childCount < 2) return false;
  const tag = desc.tagName.toLowerCase();
  if (RECORD_TAGS.has(tag)) return true;
  const role = normalizedText(desc.role)?.toLowerCase();
  return role !== undefined && EXPLICIT_RECORD_ROLES.has(role);
}

function isControlDescriptor(desc: DomElementDescriptor): boolean {
  const tag = desc.tagName.toLowerCase();
  if (tag === "input" && desc.inputType?.toLowerCase() === "hidden") return false;
  if (CONTROL_TAGS.has(tag)) return true;
  const role = normalizedText(desc.role)?.toLowerCase();
  if (role && CONTROL_ROLES.has(role)) return true;
  if (desc.hasClickHandler === true || desc.cursor === "pointer") return true;
  const tabindex = desc.attributes?.tabindex;
  if (tabindex !== undefined && Number(tabindex) >= 0) return true;
  const ce = desc.attributes?.contenteditable;
  return ce !== undefined && ce.trim().toLowerCase() !== "false";
}

function controlKindForDescriptor(desc: DomElementDescriptor): string {
  const tag = desc.tagName.toLowerCase();
  if (tag === "select") return "select";
  if (tag === "input") {
    const type = desc.inputType?.toLowerCase() || "text";
    if (type === "checkbox" || type === "radio") return desc.role === "switch" ? "switch" : type;
    if (BUTTON_TYPES.has(type)) return "button";
    const name = desc.attributes?.name?.toLowerCase();
    const role = normalizedText(desc.role)?.toLowerCase();
    const placeholder = desc.attributes?.placeholder ?? "";
    const ariaLabel = desc.attributes?.["aria-label"] ?? desc.name ?? "";
    if (
      type === "search"
      || role === "searchbox"
      || name === "q"
      || name === "search"
      || name === "search_query"
      || name === "query"
      || name === "keyword"
      || name === "keywords"
      || name === "term"
      || name === "s"
      || /^\s*(?:search|find)\b/iu.test(placeholder)
      || /^\s*(?:search|find)\b/iu.test(ariaLabel)
    ) {
      return "field[search]";
    }
    return type === "text" ? "field" : `field:${type}`;
  }
  const role = normalizedText(desc.role)?.toLowerCase();
  if (role && ROLE_KINDS[role]) return ROLE_KINDS[role]!;
  if (tag === "a") return desc.href !== undefined ? "link" : "clickable";
  if (tag === "button") return "button";
  if (tag === "textarea" || isEditableDescriptor(desc)) return "field";
  return tag === "summary" ? "toggle" : "clickable";
}

function isEditableDescriptor(desc: DomElementDescriptor): boolean {
  const ce = desc.attributes?.contenteditable;
  return ce !== undefined && ce.trim().toLowerCase() !== "false";
}

function isFieldDescriptor(desc: DomElementDescriptor): boolean {
  const tag = desc.tagName.toLowerCase();
  if (tag === "textarea" || isEditableDescriptor(desc)) return true;
  if (tag === "input") {
    const type = desc.inputType?.toLowerCase() || "text";
    return type !== "checkbox" && type !== "radio" && type !== "range" && type !== "file" && !BUTTON_TYPES.has(type);
  }
  const role = normalizedText(desc.role)?.toLowerCase();
  return role !== undefined && FIELD_ROLES.has(role) && tag !== "select";
}

function textKindForTag(tag: string): string | undefined {
  if (/^h[1-6]$/u.test(tag)) return tag;
  return TEXT_KINDS.has(tag) ? tag : undefined;
}
