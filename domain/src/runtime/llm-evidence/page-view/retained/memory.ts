import { createHash } from "node:crypto";
import type { JsonObject, JsonValue } from "fluxiq/core";
import type { WebLlmSnapshotBinding } from "../../sanitize";
import { webLlmCapturedLists, webLlmTokenPageView, type WebLlmViewProjectionOptions } from "../lean";
import { publishedWebLlmPage } from "../published-page";
import { webLlmContinuationTargetHandles } from "./continuation-targets";

type Scope = { projectId: string; flowId: string; sessionId: string };
type Range = { startIndex: number; endIndexExclusive: number; nextStart: number | null };
type Held = { source: string; binding: WebLlmSnapshotBinding; starts: Map<string, number>; shown: Map<string, Range> };
type Continuation = { ok: true } | { ok: false; reason: "target_changed" | "target_unavailable" | "source_unavailable" };

/** Only publications minted here can expand a captured list or authorize another action. */
export function createWebLlmRetainedViews(budget: WebLlmViewProjectionOptions) {
  const current = new Map<string, Held>();
  const previous = new Map<string, Held>();
  const slot = (scope: Scope) => JSON.stringify([scope.projectId, scope.flowId, scope.sessionId]);
  const render = (held: Held) => {
    const view = webLlmTokenPageView(held.binding.evidence, budget, { source: held.source, starts: held.starts });
    held.shown = new Map(view.preview!.lists.map((list) => [list.list, list]));
    return publishedWebLlmPage(held.binding.evidence, view);
  };
  const invalidate = (scope: Scope): void => {
    current.delete(slot(scope));
    previous.delete(slot(scope));
  };
  // How many captures each scope has published, never reset: it is what makes a replaced capture's source a new one.
  const published = new Map<string, number>();
  const publish = (scope: Scope, binding: WebLlmSnapshotBinding) => {
    const key = slot(scope);
    let held = current.get(key);
    if (held?.binding !== binding) {
      if (held) previous.set(key, held);
      const sequence = (published.get(key) ?? 0) + 1;
      published.set(key, sequence);
      held = { source: webLlmViewSource(sequence, binding), binding, starts: new Map(), shown: new Map() };
      current.set(key, held);
    }
    return render(held);
  };
  return {
    invalidate,
    publish,
    binding(scope: Scope): WebLlmSnapshotBinding | undefined {
      return current.get(slot(scope))?.binding;
    },
    project(scope: Scope, evidence: JsonValue, binding?: WebLlmSnapshotBinding): JsonValue {
      if (typeof evidence !== "object" || evidence === null || Array.isArray(evidence)) return evidence;
      const nested = typeof evidence.page === "object" && evidence.page !== null && !Array.isArray(evidence.page) && Object.hasOwn(evidence.page, "pageView") ? evidence.page : undefined;
      const page = nested ?? evidence;
      const view = page.pageView;
      const unreadable = evidence.pageUnreadable === true || evidence.code === "page_unreadable" || evidence.code === "web.action.rejected.page_unreadable";
      if (unreadable && (view === undefined || view === null)) {
        invalidate(scope);
        const projected = copyRecord(evidence);
        projected.pageView = null;
        projected.judgeState = null;
        projected.viewStatus = "unavailable";
        return projected;
      }
      const fresh = binding && typeof view === "object" && view !== null && !Array.isArray(view) && typeof view.source !== "string" && page.location === binding.evidence.location
        ? publish(scope, binding).pageView as unknown as JsonValue
        : view;
      if (nested && fresh !== undefined) {
        const projected = copyRecord(evidence);
        projected.pageView = fresh;
        projected.judgeState = nested.judgeState ?? null;
        if (typeof nested.location === "string") projected.location = nested.location;
        const metadata = copyRecord(nested);
        delete metadata.pageView;
        if (typeof fresh === "object" && fresh !== null && !Array.isArray(fresh) && typeof fresh.source === "string") metadata.viewSource = fresh.source;
        projected.page = metadata;
        return projected;
      }
      if (fresh !== view && fresh !== undefined) {
        const projected = copyRecord(evidence);
        projected.pageView = fresh;
        return projected;
      }
      return evidence;
    },
    expand(scope: Scope, input: JsonObject): JsonObject {
      const held = current.get(slot(scope));
      if (Object.keys(input).some((key) => key !== "source" && key !== "list" && key !== "start") || typeof input.source !== "string" || typeof input.list !== "string" || (input.start !== undefined && (typeof input.start !== "number" || !Number.isSafeInteger(input.start) || input.start < 0))) {
        return { ok: false, code: "web.show_more.invalid", message: "Use the source, list and start cursor printed in the current view." };
      }
      if (!held || held.source !== input.source) return { ok: false, code: "web.show_more.stale", message: "That capture is no longer current here. Use a list and source from the current view." };
      const list = webLlmCapturedLists(held.binding.evidence.elements).find((candidate) => candidate.target === input.list);
      if (!list) return { ok: false, code: "web.show_more.unknown_list", message: "That list is not in this capture. Use a LIST entry from the current view." };
      const start = typeof input.start === "number" ? input.start : held.shown.get(list.target)?.nextStart;
      if (start === undefined || start === null) return { ok: false, code: "web.show_more.no_more", message: "This range reaches the end of the captured list. Use an explicit start index to revisit earlier captured records." };
      if (start >= list.items.length) return { ok: false, code: "web.show_more.invalid", message: "The start index is outside this captured list. Use the start cursor printed in the current view." };
      held.starts.set(list.target, start);
      const result = render(held) as unknown as JsonObject;
      const range = held.shown.get(list.target)!;
      result.ok = true;
      result.list = list.target;
      result.capturedRecords = list.items.length;
      result.shownRecords = range.endIndexExclusive - range.startIndex;
      result.startIndex = range.startIndex;
      result.endIndexExclusive = range.endIndexExclusive;
      result.nextStart = range.nextStart;
      return result;
    },
    validate(scope: Scope, input: { before: JsonValue; after: JsonValue; remaining: readonly { toolId: string; input: JsonObject }[] }): Continuation {
      const held = current.get(slot(scope));
      const prior = previous.get(slot(scope));
      if (!held || !prior || sourceOf(input.before) !== prior.source || sourceOf(input.after) !== held.source) return { ok: false, reason: "source_unavailable" };
      const before = prior.binding, after = held.binding;
      const a = before.captureProvenance?.scope, b = after.captureProvenance?.scope;
      const first = before.evidence.navigation?.timeOrigin, last = after.evidence.navigation?.timeOrigin;
      if (first === undefined || last === undefined || !a || !b || before.captureProvenance?.coverage !== "complete" || after.captureProvenance?.coverage !== "complete") return { ok: false, reason: "source_unavailable" };
      if (a.sessionId !== scope.sessionId || b.sessionId !== scope.sessionId || a.browserTabId === undefined || b.browserTabId === undefined || a.browserFrameId === undefined || b.browserFrameId === undefined) return { ok: false, reason: "source_unavailable" };
      if (first !== last || before.evidence.location !== after.evidence.location || a.browserTabId !== b.browserTabId || a.browserFrameId !== b.browserFrameId || a.resetResource !== b.resetResource) return { ok: false, reason: "target_changed" };
      const now = new Set(after.evidence.elements.map((element) => element.target));
      for (const call of input.remaining) {
        const handles = webLlmContinuationTargetHandles(call);
        if (handles === undefined) return { ok: false, reason: "source_unavailable" };
        for (const handle of handles) {
          if (!now.has(handle)) return { ok: false, reason: "target_unavailable" };
          if (after.evidence.elements.find((element) => element.target === handle)?.frameId !== undefined) return { ok: false, reason: "source_unavailable" };
        }
      }
      return { ok: true };
    }
  };
}

/**
 * A capture's source, printed on its SOURCE line: its place in its scope's
 * publications and a digest of what it captured. Never random: the model's
 * request is the same on every run that published the same captures in the
 * same order, so a recorded run's requests replay exactly (t1120; a random id
 * did what the command id did before t986, `9685157f6`). A replaced capture
 * still gets a new source, and one a restarted host publishes is never taken
 * for an earlier capture with other content.
 */
function webLlmViewSource(sequence: number, binding: WebLlmSnapshotBinding): string {
  return `view.${createHash("sha256").update(JSON.stringify([sequence, binding.evidence])).digest("hex").slice(0, 32)}`;
}

/** Opaque result metadata is copied without mutating a previously held receipt. */
function copyRecord(value: JsonObject): JsonObject {
  const copy: JsonObject = {};
  for (const [key, item] of Object.entries(value)) copy[key] = item;
  return copy;
}

function sourceOf(value: JsonValue): string | undefined {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return undefined;
  const view = value.pageView;
  return typeof view === "object" && view !== null && !Array.isArray(view) && typeof view.source === "string" ? view.source : undefined;
}

