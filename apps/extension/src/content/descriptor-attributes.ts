// Semantic and identity HTML attributes carried on an element descriptor and
// `EnvironmentNode` (`attributes`).
//
// Pure styling (`style`), responsive media lists (`srcset`, `sizes`), inline
// binary media URIs (`data:`, `blob:`), and telemetry / serialized state blobs
// (`data-csa-*`, `data-cel-*`, `data-a-state`, oversized JSON `data-*` blobs)
// carry no element identity and bloat heavy pages to multi-megabyte payloads.
// Those are excluded, and excessively long non-text attribute values are
// clipped, while test-id, accessibility (`aria-*`), semantic text, and core
// identity attributes stay intact.
//
// What an attribute can hold of a control's contents follows the rule
// `readElementValue` follows (`describe-element.ts`). On a control that is, or
// sits inside, a sensitive one (`isWithinSensitiveControl`,
// `sensitive-text.ts`), the attributes that state what it holds -- `value`,
// `checked`, `selected`, an option's `label`, `aria-valuenow` and
// `aria-valuetext` -- are withheld. And with input-value capture off
// (`capture-settings.ts`), a text control's `value` is withheld as its live
// value is: a framework that mirrors the live value into the attribute would
// otherwise publish exactly what that setting turned off.

import { captureSettings } from "./capture-settings";
import { isWithinSensitiveControl } from "./sensitive-text";

/** Attributes that state what a control holds rather than what it is. */
const HELD_VALUE_ATTRIBUTES = new Set(["value", "checked", "selected", "label", "aria-valuenow", "aria-valuetext"]);

/** Input types whose `value` is the words on a button, not something a person entered. */
const BUTTON_INPUT_TYPES = new Set(["button", "submit", "reset", "image"]);

/** Explicit test-id attributes preserved intact even though they begin with `data-`. */
const PRESERVED_TEST_ID_ATTRIBUTES = new Set([
  "data-testid",
  "data-test-id",
  "data-test",
  "data-cy",
  "data-qa"
]);

/** Pure styling, responsive media, telemetry, and serialized framework state attributes with no identity value. */
const EXCLUDED_ATTRIBUTES = new Set([
  "style",
  "srcset",
  "imagesrcset",
  "sizes",
  "ping",
  "attributionsrc",
  "integrity",
  "nonce",
  "fetchpriority",
  "decoding",
  "loading",
  "crossorigin",
  "referrerpolicy",
  "data-a-state",
  "data-a-dynamic-image",
  "data-a-popover",
  "data-a-declarative",
  "data-a-carousel-options",
  "data-a-accordion-row",
  "data-a-modal",
  "data-a-expander-header",
  "data-s-popover",
  "data-component-props",
  "data-ad-details",
  "data-render-id",
  "data-ved",
  "data-usg",
  "data-hveid",
  "data-ei",
  "data-jsdata",
  "data-jsmodel",
  "data-jsaction",
  "data-jscontroller",
  "data-jsarwt",
  "data-reactid",
  "data-reactroot"
]);

/** Telemetry, ad-tracking, and framework CSS-scope attribute prefixes with no identity value. */
const EXCLUDED_ATTRIBUTE_PREFIXES = [
  "data-csa-",
  "data-cel-",
  "data-gtm-",
  "data-ga-",
  "data-analytics",
  "data-track",
  "data-metrics",
  "data-beacon",
  "data-impression",
  "data-click-el",
  "data-log-",
  "data-logging",
  "data-telemetry",
  "data-perf-",
  "data-emotion",
  "data-styled",
  "data-css-",
  "data-v-"
] as const;

/** Human-readable text attributes whose values are preserved without non-text span clipping. */
const TEXT_ATTRIBUTES = new Set([
  "aria-label",
  "aria-description",
  "aria-valuetext",
  "alt",
  "title",
  "placeholder",
  "label",
  "value"
]);

/** Media URL attributes whose inline `data:` / `blob:` values carry binary payloads rather than identity. */
const MEDIA_URI_ATTRIBUTES = new Set(["src", "poster", "xlink:href", "background"]);
const INLINE_MEDIA_URI = /^(?:data|blob):/iu;

/** Character span past which a serialized JSON `data-*` payload is dropped as a state/tracking blob. */
const DATA_JSON_BLOB_SPAN = 64;

/** Character span past which a non-text attribute value is clipped for wire efficiency. */
const NON_TEXT_ATTRIBUTE_SPAN = 256;

/**
 * Screens one HTML attribute for descriptor and `EnvironmentView` identity pairs.
 * Returns `undefined` when the attribute is pure styling, telemetry, inline binary media,
 * or an oversized serialized `data-*` JSON blob.
 */
export function sanitizeDescriptorAttribute(name: string, value: string): string | undefined {
  const lower = name.toLowerCase();
  if (PRESERVED_TEST_ID_ATTRIBUTES.has(lower)) return value;
  if (EXCLUDED_ATTRIBUTES.has(lower)) return undefined;
  if (EXCLUDED_ATTRIBUTE_PREFIXES.some((prefix) => lower.startsWith(prefix))) return undefined;
  if (MEDIA_URI_ATTRIBUTES.has(lower) && INLINE_MEDIA_URI.test(value.trim())) return undefined;
  if (lower.startsWith("data-") && isOversizedJsonBlob(value)) return undefined;
  if (!TEXT_ATTRIBUTES.has(lower) && value.length > NON_TEXT_ATTRIBUTE_SPAN) {
    return value.slice(0, NON_TEXT_ATTRIBUTE_SPAN);
  }
  return value;
}

/** Semantic/identity attributes of the element, in source order, less sensitive values and non-identity bloat; `undefined` when none is left. */
export function elementAttributes(element: Element): Record<string, string> | undefined {
  const withinSensitive = isWithinSensitiveControl(element);
  const entries: Array<[string, string]> = [];
  for (const attribute of element.attributes) {
    const name = attribute.name;
    if (HELD_VALUE_ATTRIBUTES.has(name) && (withinSensitive || (name === "value" && holdsEnteredValue(element)))) continue;
    const sanitized = sanitizeDescriptorAttribute(name, attribute.value);
    if (sanitized === undefined) continue;
    entries.push([name, sanitized]);
  }
  // `fromEntries` defines each name as the object's own key, so an attribute a
  // page named `__proto__` is carried rather than swallowed by assignment.
  return entries.length ? Object.fromEntries(entries) : undefined;
}

/** True when a `data-*` value is an oversized JSON object/array blob rather than a short semantic token. */
function isOversizedJsonBlob(value: string): boolean {
  const trimmed = value.trim();
  if (trimmed.length <= DATA_JSON_BLOB_SPAN) return false;
  return (trimmed.startsWith("{") && trimmed.endsWith("}"))
    || (trimmed.startsWith("[") && trimmed.endsWith("]"));
}

/** A text control whose `value` attribute may mirror what a person typed, while input-value capture is off. */
function holdsEnteredValue(element: Element): boolean {
  if (captureSettings.inputValues) return false;
  if (element instanceof HTMLTextAreaElement) return true;
  return element instanceof HTMLInputElement && !BUTTON_INPUT_TYPES.has(element.type.toLowerCase());
}
