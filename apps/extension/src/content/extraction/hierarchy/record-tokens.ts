import type { WebHierarchyCaptureOptions } from "./options";
import { HierarchyGraph } from "./graph";
import { captureJsonTokens as hierarchyJsonTokens } from "../capture-stream";
import type { HierarchyPrivacy } from "./privacy";
import type { HierarchySnapshot } from "./snapshot";

/** One logical JSON record, streamed node by node; the complete record object is never allocated. */
export function* hierarchyRecordTokens(root: Element, ordinal: number, provenance: WebHierarchyCaptureOptions["provenance"], privacy: HierarchyPrivacy, snapshot: HierarchySnapshot, issues: Set<string>): Generator<string> {
  const before = privacy.snapshot();
  const graph = new HierarchyGraph(root, privacy, snapshot);
  yield '{"format":"web.hierarchy.v1","occurrence":';
  yield* hierarchyJsonTokens({ id: `${provenance.readId}:${ordinal}`, ordinal, readId: provenance.readId, sourceId: provenance.sourceId, capturedAt: provenance.capturedAt });
  yield ',"rootId":0,"nodes":[';
  let first = true;
  for (const node of graph.nodes()) {
    if (!first) yield ",";
    first = false;
    yield* hierarchyJsonTokens(node);
  }
  for (const issue of graph.issues) issues.add(issue);
  for (const issue of snapshot.issues) issues.add(issue);
  yield '],"coverage":';
  yield* hierarchyJsonTokens({ scope: "loaded_roots", closedShadow: "not_observable", issues: [...new Set([...graph.issues, ...snapshot.issues])].sort(), exclusions: privacy.account(before) });
  yield "}";
}
