import assert from "node:assert/strict";
import { test } from "node:test";
import type { GoalSpec } from "@fluxiq/contracts/connections";
import type { EnvironmentNode, EnvironmentView } from "@fluxiq/contracts/environment-nodes";
import { webEnvironment } from "../../../environment";
import {
  buildWebL2Pack,
  filterRulesByObservabilityGate,
  loadCoreConnectionsRuntime,
  WEB_L2_RULES
} from "../../index";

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

test("iter28 rules pass observability gate, avoid duplicates, use strict K3, and pass strict KB verifier", async () => {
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
    "web.fact.overlay-root-covers-count",
    "web.fact.overlay-root-covering-target",
    "web.fact.in-modal-ancestor",
    "web.fact.in-overlay-node-ancestor",
    "web.fact.in-overlay-node-cookie-banner-ancestor",
    "web.fact.overlay-active-cookie-layer-continue",
    "web.fact.overlay-active-overlay-root-dismiss",
    "web.fact.overlay-active-overlay-root-icon-close",
    "web.fact.overlay-active-overlay-root-continue",
    "web.trans.dismiss-nested-modal-ancestor",
    "web.trans.dismiss-overlay-continue"
  ]) {
    const rule = WEB_L2_RULES.find((entry) => entry.id === expectedId);
    assert.ok(rule, `Missing expected rule '${expectedId}'`);
    for (const clause of rule.when) {
      assert.notEqual(clause.expectedTruth, "false", `Rule ${expectedId} must use K3 expectedTruth "unknown"`);
    }
  }

  const { core, pack } = await loadKb();
  const verification = core.verifyKnowledgeBase([core.FLUXIQ_GLOBAL_MODEL_V1, pack], webEnvironment, {
    rejectShadowedRules: true
  });
  assert.equal(verification.ok, true, `Expected 0 verification errors, got: ${JSON.stringify(verification.issues)}`);
  assert.equal(verification.issues.filter((issue) => issue.severity === "error").length, 0);
});

test("iter28 nested consent backdrop -> dialog prefers Close modal, and falls back to Continue when Close modal is absent", async () => {
  const { core, kb } = await loadKb();

  // Case A: Carhartt-shaped backdrop (layer="consent", covers=39) -> dialog -> "Close modal" + "Continue"
  {
    let open = true;
    const events: string[] = [];
    const currentView = () => view([
      ...(open
        ? [
            node("0:203", { kind: "layer", layer: "consent", covers: 39 }, [], [
              node("0:228", { kind: "dialog", layer: "dialog", text: "Cookie Consent", zone: "overlay" }, [], [
                node("0:223", { kind: "button", text: "Close modal", zone: "overlay" }, ["click"]),
                node("0:226", { kind: "p", text: "We use cookies to provide the most relevant experience." }),
                node("0:227", { kind: "button", text: "Continue", zone: "overlay" }, ["click"])
              ])
            ])
          ]
        : []),
      node("nav-link", { kind: "link", text: "Men", ...(open ? { coveredBy: "0:203" } : {}) }, ["click"]),
      node("catalog", { kind: "list", listRole: "dominant" }, ["read_list"])
    ]);

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: { id: "g.iter28-nested-close-modal", kind: "extract_data", fields: ["title"] },
      options: SYMBOLIC_OPTS,
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.targetRef === "0:223" || req.targetRef === "0:227") open = false;
        if (req.action === "read_list") {
          return { ok: true, view: currentView(), data: { rows: [{ title: "Jacket" }], coverage: { more: false } } };
        }
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });

    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["click:0:223", "read_list:catalog"]);
  }

  // Case B: Nested backdrop -> dialog with ONLY "Continue" (no Close modal / Reject) clicks "Continue" on step 1
  {
    let open = true;
    const events: string[] = [];
    const currentView = () => view([
      ...(open
        ? [
            node("backdrop", { kind: "layer", layer: "consent", covers: 12 }, [], [
              node("dlg", { kind: "dialog", layer: "dialog", text: "Privacy Notice", zone: "overlay" }, [], [
                node("copy", { kind: "p", text: "We use cookies and similar technologies." }),
                node("btn-continue", { kind: "button", text: "Continue", zone: "overlay" }, ["click"])
              ])
            ])
          ]
        : []),
      node("catalog", { kind: "list", listRole: "dominant" }, ["read_list"])
    ]);

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: { id: "g.iter28-nested-continue-only", kind: "extract_data", fields: ["title"] },
      options: SYMBOLIC_OPTS,
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.targetRef === "btn-continue") open = false;
        if (req.action === "read_list") {
          return { ok: true, view: currentView(), data: { rows: [{ title: "Coat" }], coverage: { more: false } } };
        }
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });

    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["click:btn-continue", "read_list:catalog"]);
  }
});

test("iter28 ancestor_of dismisses depth-8 overlays (Continue shopping / Stay on site), coveredBy backdrops, and deep modals before cookies", async () => {
  const { core, kb } = await loadKb();

  for (const label of ["Continue shopping", "Stay on site", "No thanks"] as const) {
    let open = true;
    const events: string[] = [];
    const currentView = () => view([
      ...(open
        ? [
            node("ov-root", { kind: "div", layer: "layer" }, [], [
              node("d1", { kind: "div" }, [], [
                node("d2", { kind: "div" }, [], [
                  node("d3", { kind: "div" }, [], [
                    node("d4", { kind: "dialog", layer: "dialog" }, [], [
                      node("d5", { kind: "div" }, [], [
                        node("d6", { kind: "div" }, [], [
                          node("d7", { kind: "div" }, [], [
                            node("d8-dismiss", { kind: "button", text: label }, ["click"])
                          ])
                        ])
                      ])
                    ])
                  ])
                ])
              ])
            ])
          ]
        : []),
      node("catalog", { kind: "list", listRole: "dominant" }, ["read_list"])
    ]);

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: { id: `g.iter28-depth8-${label}`, kind: "extract_data", fields: ["title"] },
      options: SYMBOLIC_OPTS,
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.targetRef === "d8-dismiss") open = false;
        if (req.action === "read_list") {
          return { ok: true, view: currentView(), data: { rows: [{ title: "Jeans" }], coverage: { more: false } } };
        }
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });

    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["click:d8-dismiss", "read_list:catalog"]);
  }

  // Backdrop with NO layer/modal/dialog attribute, identified strictly via coveredBy
  {
    let open = true;
    const events: string[] = [];
    const currentView = () => view([
      ...(open
        ? [
            node("custom-backdrop", { kind: "div" }, [], [
              node("inner-wrap", { kind: "div" }, [], [
                node("inner-btn", { kind: "button", text: "Continue shopping" }, ["click"])
              ])
            ])
          ]
        : []),
      node("catalog", { kind: "list", listRole: "dominant", ...(open ? { coveredBy: "custom-backdrop" } : {}) }, ["read_list"])
    ]);

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: { id: "g.iter28-coveredby-backdrop", kind: "extract_data", fields: ["title"] },
      options: SYMBOLIC_OPTS,
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.targetRef === "inner-btn") open = false;
        if (req.action === "read_list") {
          return { ok: true, view: currentView(), data: { rows: [{ title: "Rug" }], coverage: { more: false } } };
        }
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });

    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["click:inner-btn", "read_list:catalog"]);
  }

  // Depth-4 modal dialog dismisses BEFORE background cookie banner
  {
    let modalOpen = true;
    let cookieOpen = true;
    const events: string[] = [];
    const currentView = () => view([
      ...(modalOpen
        ? [
            node("top-modal", { kind: "dialog", modal: true }, [], [
              node("m1", { kind: "div" }, [], [
                node("m2", { kind: "div" }, [], [
                  node("m3", { kind: "div" }, [], [
                    node("m4-close", { kind: "button", text: "Close modal" }, ["click"])
                  ])
                ])
              ])
            ])
          ]
        : []),
      ...(cookieOpen
        ? [
            node("bg-cookie", { kind: "layer", layer: "consent" }, [], [
              node("bg-reject", { kind: "button", text: "Reject all" }, ["click"])
            ])
          ]
        : []),
      node("catalog", { kind: "list", listRole: "dominant" }, ["read_list"])
    ]);

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: { id: "g.iter28-deep-modal-before-cookie", kind: "extract_data", fields: ["title"] },
      options: SYMBOLIC_OPTS,
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.targetRef === "m4-close") modalOpen = false;
        if (req.targetRef === "bg-reject") cookieOpen = false;
        if (req.action === "read_list") {
          return { ok: true, view: currentView(), data: { rows: [{ title: "Sweater" }], coverage: { more: false } } };
        }
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });

    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["click:m4-close", "click:bg-reject", "read_list:catalog"]);
  }
});

test("iter28 bare Continue on checkout form and non-modal consent footer without dismiss button NEVER deadlock", async () => {
  const { core, kb } = await loadKb();

  // Case A: Non-modal consent footer with only a Privacy Policy link + checkout form with "Continue" button
  {
    let submitted = false;
    const events: string[] = [];
    const currentView = () => view([
      node("footer-consent", { kind: "region", layer: "consent" }, [], [
        node("footer-copy", { kind: "p", text: "We use cookies on this site." }),
        node("footer-policy", { kind: "link", text: "Privacy Policy" }, ["click"])
      ]),
      ...(submitted
        ? [node("done", { kind: "p", text: "Submitted" })]
        : [
            node("email-field", { kind: "field:email", name: "Email", value: "buyer@example.com", required: true }, ["type"]),
            node("checkout-continue", { kind: "button", text: "Continue" }, ["click"])
          ])
    ]);

    const goal: GoalSpec = {
      id: "g.iter28-checkout-continue",
      kind: "achieve_facts",
      facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: "form_submitted" }] } }]
    };

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal,
      options: SYMBOLIC_OPTS,
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.targetRef === "checkout-continue") submitted = true;
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });

    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["click:checkout-continue"]);
    assert.equal(
      out.proofTrees.some((pt) => pt.winner?.ruleId === "web.trans.dismiss-overlay-continue"),
      false,
      "Checkout Continue button outside an overlay must fire submit-form, never dismiss-overlay-continue"
    );
  }

  // Case B: Non-modal consent footer with no dismiss control + main-page "Continue shopping" link never deadlocks extract_data
  {
    const events: string[] = [];
    const currentView = () => view([
      node("footer-consent", { kind: "region", layer: "consent" }, [], [
        node("footer-copy", { kind: "p", text: "We use cookies on this site." })
      ]),
      node("page-continue-shopping", { kind: "link", text: "Continue shopping" }, ["click"]),
      node("catalog", { kind: "list", listRole: "dominant" }, ["read_list"])
    ]);

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: { id: "g.iter28-no-deadlock-footer-consent", kind: "extract_data", fields: ["title"] },
      options: SYMBOLIC_OPTS,
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.action === "read_list") {
          return { ok: true, view: currentView(), data: { rows: [{ title: "Desk" }], coverage: { more: false } } };
        }
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });

    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["read_list:catalog"]);
  }
});

test("iter28 open-sort-trigger-button does not repeat after a Sort radio drawer opens (Steelcase pattern)", async () => {
  const { core, kb } = await loadKb();
  let drawerOpen = false;
  let chosen = "Most Relevant";
  const events: string[] = [];

  const currentView = () => view([
    node("sort-trigger", { kind: "button", text: "Sort + Filter", aboveList: "catalog" }, ["click"]),
    ...(drawerOpen
      ? [
          node("sort-flyout", { kind: "region", text: "Sort + Filter", focused: true }, [], [
            node("sort-legend", { kind: "legend", text: "Sort" }),
            node(
              "r-rel",
              { kind: "radio", group: "Sort", text: "Most Relevant", ...(chosen === "Most Relevant" ? { checked: true } : { unchecked: true }) },
              ["click", "check"]
            ),
            node(
              "r-high",
              { kind: "radio", group: "Sort", text: "Price (High to Low)", ...(chosen === "Price (High to Low)" ? { checked: true } : { unchecked: true }) },
              ["click", "check"]
            ),
            node(
              "r-low",
              { kind: "radio", group: "Sort", text: "Price (Low to High)", ...(chosen === "Price (Low to High)" ? { checked: true } : { unchecked: true }) },
              ["click", "check"]
            )
          ])
        ]
      : []),
    node("catalog", { kind: "list", listRole: "dominant" }, ["read_list"])
  ]);

  const goal: GoalSpec = {
    id: "g.iter28-steelcase-sort-radio-drawer",
    kind: "achieve_facts",
    inputBindings: { sortOption: "Price: High to Low" },
    facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: "sorted_results" }] } }]
  };

  await core.runSymbolicFluxNode({
    environment: webEnvironment,
    kb,
    goal,
    options: { ...SYMBOLIC_OPTS, maxSteps: 2 },
    getView: currentView,
    dispatch: async (req) => {
      events.push(`${req.action}:${req.targetRef ?? ""}`);
      if (req.targetRef === "sort-trigger") drawerOpen = true;
      if (req.targetRef === "r-high" && req.action === "check") chosen = "Price (High to Low)";
      return { ok: true, view: currentView() };
    },
    verifyOffline
  });

  assert.equal(events[0], "click:sort-trigger");
  assert.equal(events.filter((e) => e === "click:sort-trigger").length, 1, `sort-trigger must not repeat, got ${JSON.stringify(events)}`);
  assert.equal(events[1], "check:r-high");
});
