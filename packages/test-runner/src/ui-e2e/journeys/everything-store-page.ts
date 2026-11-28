// What the journeys do on the everything store's pages (`realistic-selection.ts` names the scenario):
// answering its notifications prompt and arming or restoring its `redesigned-header` rendering, the
// one drift the store offers. The store has no drift button on its page: its own pages carry the
// Scenario Lab's run token inside their module script (`fixtureClient`), and a variant is armed
// through the `POST /api/everything-store/set-mode` the page's own script uses. The token is read
// from the page and used in the page, never returned, logged or written anywhere.
import type { Page } from "@playwright/test";
import type { BrowserEvidenceRecorder } from "../../browser-evidence.js";
import { RunnerFailure } from "../../failure.js";

/** The store's start page, and the path of its search results (a first search is met by the browser check at the same path). */
export const STORE_START_PATH = "/scenarios/everything-store/";
export const STORE_SEARCH_PATH = "/scenarios/everything-store/s";
/** The store's cart page: its two lines are the same on every fresh session. */
export const STORE_CART_PATH = "/scenarios/everything-store/cart";

export type StoreMode = "baseline" | "redesigned-header";

/** Answers the notifications prompt the store raises four seconds after a page loads: its backdrop covers the page until it is answered. */
export async function declineNotificationsPrompt(page: Page, evidence: BrowserEvidenceRecorder, stepId = "store-decline-notifications"): Promise<void> {
  await evidence.step("scenario", stepId, "Decline the notifications prompt", async () => {
    await page.getByRole("dialog", { name: "Never miss a deal" }).waitFor({ timeout: 20_000 });
    await page.getByRole("button", { name: "Not now" }).click();
  });
}

/** Sets the store's rendering mode through its own mutate endpoint, then reloads the page so it is drawn in that mode. */
export async function setStoreMode(page: Page, evidence: BrowserEvidenceRecorder, mode: StoreMode, stepId: string, label: string): Promise<void> {
  await evidence.step("scenario", stepId, label, async () => {
    const outcome = await page.evaluate(async (requested: string) => {
      const scope = globalThis as unknown as { document: { querySelectorAll(selector: string): ArrayLike<{ textContent: string | null }> }; fetch: (url: string, init: unknown) => Promise<{ ok: boolean; status: number }> };
      let token: string | undefined;
      for (const script of Array.from(scope.document.querySelectorAll('script[type="module"]'))) {
        token = /const runToken = "([A-Za-z0-9_-]+)"/u.exec(script.textContent ?? "")?.[1];
        if (token) break;
      }
      if (!token) return { ok: false, status: 0 };
      const response = await scope.fetch("/api/everything-store/set-mode", { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: JSON.stringify({ mode: requested }) });
      return { ok: response.ok, status: response.status };
    }, mode);
    if (!outcome.ok) throw new RunnerFailure("fixture.invalid", "The store did not accept its rendering mode", { details: { reasonCode: "store.mode_not_set", mode, status: outcome.status } });
    await page.reload({ waitUntil: "domcontentloaded" });
  });
}
