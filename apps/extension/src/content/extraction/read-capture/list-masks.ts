import type { WebAutomationExtractListRequest } from "../../types";
import { normalizeExtractField } from "../field";
import { extractFieldSources } from "../field";
import type { WebHierarchyPrivacyMask } from "../hierarchy";

/** Explicit excluded columns are source privacy policy, unlike output-column presentation omissions. */
export function listCapturePrivacyMasks(roots: readonly Element[], request: WebAutomationExtractListRequest): WebHierarchyPrivacyMask[] {
  const masks: WebHierarchyPrivacyMask[] = [];
  for (const [name, field] of Object.entries(request.fields)) {
    if (typeof field === "string" || field.handling !== "exclude") continue;
    const reader = normalizeExtractField(name, { ...field, handling: "include" });
    if (!reader) throw new Error("source.policy_unenforceable");
    for (const root of roots) {
      const sources = extractFieldSources(root, reader);
      if (sources.length === 0) throw new Error("source.policy_unenforceable");
      for (const target of sources) masks.push(reader.kind === "attribute"
        ? { kind: "attribute", target, namespace: null, name: reader.attribute }
        : { kind: "subtree", target });
    }
  }
  return masks;
}
