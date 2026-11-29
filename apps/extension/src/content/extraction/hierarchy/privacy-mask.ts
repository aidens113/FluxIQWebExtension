/** Resolved protected sources. Ordinary answer-column selection must never become a mask. */
export type WebHierarchyPrivacyMask =
  | { kind: "subtree"; target: Node | null }
  | { kind: "attribute"; target: Element | null; namespace: string | null; name: string };
