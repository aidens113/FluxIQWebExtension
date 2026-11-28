/** Portable DOM access cannot establish the absence of inaccessible closed shadows. */
export type WebAutomationHierarchyCoverage = {
  scope: "loaded_roots";
  closedShadow: "not_observable";
  issues: string[];
  exclusions: { count: number; reasons: string[] };
};
