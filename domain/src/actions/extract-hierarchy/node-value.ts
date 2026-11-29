import type { WebAutomationHierarchyNode } from "./node";

/** Validate one decoded node without filtering values or imposing a count/size/depth limit. */
export function webAutomationHierarchyNodeValue(value: unknown): WebAutomationHierarchyNode | undefined {
  try {
    if (!object(value) || !id(value.id) || typeof value.kind !== "string") return undefined;
    const kind = value.kind;
    const base = { id: value.id };
    if (kind === "element") {
      if (!keys(value, ["id", "kind", "namespace", "name", "attributes", "children", "state", "shadow", "frame", "template", "assigned"]) || !namespace(value.namespace) || typeof value.name !== "string" || !value.name || !ids(value.children) || !Array.isArray(value.attributes)) return undefined;
      const attributes: Array<{ namespace: string | null; name: string; value: string }> = [];
      for (const attribute of value.attributes) {
        if (!object(attribute) || !keys(attribute, ["namespace", "name", "value"]) || !namespace(attribute.namespace) || typeof attribute.name !== "string" || !attribute.name || typeof attribute.value !== "string") return undefined;
        attributes.push({ namespace: attribute.namespace, name: attribute.name, value: attribute.value });
      }
      const shadow = value.shadow;
      if (!object(shadow) || !(shadow.status === "not_observable" && keys(shadow, ["status"]) || shadow.status === "open" && keys(shadow, ["status", "rootId"]) && id(shadow.rootId))) return undefined;
      const state = value.state;
      if (state !== undefined && (!object(state) || !keys(state, ["value", "checked", "indeterminate", "selected", "selectedIndex", "open", "hasFiles"]) || Object.entries(state).some(([key, entry]) => key === "value" ? typeof entry !== "string" : key === "selectedIndex" ? !Number.isSafeInteger(entry) || (entry as number) < -1 : typeof entry !== "boolean"))) return undefined;
      const frame = value.frame;
      if (frame !== undefined && (!object(frame) || !(frame.status === "accessible" && keys(frame, ["status", "rootId"]) && id(frame.rootId) || frame.status === "unavailable" && frame.reason === "not_observable" && keys(frame, ["status", "reason"])))) return undefined;
      if (value.template !== undefined && (!object(value.template) || !keys(value.template, ["rootId"]) || !id(value.template.rootId))) return undefined;
      if (value.assigned !== undefined && !ids(value.assigned)) return undefined;
      return { ...base, kind, namespace: value.namespace, name: value.name, attributes, children: [...value.children], shadow: shadow.status === "open" ? { status: "open", rootId: shadow.rootId as number } : { status: "not_observable" }, ...(state ? { state: { ...state } } : {}), ...(frame ? { frame: frame.status === "accessible" ? { status: "accessible" as const, rootId: frame.rootId as number } : { status: "unavailable" as const, reason: "not_observable" as const } } : {}), ...(value.template ? { template: { rootId: (value.template as { rootId: number }).rootId } } : {}), ...(value.assigned ? { assigned: [...value.assigned as number[]] } : {}) } as WebAutomationHierarchyNode;
    }
    if (kind === "text" || kind === "comment" || kind === "cdata") return keys(value, ["id", "kind", "value"]) && typeof value.value === "string" ? { ...base, kind, value: value.value } : undefined;
    if (kind === "document" || kind === "fragment" || kind === "shadow-root") return keys(value, ["id", "kind", "children"]) && ids(value.children) ? { ...base, kind, children: [...value.children] } : undefined;
    if (kind === "doctype") return keys(value, ["id", "kind", "name", "publicId", "systemId"]) && [value.name, value.publicId, value.systemId].every((entry) => typeof entry === "string") ? { ...base, kind, name: value.name as string, publicId: value.publicId as string, systemId: value.systemId as string } : undefined;
    if (kind === "processing-instruction") return keys(value, ["id", "kind", "target", "data"]) && typeof value.target === "string" && typeof value.data === "string" ? { ...base, kind, target: value.target, data: value.data } : undefined;
    if (kind === "excluded") return keys(value, ["id", "kind", "reason"]) && (value.reason === "sensitive" || value.reason === "policy") ? { ...base, kind, reason: value.reason } : undefined;
    if (kind === "unavailable") return keys(value, ["id", "kind", "nodeType", "reason"]) && id(value.nodeType) && value.reason === "unsupported_node" ? { ...base, kind, nodeType: value.nodeType, reason: value.reason } : undefined;
    return undefined;
  } catch { throw new Error("source.hierarchy_node_unreadable"); }
}

function object(value: unknown): value is Record<string, unknown> { return typeof value === "object" && value !== null && !Array.isArray(value) && (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null); }
function id(value: unknown): value is number { return typeof value === "number" && Number.isSafeInteger(value) && value >= 0; }
function namespace(value: unknown): value is string | null { return value === null || typeof value === "string"; }
function ids(value: unknown): value is number[] { if (!Array.isArray(value)) return false;
  for (const entry of value) if (!id(entry)) return false;
  return true; }
function keys(value: Record<string, unknown>, allowed: readonly string[]): boolean { return Object.keys(value).every((key) => allowed.includes(key)); }
