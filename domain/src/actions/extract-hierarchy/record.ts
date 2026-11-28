import type { WebAutomationHierarchyCoverage } from "./coverage";
import type { WebAutomationHierarchyNode } from "./node";
import type { WebAutomationHierarchyOccurrence } from "./occurrence";

/** Logical per-root record. Producers stream its JSON; they do not construct this whole object. */
export type WebAutomationHierarchyRecord = { format: "web.hierarchy.v1"; occurrence: WebAutomationHierarchyOccurrence; rootId: 0; nodes: WebAutomationHierarchyNode[]; coverage: WebAutomationHierarchyCoverage };
