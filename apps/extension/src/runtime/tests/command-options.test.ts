// T1 coverage of command-options.ts: the browser-level parameters an action
// carries. The gateway mapping copies unmapped parameters into `options`
// verbatim, so these readers are the only thing standing between a raw
// parameter and the tab or frame an action is aimed at.

import assert from "node:assert/strict";
import { test } from "node:test";
import type { BrowserActionCommand } from "../../shared/protocol";
import {
  downloadRequestForAction,
  frameIdForAction,
  frameUrlPathForAction,
  opensNewTab,
  tabIdForAction,
  tabRequestForAction
} from "../command-options";

function command(overrides: Partial<BrowserActionCommand> = {}): BrowserActionCommand {
  return { commandId: "cmd-1", actionType: "web.browser.tab", ...overrides };
}

test("the frame an action names is read from the typed field first, then from browserFrameId", () => {
  assert.equal(frameIdForAction(command({ frameId: 3 })), 3);
  assert.equal(frameIdForAction(command({ options: { browserFrameId: 7 } })), 7);
  assert.equal(frameIdForAction(command({ frameId: 3, options: { browserFrameId: 7 } })), 3);
  // 0 is the top frame and must survive; undefined means "top frame only".
  assert.equal(frameIdForAction(command({ options: { browserFrameId: 0 } })), 0);
  assert.equal(frameIdForAction(command()), undefined);
});

test("a child frame's path is read from the typed field first, then from browserFrameUrlPath, and must be a bare pathname", () => {
  assert.equal(frameUrlPathForAction(command({ frameUrlPath: "/frames/pay" })), "/frames/pay");
  assert.equal(frameUrlPathForAction(command({ options: { browserFrameUrlPath: "/frames/pay" } })), "/frames/pay");
  assert.equal(frameUrlPathForAction(command({ frameUrlPath: "/typed", options: { browserFrameUrlPath: "/raw" } })), "/typed");
  assert.equal(frameUrlPathForAction(command()), undefined);
  // The domain's rule (`webAutomationUrlPath`): an origin, a query, a fragment or a protocol-relative host is not a path, so the action falls back to its id.
  for (const browserFrameUrlPath of ["", "frames/pay", "http://127.0.0.1:4174/frames/pay", "//127.0.0.1:4174/frames/pay", "/\\127.0.0.1:4174/pay", "/pay?token=x", "/pay#top", 3, null]) {
    assert.equal(frameUrlPathForAction(command({ options: { browserFrameUrlPath } as never })), undefined, String(browserFrameUrlPath));
  }
});

test("a malformed frame or tab id is refused rather than coerced", () => {
  for (const browserFrameId of [-1, 1.5, "2", null, true]) {
    assert.equal(frameIdForAction(command({ options: { browserFrameId } as never })), undefined, String(browserFrameId));
  }
  for (const browserTabId of [-1, 1.5, "2", null]) {
    assert.equal(tabIdForAction(command({ options: { browserTabId } as never })), undefined, String(browserTabId));
  }
});

test("the tab an action names is read from the typed field first, then from browserTabId", () => {
  assert.equal(tabIdForAction(command({ tabId: 4 })), 4);
  assert.equal(tabIdForAction(command({ options: { browserTabId: 9 } })), 9);
  assert.equal(tabIdForAction(command({ tabId: 4, options: { browserTabId: 9 } })), 4);
  assert.equal(tabIdForAction(command()), undefined);
});

test("navigate opens a new tab only when it was asked to", () => {
  assert.equal(opensNewTab(command({ newTab: true })), true);
  assert.equal(opensNewTab(command({ options: { newTab: true } })), true);
  assert.equal(opensNewTab(command({ newTab: false, options: { newTab: true } })), false);
  assert.equal(opensNewTab(command({ options: { newTab: "yes" } as never })), false);
  assert.equal(opensNewTab(command()), false);
});

test("a tab request is taken from the typed field when the domain supplies one", () => {
  const tab = { operation: "switch", tabId: 11 } as const;
  assert.deepEqual(tabRequestForAction(command({ tab, options: { operation: "close" } })), tab);
});

test("each tab operation is read from the raw parameters the gateway passed through", () => {
  assert.deepEqual(
    tabRequestForAction(command({ url: "https://example.test/", options: { operation: "open", active: false } })),
    { operation: "open", url: "https://example.test/", active: false }
  );
  assert.deepEqual(
    tabRequestForAction(command({ options: { operation: "switch", urlPattern: "checkout" } })),
    { operation: "switch", urlPattern: "checkout" }
  );
  assert.deepEqual(
    tabRequestForAction(command({ options: { operation: "close", tabId: 5 } })),
    { operation: "close", tabId: 5 }
  );
  assert.deepEqual(tabRequestForAction(command({ options: { operation: "open" } })), { operation: "open" });
});

test("an unknown or missing operation yields no tab request, so the action fails instead of guessing", () => {
  assert.equal(tabRequestForAction(command({ options: { operation: "reload" } })), undefined);
  assert.equal(tabRequestForAction(command({ options: {} })), undefined);
  assert.equal(tabRequestForAction(command()), undefined);
});

test("a download request takes its file name and timeout from wherever they arrived", () => {
  assert.deepEqual(
    downloadRequestForAction(command({ download: { filename: "report.pdf", timeoutMs: 5_000 } })),
    { filename: "report.pdf", timeoutMs: 5_000 }
  );
  assert.deepEqual(
    downloadRequestForAction(command({ options: { filename: "invoice.csv", timeoutMs: 2_000 } })),
    { filename: "invoice.csv", timeoutMs: 2_000 }
  );
  // The command's own timeout applies when the request carries none.
  assert.deepEqual(downloadRequestForAction(command({ timeoutMs: 8_000 })), { timeoutMs: 8_000 });
  // Waiting for any download to finish is a legitimate request.
  assert.deepEqual(downloadRequestForAction(command()), {});
});

test("environment action commands lift frameId from target.ref, new_tab, and switch url path/pattern", () => {
  assert.equal(frameIdForAction({ commandId: "c1", actionType: "web-automation.click", target: { ref: "4:node-9" } }), 4);
  assert.equal(opensNewTab({ commandId: "c2", actionType: "web-automation.navigate", url: "https://shop.example", options: { new_tab: true } }), true);
  assert.deepEqual(tabRequestForAction({ commandId: "c3", actionType: "web-automation.tab", options: { operation: "switch", url: "/orders" } }), { operation: "switch", urlPath: "/orders" });
  assert.deepEqual(tabRequestForAction({ commandId: "c4", actionType: "web-automation.tab", options: { operation: "switch", url: "https://shop.example/orders" } }), { operation: "switch", urlPattern: "https://shop.example/orders" });
});
