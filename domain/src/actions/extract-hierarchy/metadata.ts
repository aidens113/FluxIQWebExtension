import type { WebAutomationHierarchyRecord } from "./record";

/** A streaming consumer can validate the envelope separately from each node. */
export type WebAutomationHierarchyMetadata = Omit<WebAutomationHierarchyRecord, "nodes">;
