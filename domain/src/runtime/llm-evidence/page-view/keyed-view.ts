// The page as a model is shown it (t1036, P-b): the page's key and its lines in
// page order. The key is what makes two captures "the same page"
// (`./location-key.ts`); Core delivers the latest whole declared current view
// at each decision. The lines' texts,
// joined by "\n", are the page text (`./joined-text.ts`).

import type { WebLlmPageLine } from "./keyed-line";

/** A page view: its key and its keyed lines. */
export type WebLlmPageView = {
  key: string;
  lines: WebLlmPageLine[];
  source?: string;
  preview?: {
    allowanceEstimatedTokens: number;
    estimatedTokens: number;
    method: string;
    scope: "view_text";
    overflow: boolean;
    lists: Array<{ list: string; capturedRecords: number; shownRecords: number; startIndex: number; endIndexExclusive: number; nextStart: number | null }>;
  };
};
