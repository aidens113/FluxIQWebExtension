import type { WebAutomationHierarchyAttribute } from "./attribute";

/** Ordered ID relationships retain the hierarchy without nesting the whole capture in memory. */
export type WebAutomationHierarchyNode =
  | { id: number; kind: "element"; namespace: string | null; name: string; attributes: WebAutomationHierarchyAttribute[]; children: number[];
      state?: { value?: string; checked?: boolean; indeterminate?: boolean; selected?: boolean; selectedIndex?: number; open?: boolean; hasFiles?: boolean };
      shadow: { status: "open"; rootId: number } | { status: "not_observable" };
      frame?: { status: "accessible"; rootId: number } | { status: "unavailable"; reason: "not_observable" };
      template?: { rootId: number }; assigned?: number[] }
  | { id: number; kind: "text" | "comment" | "cdata"; value: string }
  | { id: number; kind: "document" | "fragment" | "shadow-root"; children: number[] }
  | { id: number; kind: "doctype"; name: string; publicId: string; systemId: string }
  | { id: number; kind: "processing-instruction"; target: string; data: string }
  | { id: number; kind: "excluded"; reason: "sensitive" | "policy" }
  | { id: number; kind: "unavailable"; nodeType: number; reason: "unsupported_node" };
