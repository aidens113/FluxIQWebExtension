import assert from "node:assert/strict";
import test from "node:test";
import { checkEnvironmentView, environmentViewSchema, type Environment } from "@fluxiq/contracts/environment-nodes";
import { WEB_AUTOMATION_FAILURE_CODES, webAutomationFailureRecord } from "@fluxiq-web-extension/domain/client";
import {
  clearActionUrlDiff,
  clearNoticeLedger,
  computeSemanticUrlDiff,
  ensureNoticeObserver,
  readActionUrlDiff,
  readLastObservedUrl,
  readRecentNotices,
  recordActionUrlStart,
  recordActionUrlTransition
} from "..";
import { captureEnvironmentView } from "../../environment-view";
import { createTestDocument, withTestDom, type TestDocument, type TestElement } from "../../environment-view/tests/dom-harness";
import { ownedUiHosts } from "../../owned-ui";
import { executeContentAction, type ContentActionDependencies } from "../../actions";
import type { BrowserActionCommand, BrowserActionResult } from "../../types";

type FakeMutationRecord = {
  type: "childList" | "characterData" | "attributes";
  target: unknown;
  addedNodes: unknown[];
  removedNodes: unknown[];
  attributeName?: string | null;
};

type ObserverHarness = {
  deliver(records: FakeMutationRecord[]): void;
  enqueue(records: FakeMutationRecord[]): void;
  observedTargets: unknown[];
  disconnectCount: number;
};

const TEST_WEB_ENV = {
  id: "web",
  name: "Web",
  attributes: {},
  actions: Object.fromEntries([
    "click", "hover", "type", "clear", "select", "check", "upload",
    "keypress", "scroll", "read", "read_list", "next_page", "navigate",
    "back", "tab", "dialog", "download", "wait_for_text"
  ].map((name) => [name, { description: name }]))
} as unknown as Environment;

function withFakeObserver<T>(doc: TestDocument, fn: (harness: ObserverHarness) => T): T {
  let callback: ((records: MutationRecord[]) => void) | undefined;
  let pending: FakeMutationRecord[] = [];
  const harness: ObserverHarness = {
    observedTargets: [],
    disconnectCount: 0,
    deliver(records) {
      callback?.(records as unknown as MutationRecord[]);
    },
    enqueue(records) {
      pending.push(...records);
    }
  };
  const globals = globalThis as unknown as Record<string, unknown>;
  const prevObserver = Object.getOwnPropertyDescriptor(globals, "MutationObserver");
  class FakeMutationObserver {
    constructor(cb: (records: MutationRecord[]) => void) {
      callback = cb;
    }
    observe(target: unknown): void {
      harness.observedTargets.push(target);
    }
    disconnect(): void {
      harness.disconnectCount += 1;
    }
    takeRecords(): MutationRecord[] {
      const out = pending;
      pending = [];
      return out as unknown as MutationRecord[];
    }
  }
  const cleanup = () => {
    clearNoticeLedger();
    clearActionUrlDiff();
    if (prevObserver) Object.defineProperty(globals, "MutationObserver", prevObserver);
    else Reflect.deleteProperty(globals, "MutationObserver");
  };
  Object.defineProperty(globals, "MutationObserver", { configurable: true, writable: true, value: FakeMutationObserver });
  let asyncResult = false;
  try {
    const out = withTestDom(doc, () => fn(harness));
    if (out instanceof Promise) {
      asyncResult = true;
      return out.finally(cleanup) as T;
    }
    return out;
  } finally {
    if (!asyncResult) cleanup();
  }
}

const DOM_GLOBAL_KEYS = [
  "Node", "NodeFilter", "Element", "HTMLElement", "HTMLInputElement",
  "HTMLTextAreaElement", "HTMLSelectElement", "HTMLOptionElement",
  "HTMLAnchorElement", "HTMLDialogElement", "HTMLTableElement",
  "HTMLTableRowElement", "HTMLTableCellElement", "ShadowRoot", "Document",
  "document", "window", "location", "history", "CSS", "getComputedStyle"
] as const;

async function withFakeObserverAsync<T>(doc: TestDocument, fn: (harness: ObserverHarness) => Promise<T>): Promise<T> {
  const globals = globalThis as unknown as Record<string, unknown>;
  const prev = new Map(DOM_GLOBAL_KEYS.map((k) => [k, Object.getOwnPropertyDescriptor(globals, k)]));
  const prevObserver = Object.getOwnPropertyDescriptor(globals, "MutationObserver");
  let captured: Record<string, unknown> = {};
  withTestDom(doc, () => {
    captured = Object.fromEntries(DOM_GLOBAL_KEYS.map((k) => [k, globals[k]]));
  });
  let callback: ((records: MutationRecord[]) => void) | undefined;
  let pending: FakeMutationRecord[] = [];
  const harness: ObserverHarness = {
    observedTargets: [],
    disconnectCount: 0,
    deliver(records) { callback?.(records as unknown as MutationRecord[]); },
    enqueue(records) { pending.push(...records); }
  };
  class FakeMutationObserver {
    constructor(cb: (records: MutationRecord[]) => void) { callback = cb; }
    observe(target: unknown): void { harness.observedTargets.push(target); }
    disconnect(): void { harness.disconnectCount += 1; }
    takeRecords(): MutationRecord[] {
      const out = pending;
      pending = [];
      return out as unknown as MutationRecord[];
    }
  }
  for (const [k, v] of Object.entries(captured)) Object.defineProperty(globals, k, { configurable: true, writable: true, value: v });
  Object.defineProperty(globals, "MutationObserver", { configurable: true, writable: true, value: FakeMutationObserver });
  try {
    return await fn(harness);
  } finally {
    clearNoticeLedger();
    clearActionUrlDiff();
    for (const [k, desc] of prev) {
      if (desc) Object.defineProperty(globals, k, desc);
      else Reflect.deleteProperty(globals, k);
    }
    if (prevObserver) Object.defineProperty(globals, "MutationObserver", prevObserver);
    else Reflect.deleteProperty(globals, "MutationObserver");
  }
}

function addChildRecord(target: unknown, addedNodes: unknown[]): FakeMutationRecord {
  return { type: "childList", target, addedNodes, removedNodes: [] };
}

test("notice ledger captures live-region additions, characterData, nested toasts, sr-only regions, and role promotions", () => {
  const doc = createTestDocument("https://shop.test/", "Shop");
  const polite = doc.el("div", { "aria-live": "polite" }, []);
  const srOnly = doc.el("div", { class: "sr-only", "aria-live": "assertive" }, ["Filter applied"]);
  srOnly.stubRect = { left: -9999, top: 0, right: -9998, bottom: 1, width: 1, height: 1, x: -9999, y: 0 };
  const wrapper = doc.el("div", {}, [doc.el("div", { role: "status" }, ["No results found"])]);
  const toast = doc.el("div", { role: "alert" }, ["Added to cart"]);
  const promoted = doc.el("div", { role: "alert" }, ["Invalid zip code"]);
  doc.body.appendChild(polite);
  doc.body.appendChild(srOnly);
  doc.body.appendChild(wrapper);
  doc.body.appendChild(toast);
  doc.body.appendChild(promoted);

  withFakeObserver(doc, (harness) => {
    ensureNoticeObserver(doc as unknown as Document);
    ensureNoticeObserver(doc as unknown as Document);
    assert.equal(harness.observedTargets.length, 1, "observer attaches once per document");

    polite.appendChild(doc.el("span", {}, ["Saved changes"]));
    harness.enqueue([
      addChildRecord(polite, [polite.children[0]!]),
      addChildRecord(doc.body, [wrapper]),
      addChildRecord(doc.body, [toast]),
      { type: "characterData", target: srOnly.childNodes[0]!, addedNodes: [], removedNodes: [] },
      { type: "attributes", target: promoted, addedNodes: [], removedNodes: [], attributeName: "role" }
    ]);

    const notices = readRecentNotices(Date.now());
    assert.deepEqual(notices, [
      "Saved changes",
      "No results found",
      "Added to cart",
      "Filter applied",
      "Invalid zip code"
    ]);
  });
});

test("notice ledger ignores aria-live=off, hidden, disconnected, owned-UI hosts, and oversized containers", () => {
  const doc = createTestDocument("https://shop.test/", "Shop");
  const off = doc.el("div", { "aria-live": "off" }, ["Should ignore off"]);
  const nestedOff = doc.el("div", { "aria-live": "polite" }, [doc.el("span", { "aria-live": "off" }, ["Nested off"])]);
  const hiddenAttr = doc.el("div", { role: "alert", hidden: "" }, ["Hidden attr"]);
  const ariaHidden = doc.el("div", { role: "status", "aria-hidden": "true" }, ["Aria hidden"]);
  const styleHidden = doc.el("div", { role: "alert" }, ["Display none"]);
  styleHidden.stubStyle = { display: "none", visibility: "visible" };
  const disconnected = doc.el("div", { role: "alert" }, ["Detached toast"]);
  const oversized = doc.el("div", { role: "status" }, ["Word ".repeat(90)]);
  const ownedHost = doc.el("div", { role: "alert" }, []);
  ownedUiHosts.registerClosed(ownedHost as unknown as Element, { host: ownedHost as unknown as Element, mode: "closed" });

  doc.body.appendChild(off);
  doc.body.appendChild(nestedOff);
  doc.body.appendChild(hiddenAttr);
  doc.body.appendChild(ariaHidden);
  doc.body.appendChild(styleHidden);
  doc.body.appendChild(oversized);
  doc.body.appendChild(ownedHost);

  withFakeObserver(doc, (harness) => {
    ensureNoticeObserver(doc as unknown as Document);
    harness.enqueue([
      addChildRecord(doc.body, [off]),
      addChildRecord(nestedOff, [nestedOff.children[0]!]),
      addChildRecord(doc.body, [hiddenAttr]),
      addChildRecord(doc.body, [ariaHidden]),
      addChildRecord(doc.body, [styleHidden]),
      addChildRecord(doc.body, [disconnected]),
      addChildRecord(doc.body, [oversized]),
      addChildRecord(doc.body, [ownedHost])
    ]);
    assert.deepEqual(readRecentNotices(Date.now()), []);
  });
});

test("notice ledger deduplicates, caps at 5 distinct notices, expires after 10s, and truncates long valid notices", () => {
  const doc = createTestDocument("https://shop.test/", "Shop");
  const alert = doc.el("div", { role: "alert" }, []);
  doc.body.appendChild(alert);

  withFakeObserver(doc, (harness) => {
    const pushAlert = (text: string, nowMs: number) => {
      alert.childNodes.length = 0;
      alert.appendChild(doc.el("span", {}, [text]));
      harness.enqueue([addChildRecord(alert, [alert.children[0]!])]);
      return readRecentNotices(nowMs);
    };

    ensureNoticeObserver(doc as unknown as Document);
    assert.deepEqual(pushAlert("Notice 1", 1000), ["Notice 1"]);
    assert.deepEqual(pushAlert("Notice 2", 2000), ["Notice 1", "Notice 2"]);
    assert.deepEqual(pushAlert("Notice 1", 3000), ["Notice 2", "Notice 1"]);
    pushAlert("Notice 3", 4000);
    pushAlert("Notice 4", 5000);
    pushAlert("Notice 5", 6000);
    assert.deepEqual(pushAlert("Notice 6", 7000), ["Notice 1", "Notice 3", "Notice 4", "Notice 5", "Notice 6"]);

    // Notice 1 was refreshed at 3000ms -> expires after 13000ms.
    assert.deepEqual(readRecentNotices(13_000), ["Notice 1", "Notice 3", "Notice 4", "Notice 5", "Notice 6"]);
    assert.deepEqual(readRecentNotices(13_500), ["Notice 3", "Notice 4", "Notice 5", "Notice 6"]);
    assert.deepEqual(readRecentNotices(18_000), []);

    const longMessage = `Checkout warning: ${"please verify your shipping options ".repeat(6)}now`;
    const truncated = pushAlert(longMessage, 20_000);
    assert.equal(truncated.length, 1);
    assert.ok(truncated[0]!.length <= 160);
    assert.ok(truncated[0]!.endsWith("…"));
  });
});

test("notice ledger screens out secrets and PII while keeping benign notices and stripping nested sensitive inputs", () => {
  const doc = createTestDocument("https://shop.test/", "Shop");
  const alert = doc.el("div", { role: "alert" }, []);
  doc.body.appendChild(alert);

  const unsafeNotices = [
    "Verification sent to alice@example.com",
    "Header Bearer eyJhbGciOiJIUzI1NiJ9.abcdefghi.jklmnop rejected",
    "Invalid password: hunter2",
    "Session token=abc123456",
    "Your verification code is 482910",
    "Card 4111-1111-1111-1111 declined",
    "API key sk_live_1234567890abcdef saved",
    "SSN 123-45-6789 mismatch",
    "Call 555-123-4567 for help",
    "Redirect https://user:pass@shop.test/home failed",
    "Bad URL /callback?access_token=xyz123",
    "Checksum 0123456789abcdef0123456789abcdef failed",
    "Nonce aB3dE5fG7hI9jK1lM3nO5pQ7 invalid"
  ];
  const safeNotices = [
    "Added to cart",
    "Incorrect password. Try again.",
    "Order #849201 confirmed",
    "Product_with_a_long_slug_name updated to version 2"
  ];

  withFakeObserver(doc, (harness) => {
    ensureNoticeObserver(doc as unknown as Document);
    for (const bad of unsafeNotices) {
      alert.childNodes.length = 0;
      alert.appendChild(doc.el("span", {}, [bad]));
      harness.enqueue([addChildRecord(alert, [alert.children[0]!])]);
      assert.deepEqual(readRecentNotices(1000), [], `should drop unsafe notice: ${bad}`);
    }

    // Live region wrapping a password/data-sensitive subtree drops only the sensitive descendant text.
    alert.childNodes.length = 0;
    alert.appendChild(doc.el("span", {}, ["Field updated "]));
    alert.appendChild(doc.el("textarea", { "data-sensitive": "true" }, ["top-secret-phrase"]));
    harness.enqueue([addChildRecord(alert, [alert.children[0]!, alert.children[1]!])]);
    assert.deepEqual(readRecentNotices(1500), ["Field updated"]);

    // Live region inside a sensitive control is completely dropped.
    const sensitiveWrap = doc.el("div", { "data-sensitive": "true" }, [
      doc.el("div", { role: "status" }, ["Sensitive container notice"])
    ]);
    doc.body.appendChild(sensitiveWrap);
    harness.enqueue([addChildRecord(sensitiveWrap, [sensitiveWrap.children[0]!])]);
    assert.deepEqual(readRecentNotices(1600), ["Field updated"]);

    clearNoticeLedger();
    ensureNoticeObserver(doc as unknown as Document);
    for (const good of safeNotices) {
      alert.childNodes.length = 0;
      alert.appendChild(doc.el("span", {}, [good]));
      harness.enqueue([addChildRecord(alert, [alert.children[0]!])]);
      readRecentNotices(2000);
    }
    assert.deepEqual(readRecentNotices(2000), safeNotices);
  });
});

test("computeSemanticUrlDiff formats path, query, and safe hash deltas while stripping tracking and secret params", () => {
  assert.equal(
    computeSemanticUrlDiff(
      "https://shop.test/search?q=catan&page=1",
      "https://shop.test/search?q=catan&sort=price_asc&page=2"
    ),
    "+sort=price_asc, page: 1->2"
  );
  assert.equal(
    computeSemanticUrlDiff("https://shop.test/", "https://shop.test/search?q=catan"),
    "path: / -> /search (+q=catan)"
  );
  assert.equal(
    computeSemanticUrlDiff("https://shop.test/search?q=catan&sort=asc", "https://shop.test/search?q=catan"),
    "-sort"
  );
  assert.equal(
    computeSemanticUrlDiff("https://shop.test/items?state=CA", "https://shop.test/items?state=NY&in_stock="),
    "state: CA->NY, +in_stock"
  );
  assert.equal(
    computeSemanticUrlDiff("https://shop.test/items?brand=sony", "https://shop.test/items?brand=sony&brand=lg"),
    "brand: sony->sony|lg"
  );
  assert.equal(
    computeSemanticUrlDiff("https://a.test/foo", "https://b.test/bar"),
    "path: /foo -> https://b.test/bar"
  );

  // Tracking / UTM / session / auth / secret / PII params only -> undefined.
  assert.equal(
    computeSemanticUrlDiff(
      "https://shop.test/search?q=catan&utm_source=email&session=old1",
      "https://shop.test/search?q=catan&utm_source=social&fbclid=xyz&gclid=123&token=sec&accessToken=abc&api_key=k&session=new2&sid=9&oauth_state=z&csrf=c"
    ),
    undefined
  );

  // Unsafe values in semantic params are omitted symmetrically without leaking.
  assert.equal(
    computeSemanticUrlDiff(
      "https://shop.test/search?q=alice@example.com",
      "https://shop.test/search?q=catan"
    ),
    undefined
  );
  assert.equal(
    computeSemanticUrlDiff(
      "https://shop.test/search?q=catan",
      "https://shop.test/search?q=alice@example.com"
    ),
    undefined
  );
  assert.equal(
    computeSemanticUrlDiff(
      "https://shop.test/search?next=https://other.test?token=111",
      "https://shop.test/search?next=https://other.test?token=222"
    ),
    undefined
  );

  // Sensitive path segment redacted.
  assert.equal(
    computeSemanticUrlDiff("https://app.test/home", "https://app.test/users/alice@example.com/profile"),
    "path: /home -> /users/(redacted)/profile"
  );

  // Safe hash vs unsafe OAuth fragment.
  assert.equal(
    computeSemanticUrlDiff("https://spa.test/docs", "https://spa.test/docs#/install"),
    "hash: (none) -> #/install"
  );
  assert.equal(
    computeSemanticUrlDiff("https://spa.test/callback", "https://spa.test/callback#access_token=secret123"),
    undefined
  );

  // Invalid / non-http(s) URLs ignored.
  assert.equal(computeSemanticUrlDiff("javascript:alert(1)", "https://shop.test/"), undefined);
  assert.equal(computeSemanticUrlDiff("not-a-url", "https://shop.test/"), undefined);

  // Many changed params summarized cleanly.
  const manyDiff = computeSemanticUrlDiff(
    "https://shop.test/s",
    "https://shop.test/s?a=1&b=2&c=3&d=4&e=5&f=6&g=7&h=8"
  );
  assert.equal(manyDiff, "+a=1, +b=2, +c=3, +d=4, +e=5, +f=6 (+2 more)");
});

test("recordActionUrlTransition tracks lastObservedUrl, recomputes same-origin SPA push, and isolates cross-origin", () => {
  clearActionUrlDiff();
  recordActionUrlStart("https://shop.test/search?q=catan&page=1");
  assert.equal(readLastObservedUrl(), "https://shop.test/search?q=catan&page=1");
  assert.equal(readActionUrlDiff("https://shop.test/search?q=catan&page=1"), undefined);

  const diff = recordActionUrlTransition(
    "https://shop.test/search?q=catan&page=1",
    "https://shop.test/search?q=catan&page=2"
  );
  assert.equal(diff, "page: 1->2");
  assert.equal(readLastObservedUrl(), "https://shop.test/search?q=catan&page=2");
  assert.equal(readActionUrlDiff("https://shop.test/search?q=catan&page=2"), "page: 1->2");
  assert.equal(readActionUrlDiff("https://shop.test/search?q=catan&page=2&sort=price_asc"), "page: 1->2, +sort=price_asc");
  assert.equal(readActionUrlDiff("https://other.test/login"), undefined);
  clearActionUrlDiff();
});

test("captureEnvironmentView and executeContentAction surface compact notices and urlDiff and clear stale urlDiff", async () => {
  const doc = createTestDocument("https://shop.test/search?q=catan&page=1", "Search");
  const nextBtn = doc.el("button", { id: "next-page" }, ["Next"]);
  const live = doc.el("div", { role: "status" }, []);
  doc.body.appendChild(nextBtn);
  doc.body.appendChild(live);

  await withFakeObserverAsync(doc, async (harness) => {
    const emptyView = captureEnvironmentView({ frameId: 0 });
    assert.equal(emptyView.context?.notices, undefined);
    assert.equal(emptyView.context?.urlDiff, undefined);
    assert.equal(checkEnvironmentView(TEST_WEB_ENV, emptyView).ok, true);
    environmentViewSchema.parse(JSON.parse(JSON.stringify(emptyView)));

    const deps = (onWait: () => void): ContentActionDependencies =>
      new Proxy({
        failure: (action: BrowserActionCommand, error: unknown, startedAt: number): BrowserActionResult => ({
          commandId: action.commandId,
          actionType: action.actionType,
          status: "failed",
          validation: { status: "none", reason: "not-yet-validated" },
          message: error instanceof Error ? error.message : String(error),
          failure: webAutomationFailureRecord(WEB_AUTOMATION_FAILURE_CODES.ACTION_FAILED, { actual: String(error) }),
          startedAt,
          finishedAt: startedAt + 1
        }),
        waitForCondition: async (request) => {
          onWait();
          return { ok: true, condition: request.condition, actual: "Filter applied", waitedMs: 0 };
        },
        captureSnapshot: () => ({ url: doc.location.href, title: doc.title, viewport: { width: 1280, height: 800, scrollX: 0, scrollY: 0 }, interactiveElements: [] }) as ReturnType<ContentActionDependencies["captureSnapshot"]>,
        captureView: (options) => captureEnvironmentView({ frameId: 0, settled: options?.settled }),
        success: (action, startedAt, message, validation) => ({
          commandId: action.commandId,
          actionType: action.actionType,
          status: "succeeded",
          message,
          validation,
          startedAt,
          finishedAt: startedAt + 1
        })
      } as unknown as ContentActionDependencies, {
        get(target, prop) {
          const found = (target as unknown as Record<string | symbol, unknown>)[prop];
          if (found !== undefined || typeof prop === "symbol" || prop === "progress") return found;
          return () => undefined;
        }
      });

    const navResult = await executeContentAction(
      { commandId: "cmd-nav", actionType: "web-automation.wait_for_text", parameters: { text: "Filter applied" }, timeoutMs: 400 } as unknown as BrowserActionCommand,
      deps(() => {
        doc.location.href = "https://shop.test/search?q=catan&sort=price_asc&page=2&utm_source=nav";
        live.appendChild(doc.el("span", {}, ["Filter applied"]));
        harness.enqueue([addChildRecord(live, [live.children[0]!])]);
      })
    );
    assert.equal(navResult.status, "succeeded");
    const postView = (navResult as { view?: ReturnType<typeof captureEnvironmentView> }).view!;
    assert.equal(postView.context?.notices, "Filter applied");
    assert.equal(postView.context?.urlDiff, "+sort=price_asc, page: 1->2");
    assert.equal(checkEnvironmentView(TEST_WEB_ENV, postView).ok, true);
    environmentViewSchema.parse(JSON.parse(JSON.stringify(postView)));

    // A subsequent non-navigating action clears the previous action's urlDiff.
    const stayResult = await executeContentAction(
      { commandId: "cmd-stay", actionType: "web-automation.wait_for_text", parameters: { text: "Filter applied" }, timeoutMs: 400 } as unknown as BrowserActionCommand,
      deps(() => undefined)
    );
    const stayView = (stayResult as { view?: ReturnType<typeof captureEnvironmentView> }).view!;
    assert.equal(stayView.context?.urlDiff, undefined);
    assert.equal((nextBtn as TestElement).id, "next-page");
  });
});
