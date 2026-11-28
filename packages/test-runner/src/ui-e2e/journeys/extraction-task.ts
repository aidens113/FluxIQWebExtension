// The list the extraction journey picks, on a realistic scenario (`../realistic-selection.ts`).
//
// The everything store's cart page shows two lines on every fresh session -- the phone case and the batteries
// -- and nothing on it loads later or is reordered, so the picker's proposal can be judged against what the
// page itself holds. The scenario manifest's own extraction oracles describe the stores' workflows (a cart
// after two kettles were added, sixteen earbuds after a filter and a scroll), which no picker on a fresh page
// reads, so this task states its own: the two lines, as the page prints them.
import type { Page } from "@playwright/test";
import type { ExpectedExtraction } from "@fluxiq-web-extension/test-contracts";
import type { BrowserEvidenceRecorder } from "../../browser-evidence.js";
import { declineNotificationsPrompt, STORE_CART_PATH } from "./everything-store-page.js";

export type ExtractionTask = Readonly<{
  scenarioId: string;
  scenarioPath: string;
  /** A CSS selector for the items; the first is clicked as the example. */
  exampleItemSelector: string;
  expected: ExpectedExtraction;
  /** Clears what stands between the person and the list, before the recording starts so the Subflow holds the extract alone. */
  prepare(page: Page, evidence: BrowserEvidenceRecorder): Promise<void>;
}>;

export const CART_EXTRACTION_TASK: ExtractionTask = {
  scenarioId: "everything-store",
  scenarioPath: STORE_CART_PATH,
  exampleItemSelector: '[aria-label="Active Items"] [data-line]',
  expected: {
    step: "extract-cart-lines",
    count: 2,
    records: [
      { item: "Ridgeline Slim Case for Aurel 8 Pro, Shockproof Phone Case with Raised Edges, Midnight", quantity: "1", price: "$19.99" },
      { item: "Brightaisle Basics AA Alkaline Batteries, 48 Count", quantity: "1", price: "$17.49" },
    ],
  },
  prepare: (page, evidence) => declineNotificationsPrompt(page, evidence, "extraction-decline-notifications"),
};
