import type { WebLlmPageEvidence } from "../../sanitize";
import { webLlmCapturedLists } from "./lists";
import { webLlmLeanPageView } from "./view";

export type WebLlmViewProjectionOptions = {
  tokenAllowance: number;
  estimateTokens(text: string): { estimatedTokens: number; method: string };
};

/** A view-only token estimate trigger. Complete captures and extraction never consume these prefix counts. */
export function webLlmTokenPageView(evidence: WebLlmPageEvidence, budget: WebLlmViewProjectionOptions, context: { source?: string; starts?: ReadonlyMap<string, number> } = {}) {
  if (!Number.isSafeInteger(budget.tokenAllowance) || budget.tokenAllowance < 1) throw new Error("Model view token allowance must be a positive integer.");
  const counts = new Map<string, number>();
  const unhelpful = new Set<string>();
  const lists = webLlmCapturedLists(evidence.elements);
  const startOf = (list: (typeof lists)[number]) => context.starts?.get(list.target) ?? 0;
  const countOf = (list: (typeof lists)[number]) => counts.get(list.target) ?? list.items.length - startOf(list);
  const render = () => webLlmLeanPageView(evidence, { source: context.source, starts: context.starts, shownItems: counts });
  const measure = (view: ReturnType<typeof render>) => {
    const measured = budget.estimateTokens(view.lines.map((line) => line.text).join("\n"));
    if (!Number.isSafeInteger(measured.estimatedTokens) || measured.estimatedTokens < 0 || measured.method.trim() === "") throw new Error("Model view estimator must report estimatedTokens and its method.");
    return measured;
  };
  let view = render();
  let measured = measure(view);
  while (measured.estimatedTokens > budget.tokenAllowance) {
    const available = lists.filter((list) => !unhelpful.has(list.target) && countOf(list) > 1)
      .sort((a, b) => countOf(b) - countOf(a));
    const list = available[0];
    if (!list) break;
    const prior = countOf(list);
    const reduced = Math.max(1, Math.floor(prior / 2));
    counts.set(list.target, reduced);
    const shortened = render();
    const estimate = measure(shortened);
    if (estimate.estimatedTokens >= measured.estimatedTokens) {
      counts.set(list.target, prior);
      unhelpful.add(list.target);
      continue;
    }
    view = shortened;
    measured = estimate;
    if (measured.estimatedTokens <= budget.tokenAllowance) {
      let low = reduced, high = prior - 1;
      while (low < high) {
        const middle = Math.ceil((low + high) / 2);
        counts.set(list.target, middle);
        const candidate = render();
        const estimate = measure(candidate);
        if (estimate.estimatedTokens <= budget.tokenAllowance) {
          low = middle;
          view = candidate;
          measured = estimate;
        }
        else high = middle - 1;
      }
      counts.set(list.target, low);
    }
  }
  view.preview = {
    allowanceEstimatedTokens: budget.tokenAllowance,
    estimatedTokens: measured.estimatedTokens,
    method: measured.method,
    scope: "view_text",
    overflow: measured.estimatedTokens > budget.tokenAllowance,
    lists: lists.map((list) => ({ list: list.target, capturedRecords: list.items.length, shownRecords: countOf(list), startIndex: startOf(list), endIndexExclusive: startOf(list) + countOf(list), nextStart: startOf(list) + countOf(list) < list.items.length ? startOf(list) + countOf(list) : null }))
  };
  return view;
}
