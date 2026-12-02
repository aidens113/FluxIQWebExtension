// Live-browser proof that the web domain's state digests follow a real page.
//
// Every observation and action goes through the real content-script bundle
// against a real Chromium DOM, driven as a FluxNode drives it: the domain's
// evidence runtime runs one node per call and reports the state digest it took
// before and after. The sequence opens the wrong disclosure, closes it, then
// opens the right one. A digest must be stable across a call that changed
// nothing, different after one that did, and must return to its earlier value
// when a press is undone; that is what lets the offline engine and the replay
// tell an undo from progress.
//
// The disclosures are the local classifieds site's own folded filter panels on
// its results page (t730 moved the row off a synthetic page): "Date listed" is
// the wrong one and "Item condition" the right one, whose condition boxes are
// the control looked for. Cookies and the notifications prompt are answered
// first through the site's `/api`, as a returning visitor has them, so no
// prompt lands between two digests.
//
// This spec once proved Core's recovery exploration and its step reducer (the
// dropped steps, the one replayable press). That machinery no longer exists in
// Core, so those assertions went with it; the reduction is Core's to test from
// digests like these.

import type { Page } from "@playwright/test";
import type { JsonObject } from "fluxiq/core";
import {
  createWebAutomationLlmEvidenceRuntime,
  WEB_LLM_RUN_NODE_TOOL_ID,
  type WebLlmEvidenceGateway
} from "@fluxiq-web-extension/domain";
import { expect, test } from "../../../index.js";
import type { ContentHarness } from "../../../index.js";

const PROJECT_ID = "project.live-state-digest";
const FLOW_ID = "flow.live-state-digest";

/** The two folded filter panels: the words on each toggle, and its line in the page view the model reads. */
const WRONG = { words: "Date listed", line: "Date listed ▾" };
const RIGHT = { words: "Item condition", line: "Item condition ▾" };

/** Sends one of the site's own state operations, as its page script does. */
async function mutate(harness: ContentHarness, operation: string, payload: Record<string, unknown>): Promise<void> {
  const response = await fetch(`${harness.lab.origin}/api/${harness.scenarioId}/${operation}`, {
    method: "POST",
    headers: { authorization: `Bearer ${harness.lab.runToken}`, "content-type": "application/json" },
    body: JSON.stringify(payload)
  });
  if (!response.ok) throw new Error(`${harness.scenarioId} answered ${response.status} to ${operation}.`);
}

test("state digests follow a live page change, its reversal, and the next change", async ({ openHarness, page }) => {
  test.setTimeout(120_000);
  const harness = await openHarness("local-classifieds");
  await mutate(harness, "consent", { choice: "all" });
  await mutate(harness, "notifications", { choice: "not-now" });
  await page.goto(new URL("/scenarios/local-classifieds/search/?query=bike", harness.lab.origin).href);
  const wrong = page.locator("[role=button][aria-controls]", { hasText: WRONG.words });
  const right = page.locator("[role=button][aria-controls]", { hasText: RIGHT.words });
  const panelOf = async (toggle: typeof wrong) => page.locator(`[id="${await toggle.getAttribute("aria-controls")}"]`);
  await loadWholeFeed(page);
  await expect(await panelOf(wrong)).toBeHidden();
  await expect(await panelOf(right)).toBeHidden();

  let command = 0;
  const gateway: WebLlmEvidenceGateway = {
    eligibleSessionIds: () => ["session.live-browser"],
    executeAction: async (_sessionId, request) => {
      const reply = await harness.runAction({
        commandId: `live-state-digest.${++command}`,
        actionType: request.actionType,
        ...request.parameters
      } as Parameters<typeof harness.runAction>[0]);
      const snapshot = reply.snapshot === undefined
        ? undefined
        : JSON.parse(JSON.stringify(reply.snapshot)) as JsonObject;
      return {
        status: reply.status,
        ...(snapshot ? { payload: { snapshot } } : {}),
        ...(reply.status === "failed" && typeof reply.message === "string" ? { error: reply.message } : {})
      };
    }
  };
  const runtime = createWebAutomationLlmEvidenceRuntime(gateway);
  let call = 0;
  const run = (node: string, parameters: JsonObject) => runtime.executeTool({
    projectId: PROJECT_ID,
    flowId: FLOW_ID,
    callId: `call.${++call}`,
    toolId: WEB_LLM_RUN_NODE_TOOL_ID,
    value: { node, parameters, consequences: [] },
    permission: async () => ({ permitted: true })
  });
  const press = (name: string, previous: unknown) => run("web.output.dom-click", { target: { handle: targetNamed(previous, name) } });

  const inspect = await run("web.output.dom-capture_snapshot", {});
  const openWrong = await press(WRONG.line, inspect);
  const closeWrong = await press(WRONG.line, openWrong);
  const openRight = await press(RIGHT.line, closeWrong);

  const [, wrongOpened, wrongClosed, rightOpened] = [inspect, openWrong, closeWrong, openRight].map((step) => {
    const digests = step.stateDigests;
    expect(digests?.before, JSON.stringify(digests)).toEqual(expect.any(String));
    expect(digests?.after, JSON.stringify(digests)).toEqual(expect.any(String));
    return digests as { before: string; after: string };
  }) as Array<{ before: string; after: string }>;
  // A press that opens a panel changes the page's state; the press that closes it brings it back.
  expect(wrongOpened!.before).not.toBe(wrongOpened!.after);
  expect(wrongClosed!.before).toBe(wrongOpened!.after);
  expect(wrongClosed!.after).toBe(wrongOpened!.before);
  // The next press starts from the state the undo left, and changes it again.
  expect(rightOpened!.before).toBe(wrongClosed!.after);
  expect(rightOpened!.after).not.toBe(rightOpened!.before);
  expect(rightOpened!.after).not.toBe(wrongOpened!.after);

  await expect(await panelOf(wrong)).toBeHidden();
  await expect(await panelOf(right)).toBeVisible();
  await expect((await panelOf(right)).getByRole("checkbox", { name: "New", exact: true })).toBeVisible();
});

/**
 * Scrolls the results feed to its end, as a person reading it would, so no
 * batch arrives between two digests when a press scrolls a toggle into view.
 * One batch per list fails once and offers "Try again", which is pressed.
 */
async function loadWholeFeed(page: Page): Promise<void> {
  const listings = page.locator("section[aria-label=\"Collection of Marketplace items\"] a[href]");
  await expect(listings.first()).toBeVisible();
  let unchanged = 0;
  let seen = -1;
  while (unchanged < 3) {
    const retry = page.locator("span", { hasText: /^Try again$/u });
    if (await retry.count()) await retry.first().click();
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await page.waitForTimeout(700);
    const count = await listings.count();
    unchanged = count === seen && !(await retry.count()) ? unchanged + 1 : 0;
    seen = count;
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(300);
}

/**
 * The handle the latest page view prints for a named control. The model reads
 * the page as lines such as `t62 button "Item condition ▾" closed`, and the
 * handles renumber every capture, so only the newest view counts.
 */
function targetNamed(value: unknown, name: string): string {
  const views: string[] = [];
  collectPageViews(value, views);
  const view = views.at(-1);
  const quoted = JSON.stringify(name).replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
  const found = view?.match(new RegExp(`^(t\\d+) [a-z][^"\\n]* ${quoted}`, "mu"))?.[1];
  if (!found) throw new Error(`Live exploration evidence did not contain ${name}.`);
  return found;
}

function collectPageViews(value: unknown, views: string[]): void {
  if (!value || typeof value !== "object") return;
  if (Array.isArray(value)) {
    for (const item of value) collectPageViews(item, views);
    return;
  }
  for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
    if (key === "page" && typeof nested === "string") views.push(nested);
    else collectPageViews(nested, views);
  }
}
