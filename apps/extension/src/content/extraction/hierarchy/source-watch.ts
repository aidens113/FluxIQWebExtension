/** Private synchronous policy read capability sharing the source's original protection baseline. */
export type WebHierarchySourceWatch = {
  /** Force selector/source membership at phase boundaries; every call still verifies live state and policy. */
  check(boundary?: boolean): void;
  close(): void;
  excluded(node: Node): boolean;
  attributeBlocked(element: Element, name: string): boolean;
  stateBlocked(element: Element): boolean;
};
