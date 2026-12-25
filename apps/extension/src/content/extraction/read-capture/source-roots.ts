import type { WebAutomationExtractListRequest } from "../../types";
import { normalizeExtractField } from "../field";
import { extractFieldSources } from "../field";
import { withTableGridCache } from "../table-grid";

/** Keep item occurrences plus distinct external group/header contexts used by field resolution. */
export function listCaptureSourceRoots(items: readonly Element[], request: WebAutomationExtractListRequest): Element[] {
  return withTableGridCache(() => {
    const roots = new Set<Node>(items), candidates = new Set<Element>();
    const fields = [...Object.entries(request.fields), ...(request.where ?? []).flatMap((condition, index) => condition.read === undefined ? [] : [[`where_${index}`, condition.read] as const])];
    for (const [name, field] of fields) {
      const reader = normalizeExtractField(name, typeof field === "string" ? field : { ...field, handling: "include" });
      if (reader === undefined) throw new Error("source.policy_unenforceable");
      for (const item of items) for (const source of extractFieldSources(item, reader, true)) candidates.add(source);
    }
    const external = [...candidates].filter((source) => {
      if (roots.has(source)) return false;
      for (let parent = source.parentNode; parent; parent = parent.parentNode) if (roots.has(parent) || candidates.has(parent as Element)) return false;
      return true;
    });
    return [...items, ...external];
  });
}
