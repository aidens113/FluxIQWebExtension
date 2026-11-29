import type { AutomationStudioDatasetCaptureReceipt } from "fluxiq/automation";
import type { WebHierarchyCaptureOptions } from "./options";
import { HierarchyPrivacy } from "./privacy";
import { HierarchySnapshot } from "./snapshot";
import { hierarchyRecordTokens } from "./record-tokens";
import { CaptureStream } from "../capture-stream";
import { registerHierarchySources } from "./register-sources";

/** Capture complete safe loaded roots privately; model rendering, traversal and output selection are separate. */
export async function captureWebElementHierarchy(options: WebHierarchyCaptureOptions): Promise<AutomationStudioDatasetCaptureReceipt> {
  if (!Array.isArray(options.roots) || options.roots.some((root) => !root || root.nodeType !== 1)) throw new Error("source.invalid_roots");
  const roots = [...options.roots];
  const provenance = { ...options.provenance };
  if (!provenance || typeof provenance.readId !== "string" || !provenance.readId || typeof provenance.sourceId !== "string" || !provenance.sourceId || !Number.isSafeInteger(provenance.capturedAt) || provenance.capturedAt < 0 || options.begin?.schemaKey !== "web.hierarchy.v1" || options.begin.mediaType !== "application/json") throw new Error("source.invalid_provenance");
  const chunkBytes = options.chunkBytes ?? 64 * 1_024;
  if (!Number.isSafeInteger(chunkBytes) || chunkBytes < 1) throw new Error("source.invalid_chunk_size");
  const privacy = new HierarchyPrivacy(roots, options.privacyMasks ?? []);
  const snapshot = new HierarchySnapshot(roots, privacy);
  let captureId: string | undefined;
  let beginAttempted = false;
  let finished = false;
  try {
    registerHierarchySources(roots, privacy, snapshot);
    snapshot.check(true);
    beginAttempted = true;
    const ref = await options.writer.begin({ ...options.begin });
    captureId = ref.captureId;
    if (ref.version !== 1 || typeof captureId !== "string" || !captureId || ref.datasetId !== options.begin.datasetId) throw new Error("source.invalid_acknowledgement");
    snapshot.check(true);
    const stream = new CaptureStream(options.writer, captureId, chunkBytes, (boundary) => snapshot.check(boundary !== undefined));
    const issues = new Set<string>();
    for (const [ordinal, root] of roots.entries()) {
      await stream.record(hierarchyRecordTokens(root, ordinal, provenance, privacy, snapshot, issues));
      snapshot.check(true);
    }
    snapshot.check(true);
    snapshot.check();
    for (const issue of snapshot.issues) issues.add(issue);
    const receipt = await options.writer.finish({ captureId, ...stream.totals(), state: issues.size ? "incomplete" : "complete", exclusions: privacy.account(), issues: [...issues].sort() });
    finished = true;
    snapshot.check(true);
    return receipt;
  } catch (error) {
    const issue = error instanceof Error && /^source\.[a-z_]+$/u.test(error.message) ? error.message : "source.capture_failed";
    if (captureId === undefined) throw new Error(beginAttempted ? "source.storage_unavailable" : issue);
    // A committed receipt stays immutable; a later source change fails the read, not the finished capture.
    if (finished) throw new Error(issue, { cause: error });
    try { return await options.writer.fail({ captureId, issue }); }
    catch { throw new Error("source.storage_failed"); }
  } finally { snapshot.close(); }
}
