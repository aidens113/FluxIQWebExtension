import assert from "node:assert/strict";
import { test } from "node:test";
import type { EnvironmentNode, EnvironmentView } from "@fluxiq/contracts/environment-nodes";
import { webEnvironment } from "../../../environment";
import {
  buildWebL2Pack,
  filterRulesByObservabilityGate,
  loadCoreConnectionsRuntime,
  WEB_L2_RULES
} from "../../index";
import {
  WEB_L2_OVERLAY_TRANSITION_RULES,
  WEB_L2_SEARCH_FIELD_FACT_RULES,
  WEB_L2_SEARCH_TRANSITION_RULES
} from "../rules";
import { WEB_L2_METHOD_RULES } from "../rules/method-rules";

function node(
  ref: string,
  attributes: EnvironmentNode["attributes"],
  actions: readonly string[] = [],
  children: readonly EnvironmentNode[] = []
): EnvironmentNode {
  return {
    ref,
    attributes,
    ...(actions.length > 0 ? { actions: [...actions] } : {}),
    ...(children.length > 0 ? { children: [...children] } : {})
  };
}

function view(nodes: readonly EnvironmentNode[], context?: EnvironmentView["context"]): EnvironmentView {
  return { nodes: [...nodes], settled: true, ...(context !== undefined ? { context } : {}) };
}

const SYMBOLIC_OPTS = { reasoner: "symbolic", offlineEngine: true, recordings: true } as const;

async function loadKb() {
  const core = await loadCoreConnectionsRuntime();
  const pack = buildWebL2Pack();
  const kb = core.compileKnowledgeBase([core.FLUXIQ_GLOBAL_MODEL_V1, pack], webEnvironment);
  return { core, kb, pack };
}

function verifyOffline(recordings: readonly unknown[]) {
  return Promise.resolve({
    ok: recordings.length > 0,
    checkedSteps: recordings.length,
    summary: `Offline verified ${String(recordings.length)} step(s).`
  });
}

function hasUnknownClause(
  rule: { readonly when: readonly { readonly atom: { readonly predicate: string; readonly args: readonly { readonly kind: string; readonly value?: unknown }[] }; readonly expectedTruth?: string }[] },
  predicate: string,
  literalValue?: string
): boolean {
  return rule.when.some(
    (clause) =>
      clause.atom.predicate === predicate &&
      clause.expectedTruth === "unknown" &&
      (literalValue === undefined ||
        clause.atom.args.some((arg) => arg.kind === "literal" && arg.value === literalValue))
  );
}

test("iter31 rules keep unique IDs, observability gate clean, strict K3 clauses, chrome/overlay guards, and strict KB verifier green", async () => {
  const gate = filterRulesByObservabilityGate(WEB_L2_RULES, webEnvironment);
  assert.equal(
    gate.report.rejectedRuleCount,
    0,
    `Expected 0 observability rejections, got: ${JSON.stringify(gate.report.rejections)}`
  );
  assert.equal(gate.acceptedRules.length, WEB_L2_RULES.length);

  const ids = WEB_L2_RULES.map((rule) => rule.id);
  assert.equal(new Set(ids).size, ids.length, "WEB_L2_RULES must not contain duplicate rule IDs");

  for (const expectedId of [
    "web.fact.non-chrome-extractable-list",
    "web.trans.read-list-extract-dominant",
    "web.trans.read-list-extract-non-chrome",
    "web.trans.read-list-extract",
    "web.trans.next-page-action-after-read-dominant",
    "web.trans.next-page-action-after-read",
    "web.trans.next-page-action-dominant",
    "web.trans.next-page-action",
    "web.trans.click-next-page-link-after-read"
  ]) {
    assert.ok(
      WEB_L2_RULES.some((rule) => rule.id === expectedId),
      `Missing expected rule '${expectedId}'`
    );
  }

  for (const rule of [
    ...WEB_L2_SEARCH_FIELD_FACT_RULES,
    ...WEB_L2_SEARCH_TRANSITION_RULES,
    ...WEB_L2_OVERLAY_TRANSITION_RULES,
    ...WEB_L2_METHOD_RULES
  ]) {
    for (const clause of rule.when) {
      assert.notEqual(clause.expectedTruth, "false", `Rule ${rule.id} must use K3 expectedTruth "unknown"`);
    }
  }

  for (const ruleId of [
    "web.trans.next-page-action-after-read-dominant",
    "web.trans.next-page-action-after-read",
    "web.trans.next-page-action-dominant",
    "web.trans.next-page-action",
    "web.method.extract-batch-next-page-repeat"
  ]) {
    const rule = WEB_L2_RULES.find((entry) => entry.id === ruleId);
    assert.ok(rule && rule.kind !== "fact", `Expected transition/method rule '${ruleId}'`);
    assert.equal(hasUnknownClause(rule, "node_attr", "header"), true, `${ruleId} must exclude zone="header"`);
    assert.equal(hasUnknownClause(rule, "node_attr", "footer"), true, `${ruleId} must exclude zone="footer"`);
    assert.equal(
      hasUnknownClause(rule, "view_overlay_active"),
      true,
      `${ruleId} must guard against active view_overlay_active`
    );
  }

  const clickNext = WEB_L2_RULES.find((entry) => entry.id === "web.trans.click-next-page-link-after-read");
  assert.ok(clickNext && clickNext.kind === "transition");
  assert.equal(hasUnknownClause(clickNext, "node_attr", "header"), true);
  assert.equal(hasUnknownClause(clickNext, "view_overlay_active"), true);

  const { core, pack } = await loadKb();
  const verification = core.verifyKnowledgeBase([core.FLUXIQ_GLOBAL_MODEL_V1, pack], webEnvironment, {
    rejectShadowedRules: true
  });
  assert.equal(verification.ok, true, `Expected 0 verification errors, got: ${JSON.stringify(verification.issues)}`);
  assert.equal(verification.issues.filter((issue) => issue.severity === "error").length, 0);
});

test("iter31 never paginates or prefers header/footer chrome lists and prefers dominant main list", async () => {
  const { core, kb } = await loadKb();

  // Case A: header + footer lists (both offering read_list + next_page) alongside dominant main product list
  {
    let page = 1;
    const events: string[] = [];
    const currentView = () =>
      view([
        node("header-nav-list", { kind: "list", zone: "header", text: "Top Nav" }, ["read_list", "next_page"], [
          node("h-1", { kind: "li", text: "Bikes" }),
          node("h-2", { kind: "li", text: "Parts" })
        ]),
        node("footer-links-list", { kind: "list", zone: "footer", text: "Footer Links" }, ["read_list", "next_page"], [
          node("f-1", { kind: "li", text: "About" }),
          node("f-2", { kind: "li", text: "Contact" })
        ]),
        node(
          "main-products",
          { kind: "list", zone: "main", listRole: "dominant", text: `Catalog Page ${String(page)}` },
          page === 1 ? ["read_list", "next_page"] : ["read_list"],
          [
            node(`p1-${String(page)}`, { kind: "li", text: `Product ${String(page)}A` }),
            node(`p2-${String(page)}`, { kind: "li", text: `Product ${String(page)}B` })
          ]
        )
      ]);

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: { id: "g.iter31-chrome-lists", kind: "extract_data", fields: ["title"], extraction: { batchLimit: 2 } },
      options: SYMBOLIC_OPTS,
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.action === "read_list") {
          return {
            ok: true,
            view: currentView(),
            data: { rows: [{ title: `Product ${String(page)}A` }], coverage: { more: page === 1 } }
          };
        }
        if (req.action === "next_page" && req.targetRef === "main-products") {
          page = 2;
          return { ok: true, view: currentView() };
        }
        return { ok: false, error: `Unexpected ${req.action}:${req.targetRef ?? ""}` };
      },
      verifyOffline
    });

    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["read_list:main-products", "next_page:main-products", "read_list:main-products"]);
    assert.equal(out.proofTrees[0]?.winner?.ruleId, "web.trans.read-list-extract-dominant");
    assert.equal(out.proofTrees[1]?.winner?.ruleId, "web.trans.next-page-action-after-read-dominant");
  }

  // Case B: mislabeled header list with listRole="dominant" is still rejected in favor of main non-chrome list
  {
    let page = 1;
    const events: string[] = [];
    const currentView = () =>
      view([
        node("header-mislabeled", { kind: "list", zone: "header", listRole: "dominant" }, ["read_list", "next_page"]),
        node("main-grid", { kind: "list", zone: "main" }, page === 1 ? ["read_list", "next_page"] : ["read_list"])
      ]);

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: { id: "g.iter31-header-mislabeled-dominant", kind: "extract_data", fields: ["title"], extraction: { batchLimit: 2 } },
      options: SYMBOLIC_OPTS,
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.action === "read_list") {
          return {
            ok: true,
            view: currentView(),
            data: { rows: [{ title: `Row ${String(page)}` }], coverage: { more: page === 1 } }
          };
        }
        if (req.action === "next_page" && req.targetRef === "main-grid") {
          page = 2;
          return { ok: true, view: currentView() };
        }
        return { ok: false, error: `Unexpected ${req.action}:${req.targetRef ?? ""}` };
      },
      verifyOffline
    });

    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["read_list:main-grid", "next_page:main-grid", "read_list:main-grid"]);
    assert.equal(out.proofTrees[0]?.winner?.ruleId, "web.trans.read-list-extract-non-chrome");
    assert.equal(out.proofTrees[1]?.winner?.ruleId, "web.trans.next-page-action-after-read");
  }

  // Case C: secondary main list appears first in DOM before dominant main list -> dominant wins for read_list and next_page
  {
    let page = 1;
    const events: string[] = [];
    const currentView = () =>
      view([
        node("secondary-list", { kind: "list", zone: "main", text: "Related" }, ["read_list", "next_page"]),
        node(
          "dominant-list",
          { kind: "list", zone: "main", listRole: "dominant", text: `Results ${String(page)}` },
          page === 1 ? ["read_list", "next_page"] : ["read_list"]
        )
      ]);

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: { id: "g.iter31-dominant-over-secondary", kind: "extract_data", fields: ["title"], extraction: { batchLimit: 2 } },
      options: SYMBOLIC_OPTS,
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.action === "read_list") {
          return {
            ok: true,
            view: currentView(),
            data: { rows: [{ title: `Item ${String(page)}` }], coverage: { more: page === 1 } }
          };
        }
        if (req.action === "next_page" && req.targetRef === "dominant-list") {
          page = 2;
          return { ok: true, view: currentView() };
        }
        return { ok: false, error: `Unexpected ${req.action}:${req.targetRef ?? ""}` };
      },
      verifyOffline
    });

    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["read_list:dominant-list", "next_page:dominant-list", "read_list:dominant-list"]);
    assert.equal(out.proofTrees[1]?.winner?.ruleId, "web.trans.next-page-action-after-read-dominant");
  }

  // Case D: page with ONLY a header list falls back to read_list, and NEVER calls next_page on it
  {
    const events: string[] = [];
    const onlyHeader = view([
      node("header-only", { kind: "list", zone: "header" }, ["read_list", "next_page"], [
        node("ho-1", { kind: "li", text: "Link A" }),
        node("ho-2", { kind: "li", text: "Link B" })
      ])
    ]);

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: { id: "g.iter31-header-only-no-next", kind: "extract_data", fields: ["title"], extraction: { batchLimit: 2 } },
      options: SYMBOLIC_OPTS,
      getView: () => onlyHeader,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.action === "read_list") {
          return {
            ok: true,
            view: onlyHeader,
            data: { rows: [{ title: "Link A" }], coverage: { more: true } }
          };
        }
        return { ok: false, error: `Unexpected ${req.action}:${req.targetRef ?? ""}` };
      },
      verifyOffline
    });

    assert.equal(events[0], "read_list:header-only");
    assert.equal(out.proofTrees[0]?.winner?.ruleId, "web.trans.read-list-extract");
    assert.equal(
      events.some((event) => event.startsWith("next_page:")),
      false,
      `Must never call next_page on header-only list, got ${JSON.stringify(events)}`
    );
  }
});

test("iter31 mid-scroll blocking dialog after batch_read and search_results dismisses BEFORE next_page", async () => {
  const { core, kb } = await loadKb();

  const cases = [
    {
      name: "non-modal dialog with Close button over next_page list",
      mode: "next_page" as const,
      expectedDismissRule: "web.trans.dismiss-modal-close",
      dismissRef: "dlg-close",
      dialogNode: () =>
        node("mid-dlg", { kind: "dialog", layer: "dialog", zone: "overlay" }, [], [
          node("dlg-close", { kind: "button", text: "Close", zone: "overlay" }, ["click"])
        ])
    },
    {
      name: "modal:true dialog with Close modal button over next_page list",
      mode: "next_page" as const,
      expectedDismissRule: "web.trans.dismiss-nested-modal-d1",
      dismissRef: "modal-close",
      dialogNode: () =>
        node("mid-modal", { kind: "dialog", modal: true, layer: "dialog", zone: "overlay" }, [], [
          node("modal-close", { kind: "button", text: "Close modal", zone: "overlay" }, ["click"])
        ])
    },
    {
      name: "nested modal:true dialog with depth-2 No thanks over Load more link",
      mode: "load_more" as const,
      expectedDismissRule: "web.trans.dismiss-nested-modal-d2",
      dismissRef: "no-thanks",
      dialogNode: () =>
        node("mid-modal", { kind: "dialog", modal: true, layer: "dialog", zone: "overlay" }, [], [
          node("wrap", { kind: "div" }, [], [
            node("no-thanks", { kind: "button", text: "No thanks", zone: "overlay" }, ["click"])
          ])
        ])
    },
    {
      name: "dialog identified via coveredBy on Load more link with Close button",
      mode: "load_more" as const,
      expectedDismissRule: "web.trans.dismiss-modal-close",
      dismissRef: "cov-close",
      dialogNode: () =>
        node("cov-dlg", { kind: "dialog", zone: "overlay" }, [], [
          node("cov-close", { kind: "button", text: "Close", zone: "overlay" }, ["click"])
        ]),
      coveredBy: "cov-dlg"
    }
  ] as const;

  for (const testCase of cases) {
    let page = 1;
    let dialogOpen = false;
    const events: string[] = [];

    const currentView = () =>
      view([
        node("results-heading", { kind: "h1", text: "Search results" }),
        ...(dialogOpen ? [testCase.dialogNode()] : []),
        node(
          "main-products",
          { kind: "list", zone: "main", listRole: "dominant", text: `Page ${String(page)}` },
          testCase.mode === "next_page" && page === 1 ? ["read_list", "next_page"] : ["read_list"],
          [
            node(`r1-${String(page)}`, { kind: "li", text: `Speaker ${String(page)}A` }),
            node(`r2-${String(page)}`, { kind: "li", text: `Speaker ${String(page)}B` })
          ]
        ),
        ...(testCase.mode === "load_more" && page === 1
          ? [
              node(
                "load-more-btn",
                {
                  kind: "button",
                  text: "Load more",
                  ...(dialogOpen && "coveredBy" in testCase && testCase.coveredBy ? { coveredBy: testCase.coveredBy } : {})
                },
                ["click"]
              )
            ]
          : [])
      ]);

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: {
        id: `g.iter31-midscroll-${testCase.mode}-${testCase.dismissRef}`,
        kind: "extract_data",
        fields: ["title"],
        extraction: { batchLimit: 2 }
      },
      options: SYMBOLIC_OPTS,
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.action === "read_list" && req.targetRef === "main-products") {
          if (page === 1) dialogOpen = true;
          return {
            ok: true,
            view: currentView(),
            data: { rows: [{ title: `Speaker ${String(page)}A` }], coverage: { more: page === 1 } }
          };
        }
        if (req.targetRef === testCase.dismissRef) {
          dialogOpen = false;
          return { ok: true, view: currentView() };
        }
        if (req.action === "next_page" && req.targetRef === "main-products") {
          assert.equal(dialogOpen, false, `next_page fired while dialog was still open (${testCase.name})`);
          page = 2;
          return { ok: true, view: currentView() };
        }
        if (req.action === "click" && req.targetRef === "load-more-btn") {
          assert.equal(dialogOpen, false, `Load more clicked while dialog was still open (${testCase.name})`);
          page = 2;
          return { ok: true, view: currentView() };
        }
        return { ok: false, error: `Unexpected ${req.action}:${req.targetRef ?? ""}` };
      },
      verifyOffline
    });

    assert.equal(out.status, "achieved", `Case failed: ${testCase.name}`);
    const expectedAdvance = testCase.mode === "next_page" ? "next_page:main-products" : "click:load-more-btn";
    assert.deepEqual(
      events,
      ["read_list:main-products", `click:${testCase.dismissRef}`, expectedAdvance, "read_list:main-products"],
      `Unexpected sequence for ${testCase.name}: ${JSON.stringify(events)}`
    );
    assert.equal(out.proofTrees[1]?.winner?.ruleId, testCase.expectedDismissRule);
  }
});

test("iter31 non-modal footer consent bar and alertdialog without dismiss button never deadlock read_list or next_page", async () => {
  const { core, kb } = await loadKb();

  for (const mode of ["next_page", "load_more"] as const) {
    let page = 1;
    const events: string[] = [];

    const currentView = () =>
      view([
        node("footer-consent", { kind: "region", zone: "footer", layer: "consent" }, [], [
          node("footer-copy", { kind: "p", text: "We use cookies to improve site performance." }),
          node("footer-policy", { kind: "link", text: "Privacy Policy" }, ["click"])
        ]),
        node("floating-alert", { kind: "layer", layer: "layer", covers: 3 }, [], [
          node("alert-dlg", { kind: "alertdialog", layer: "dialog", zone: "overlay", name: "Shipping Info" }, [], [
            node("alert-copy", { kind: "p", text: "Free shipping on orders over $99." })
          ])
        ]),
        node(
          "main-products",
          { kind: "list", zone: "main", listRole: "dominant", text: `Page ${String(page)}` },
          mode === "next_page" && page === 1 ? ["read_list", "next_page"] : ["read_list"],
          [
            node(`p1-${String(page)}`, { kind: "li", text: `Amp ${String(page)}A` }),
            node(`p2-${String(page)}`, { kind: "li", text: `Amp ${String(page)}B` })
          ]
        ),
        ...(mode === "load_more" && page === 1
          ? [node("load-more-btn", { kind: "button", text: "Load more" }, ["click"])]
          : [])
      ]);

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: { id: `g.iter31-no-deadlock-${mode}`, kind: "extract_data", fields: ["title"], extraction: { batchLimit: 2 } },
      options: SYMBOLIC_OPTS,
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.action === "read_list" && req.targetRef === "main-products") {
          return {
            ok: true,
            view: currentView(),
            data: { rows: [{ title: `Amp ${String(page)}A` }], coverage: { more: page === 1 } }
          };
        }
        if ((req.action === "next_page" && req.targetRef === "main-products") || (req.action === "click" && req.targetRef === "load-more-btn")) {
          page = 2;
          return { ok: true, view: currentView() };
        }
        return { ok: false, error: `Unexpected ${req.action}:${req.targetRef ?? ""}` };
      },
      verifyOffline
    });

    assert.equal(out.status, "achieved");
    const expectedAdvance = mode === "next_page" ? "next_page:main-products" : "click:load-more-btn";
    assert.deepEqual(events, ["read_list:main-products", expectedAdvance, "read_list:main-products"]);
  }
});
