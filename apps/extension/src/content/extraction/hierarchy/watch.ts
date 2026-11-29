import { HierarchyPrivacy } from "./privacy";
import type { WebHierarchyPrivacyMask } from "./privacy-mask";
import { HierarchySnapshot } from "./snapshot";
import { registerHierarchySources } from "./register-sources";
import type { WebHierarchySourceWatch } from "./source-watch";
import type { CaptureSourceCheck } from "../capture-stream";

/** Keep one source baseline alive across original capture, field reading and derived capture. */
export function watchWebHierarchySource(roots: readonly Element[], masks: readonly WebHierarchyPrivacyMask[] = []): WebHierarchySourceWatch {
  const privacy = new HierarchyPrivacy(roots, masks);
  const snapshot = new HierarchySnapshot(roots, privacy);
  try {
    registerHierarchySources(roots, privacy, snapshot);
    snapshot.check(true);
    if (snapshot.issues.size) throw new Error("source.coverage_incomplete");
    let fullThisTurn = false, resetScheduled = false;
    const check: CaptureSourceCheck = (boundary) => {
      snapshot.check(boundary !== undefined || !fullThisTurn);
      fullThisTurn = true;
      if (!resetScheduled) {
        resetScheduled = true;
        queueMicrotask(() => {
          fullThisTurn = false;
          resetScheduled = false;
        });
      }
    };
    return { check, close: () => snapshot.close(), excluded: (node) => privacy.excluded(node) !== undefined || node.nodeType === 1 && isFile(node as Element), attributeBlocked: (element, name) => privacy.attributeBlocked(element, null, name) || name === "value" && isFile(element), stateBlocked: (element) => privacy.stateBlocked(element) || isFile(element) };
  } catch (error) {
    snapshot.close();
    throw error;
  }
}

function isFile(element: Element): boolean { return element.localName === "input" && (element as HTMLInputElement).type === "file"; }
