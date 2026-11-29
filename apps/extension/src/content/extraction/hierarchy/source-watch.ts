import type { CaptureSourceCheck } from "../capture-stream";

/** Private synchronous policy read capability sharing the source's original protection baseline. */
export type WebHierarchySourceWatch = {
  check: CaptureSourceCheck;
  close(): void;
  excluded(node: Node): boolean;
  attributeBlocked(element: Element, name: string): boolean;
  stateBlocked(element: Element): boolean;
};
