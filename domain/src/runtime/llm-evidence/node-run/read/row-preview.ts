// The rows a read returns, as the model is shown them: every row while they fit
// the model-view token allowance, then counts (t1122).
//
// Since t1106 a read answered the model with its capture's receipt and counts
// only, and its rows stayed in the private capture. That kept the capture
// whole, which the user asked for ("Preview limits never limit captured data",
// 2026-11-28), but it also left the model blind to what it read: it could not
// tell a wrong column from a right one, nor follow an address only a row held
// (the shown-address rule, `../shown-addresses.ts`, counts only what the model
// was shown). The same rule says how much to show: "we can cap it by tokens
// before collapsing a list", "show a full list while it fits", and the model
// should be "testing flows first, then seeing the output to see if it matches
// what user wants".
//
// So the rows the read returns to the Flow -- its selected rows where the read
// selected, else every captured row -- are shown in order, each screened as
// every read value is (`./screened.ts`), for as long as their estimated tokens
// fit the allowance (`../../page-view/lean/allowance.ts`). A row that does not
// fit ends the preview; nothing is cut inside a row. The counts say how many
// were shown and how many were not, and the estimate is named as one. Only the
// model's view is bounded: the capture, the rows the Flow carries, replay and
// the saved result keep every row.
//
// The rows come only from the private capture this domain attached to the
// trusted answer (`automationStudioDatasetCaptureData`), never from a value the
// client sent beside it, so an unknown client field or getter still cannot
// supply model evidence (`docs/architecture/dataset-captures.md`).

import type { JsonValue } from "fluxiq/core";
import type { WebAutomationReadPreview } from "../../../../actions/extraction";
import type { WebLlmViewProjectionOptions } from "../../page-view";
import { present } from "../../present";
import { webNodeScreenedReadValue } from "./screened";

/** A read's counts as the model is shown them, with the rows that fit and the estimate they were measured by. */
export type WebNodeReadRowPreview = WebAutomationReadPreview & {
  estimate: { allowanceEstimatedTokens: number; estimatedTokens: number; method: string };
  /** Present only when rows were left out: what the counts mean and what to do without the rest. */
  note?: string | undefined;
};

/** `preview`'s counts with the leading rows of `rows` that fit `allowance`, screened, and the estimate (header). */
export function webNodeReadRowPreview(preview: WebAutomationReadPreview, rows: readonly JsonValue[], allowance: WebLlmViewProjectionOptions): WebNodeReadRowPreview {
  const values: JsonValue[] = [];
  // `[` and `]`, then each row and its separator: the sum is never less than the estimate of the whole.
  let spent = allowance.estimateTokens("[]").estimatedTokens;
  for (const row of rows) {
    const screened = webNodeScreenedReadValue(row);
    const cost = allowance.estimateTokens(`${JSON.stringify(screened)},`).estimatedTokens;
    if (spent + cost > allowance.tokenAllowance) break;
    spent += cost;
    values.push(screened);
  }
  const measured = allowance.estimateTokens(JSON.stringify(values));
  const omittedCount = rows.length - values.length;
  return present<WebNodeReadRowPreview>({
    kind: preview.kind,
    countKind: preview.countKind,
    totalCount: preview.totalCount,
    selectedCount: preview.selectedCount,
    sampledCount: values.length,
    omittedCount,
    values,
    estimate: { allowanceEstimatedTokens: allowance.tokenAllowance, estimatedTokens: measured.estimatedTokens, method: measured.method },
    note: omittedCount > 0 ? omittedNote(values.length, rows.length, allowance.tokenAllowance) : undefined
  });
}

/** Generic words: they name no site, task or field. */
function omittedNote(shown: number, total: number, allowance: number): string {
  return `values are the first ${shown} of the ${total} rows this read returns, as many as fit an estimated ${allowance}-token allowance. `
    + "Every row is captured and passed on whole. Write the Flow for all of them, run it, then check its output against the request.";
}
