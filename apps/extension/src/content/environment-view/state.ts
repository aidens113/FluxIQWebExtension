import type { EnvironmentNodeAttributeMap } from "@fluxiq/contracts/environment-nodes";
import { capturePageFlags, isSetApartFromLikeSiblingsFast, normalizedText } from "./identity-readers";
import { isEditable, isField, writtenRole } from "./roles";

const FIELD_VALUE_OMITTED_TAGS = new Set([
  "checkbox", "radio", "range", "file", "submit", "button", "reset", "image", "hidden"
]);

/** Populates boolean state flags, `focused`, `value`, and `options` on `out`. */
export function applyStateAttributes(
  out: EnvironmentNodeAttributeMap,
  element: Element,
  parent: Element | undefined,
  facts: {
    readonly control: boolean;
    readonly sensitive: boolean;
    readonly isHidden: boolean;
    readonly activeElement: Element | null;
    readonly childrenOf: (el: Element) => readonly Element[];
  }
): void {
  const checked = facts.sensitive ? undefined : readCheckedState(element);
  if (checked === true) out.checked = true;
  else if (checked === false) out.unchecked = true;

  const open = readOpenState(element, parent);
  if (open === true) out.open = true;
  else if (open === false) out.closed = true;

  if (isAriaTrue(element, "aria-selected")) out.selected = true;
  if (isAriaTrue(element, "aria-pressed")) out.pressed = true;
  const current = normalizedText(element.getAttribute("aria-current"));
  if (current && current.toLowerCase() !== "false") out.current = true;
  if (facts.control && !facts.isHidden && isSetApartFromLikeSiblingsFast(element)) out.marked = true;

  if (isElementDisabled(element, facts.control)) out.disabled = true;
  if (element.hasAttribute("required") || isAriaTrue(element, "aria-required")) out.required = true;
  if (isElementReadonly(element)) out.readonly = true;
  if (isAriaTrue(element, "aria-invalid")) out.invalid = true;
  if (facts.activeElement === element) out.focused = true;

  if (!facts.sensitive) applyHeldValue(out, element);
}

/** Strips any secret attribute names from `attributes` (and `checked`/`unchecked` when `checked` is secret). */
export function sanitizeNodeSecrets(
  attributes: EnvironmentNodeAttributeMap,
  secret: readonly string[] | undefined
): void {
  if (!secret) return;
  for (const name of secret) {
    Reflect.deleteProperty(attributes, name);
  }
  if (secret.includes("checked")) {
    Reflect.deleteProperty(attributes, "checked");
    Reflect.deleteProperty(attributes, "unchecked");
  }
}

/** True when an `iframe` element is known or determined unreachable in the current document. */
export function isUnavailableFrame(element: Element, doc: Document): boolean {
  if (element.tagName.toLowerCase() !== "iframe") return false;
  if ((element as Element & { frameUnavailable?: unknown }).frameUnavailable === true) return true;
  const iframe = element as Element & { contentDocument?: Document | null };
  if (iframe.contentDocument !== null) return false;
  const sandbox = element.getAttribute("sandbox");
  if (sandbox !== null && !/\ballow-same-origin\b/iu.test(sandbox)) return true;
  const src = element.getAttribute("src")?.trim();
  if (!src || /^about:blank$/iu.test(src) || /^javascript:/iu.test(src)) return false;
  const baseHref = readPageHref(doc);
  if (!baseHref || !URL.canParse(src, baseHref) || !URL.canParse(baseHref)) return true;
  return new URL(src, baseHref).origin !== new URL(baseHref).origin;
}

/** Resolves the deepest active element across open shadow roots. */
export function deepestActiveElement(doc: Document): Element | null {
  let current = doc.activeElement;
  while (current?.shadowRoot?.activeElement) {
    current = current.shadowRoot.activeElement;
  }
  return current ?? null;
}

/** Reads the document's URL without assuming `doc.location` is always populated. */
export function readPageHref(doc: Document): string | undefined {
  if (typeof doc.location?.href === "string" && doc.location.href.length > 0) return doc.location.href;
  const docUrl = (doc as Document & { URL?: unknown }).URL;
  if (typeof docUrl === "string" && docUrl.length > 0) return docUrl;
  return typeof location !== "undefined" ? location.href : undefined;
}

function applyHeldValue(
  out: EnvironmentNodeAttributeMap,
  element: Element
): void {
  const tag = element.tagName.toLowerCase();
  if (tag === "select") {
    const opts = collectSelectOptions(element);
    const chosen: string[] = [];
    const labels: string[] = [];
    for (let index = 0; index < opts.length; index += 1) {
      const opt = opts[index]!;
      const label = optionLabel(opt);
      labels.push(label);
      if (isOptionSelected(opt, element, index)) chosen.push(label);
    }
    if (chosen.length === 0 && opts.length > 0 && isSingleSelectDefaultingToFirst(element)) {
      const defaultOpt = opts.find((opt) => !isElementDisabled(opt)) ?? opts[0];
      if (defaultOpt) chosen.push(optionLabel(defaultOpt));
    }
    if (chosen.length > 0) out.value = chosen.join(", ");
    if (labels.length > 0) out.options = labels;
    return;
  }

  if (isField(element)) {
    const val = readEnteredValue(element);
    if (val !== undefined) out.value = val;
    return;
  }

  if (writtenRole(element) === "combobox") {
    applyComboboxOptions(out, element);
    if (out.value === undefined) {
      const val = readEnteredValue(element);
      if (val !== undefined) out.value = val;
    }
    return;
  }

  const ariaValue = normalizedText(element.getAttribute("aria-valuetext"))
    ?? normalizedText(element.getAttribute("aria-valuenow"));
  if (ariaValue !== undefined) out.value = ariaValue;
}

function applyComboboxOptions(out: EnvironmentNodeAttributeMap, element: Element): void {
  const doc = element.ownerDocument;
  if (!doc || typeof doc.getElementById !== "function") return;
  const ids = `${element.getAttribute("aria-controls") ?? ""} ${element.getAttribute("aria-owns") ?? ""}`
    .trim()
    .split(/\s+/u)
    .filter(Boolean);
  for (const id of ids) {
    const target = doc.getElementById(id);
    if (!target) continue;
    const role = writtenRole(target);
    const listbox = role === "listbox"
      ? target
      : (typeof target.querySelector === "function" ? target.querySelector('[role="listbox"]') : null);
    if (!listbox || typeof listbox.querySelectorAll !== "function") continue;
    const optionEls = Array.from(listbox.querySelectorAll('[role="option"]'));
    if (optionEls.length === 0) continue;
    const labels: string[] = [];
    const chosen: string[] = [];
    for (const opt of optionEls) {
      const label = (opt.getAttribute("aria-label") ?? opt.textContent ?? "").replace(/\s+/gu, " ").trim();
      if (!label) continue;
      labels.push(label);
      if (isAriaTrue(opt, "aria-selected")) chosen.push(label);
    }
    if (labels.length > 0) out.options = labels;
    if (chosen.length > 0) out.value = chosen.join(", ");
    return;
  }
}

function readCheckedState(element: Element): boolean | undefined {
  const tag = element.tagName.toLowerCase();
  if (tag === "input") {
    const type = element.getAttribute("type")?.trim().toLowerCase() ?? "text";
    if (type === "checkbox" || type === "radio") {
      const checkedProp = (element as Element & { checked?: unknown }).checked;
      if (typeof checkedProp === "boolean") return checkedProp;
      return element.hasAttribute("checked");
    }
  }
  return eitherAriaBoolean(element, "aria-checked");
}

function readOpenState(element: Element, parent: Element | undefined): boolean | undefined {
  if (element.tagName.toLowerCase() === "summary" && parent?.tagName.toLowerCase() === "details") {
    return parent.hasAttribute("open") || (parent as Element & { open?: unknown }).open === true;
  }
  return eitherAriaBoolean(element, "aria-expanded");
}

const CURSOR_DISABLED_TAGS = new Set(["a", "button", "input", "select", "textarea", "fieldset", "option", "summary"]);

function isElementDisabled(element: Element, isControlEl = true): boolean {
  if ((element as Element & { disabled?: unknown }).disabled === true) return true;
  if (element.hasAttribute("disabled") || isAriaTrue(element, "aria-disabled")) return true;
  const pageFlags = capturePageFlags();
  if ((!pageFlags || pageFlags.hasDisabledFieldset) && typeof element.closest === "function" && element.closest("fieldset[disabled]") !== null) return true;
  if (!isControlEl && !CURSOR_DISABLED_TAGS.has(element.tagName.toLowerCase())) return false;
  return typeof getComputedStyle === "function" && getComputedStyle(element).cursor === "not-allowed";
}

function isElementReadonly(element: Element): boolean {
  return element.hasAttribute("readonly")
    || isAriaTrue(element, "aria-readonly")
    || (element as Element & { readOnly?: unknown }).readOnly === true;
}

function readEnteredValue(element: Element): string | undefined {
  const tag = element.tagName.toLowerCase();
  if (tag === "input") {
    const type = element.getAttribute("type")?.trim().toLowerCase() ?? "text";
    if (FIELD_VALUE_OMITTED_TAGS.has(type)) return undefined;
    const prop = (element as Element & { value?: unknown }).value;
    if (typeof prop === "string") return prop;
    return element.getAttribute("value") ?? "";
  }
  if (tag === "textarea") {
    const prop = (element as Element & { value?: unknown }).value;
    if (typeof prop === "string") return prop;
    return element.textContent ?? "";
  }
  if (isEditable(element)) {
    const inner = (element as Element & { innerText?: unknown }).innerText;
    const raw = typeof inner === "string" ? inner : (element.textContent ?? "");
    return raw.trim();
  }
  return undefined;
}

function collectSelectOptions(select: Element): Element[] {
  // `<option>` and `<optgroup>` inside a closed `<select>` fail `checkVisibility()`
  // in Chromium (`rendered-elements.ts`), so reading them via `childrenOf` yields
  // an empty list and omits both `value` and `options` on `<select>` nodes.
  const options: Element[] = [];
  for (const child of Array.from(select.children)) {
    const tag = child.tagName.toLowerCase();
    if (tag === "option") {
      if (!isHiddenSelectChild(child)) options.push(child);
    } else if (tag === "optgroup" && !isHiddenSelectChild(child)) {
      for (const nested of Array.from(child.children)) {
        if (nested.tagName.toLowerCase() === "option" && !isHiddenSelectChild(nested)) options.push(nested);
      }
    }
  }
  return options;
}

function isHiddenSelectChild(element: Element): boolean {
  if (element.hasAttribute("hidden") || isAriaTrue(element, "aria-hidden")) return true;
  return typeof getComputedStyle === "function" && getComputedStyle(element).display === "none";
}

function isSingleSelectDefaultingToFirst(select: Element): boolean {
  if (select.hasAttribute("multiple") || (select as Element & { multiple?: unknown }).multiple === true) return false;
  const sizeProp = (select as Element & { size?: unknown }).size;
  if (typeof sizeProp === "number" && Number.isFinite(sizeProp) && sizeProp > 1) return false;
  const sizeAttr = Number(select.getAttribute("size"));
  if (Number.isFinite(sizeAttr) && sizeAttr > 1) return false;
  return true;
}

function optionLabel(option: Element): string {
  const labelProp = (option as Element & { label?: unknown }).label;
  const label = typeof labelProp === "string" && labelProp.trim()
    ? labelProp
    : (option.getAttribute("label") ?? option.textContent ?? "");
  return label.replace(/\s+/gu, " ").trim();
}

function isOptionSelected(option: Element, select: Element, index: number): boolean {
  const selectedProp = (option as Element & { selected?: unknown }).selected;
  if (typeof selectedProp === "boolean") return selectedProp;
  if (option.hasAttribute("selected")) return true;
  const selectedIndex = (select as Element & { selectedIndex?: unknown }).selectedIndex;
  if (typeof selectedIndex === "number" && Number.isInteger(selectedIndex) && selectedIndex >= 0) {
    return selectedIndex === index;
  }
  const optValue = (option as Element & { value?: unknown }).value ?? option.getAttribute("value");
  const selectValue = (select as Element & { value?: unknown }).value;
  if (typeof optValue === "string") {
    if (typeof selectValue === "string") return optValue === selectValue;
    if (Array.isArray(selectValue)) return selectValue.includes(optValue);
  }
  return false;
}

function isAriaTrue(element: Element, name: string): boolean {
  return element.getAttribute(name)?.trim().toLowerCase() === "true";
}

function eitherAriaBoolean(element: Element, name: string): boolean | undefined {
  const raw = element.getAttribute(name)?.trim().toLowerCase();
  if (raw === "true") return true;
  if (raw === "false") return false;
  return undefined;
}
