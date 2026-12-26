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
import { WEB_L2_OVERLAY_TRANSITION_RULES, WEB_L2_SORT_FILTER_RULES } from "../rules";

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

function sortGoal(id: string, sortOption = "Price: Low to High"): GoalSpec {
  return {
    id,
    kind: "achieve_facts",
    inputBindings: { sortOption },
    facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: "sorted_results" }] } }]
  };
}

function filterGoal(id: string, filterOption = "In Stock"): GoalSpec {
  return {
    id,
    kind: "achieve_facts",
    inputBindings: { filterOption },
    facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: "filtered_results" }] } }]
  };
}

test("iter32 rules pass observability gate, unique IDs, strict K3, and strict KB verifier", async () => {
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
    "web.fact.raw-overlay-root-modal",
    "web.fact.non-goal-overlay-consent",
    "web.fact.goal-overlay-agent-opened",
    "web.fact.goal-overlay-sort-opt-button",
    "web.fact.goal-overlay-sort-opt-radio",
    "web.fact.goal-overlay-filter-opt-checkbox",
    "web.fact.goal-overlay-search-field",
    "web.fact.goal-control-node-self",
    "web.fact.goal-control-node-desc",
    "web.trans.choose-radio-sort-option",
    "web.trans.choose-radio-sort-option-click"
  ]) {
    assert.ok(WEB_L2_RULES.some((rule) => rule.id === expectedId), `Missing expected rule '${expectedId}'`);
  }

  for (const rule of [...WEB_L2_OVERLAY_TRANSITION_RULES, ...WEB_L2_SORT_FILTER_RULES]) {
    for (const clause of rule.when) {
      assert.notEqual(clause.expectedTruth, "false", `Rule ${rule.id} must use K3 expectedTruth "unknown"`);
    }
  }

  const { core, pack } = await loadKb();
  const verification = core.verifyKnowledgeBase([core.FLUXIQ_GLOBAL_MODEL_V1, pack], webEnvironment, {
    rejectShadowedRules: true
  });
  assert.equal(verification.ok, true, `Expected 0 verification errors, got: ${JSON.stringify(verification.issues)}`);
  assert.equal(verification.issues.filter((issue) => issue.severity === "error").length, 0);
});

test("iter32 LEGO-shaped Sort drawer (button and radio variants) clicks sort option instead of Close", async () => {
  const { core, kb } = await loadKb();

  // Case A: button-based Sort drawer where dialogName="Sort by" is hidden (showToModel: false)
  {
    let sorted = false;
    let drawerOpen = true;
    const events: string[] = [];
    const currentView = () => view([
      node("sort-trigger", { kind: "button", text: "Sort by", aboveList: "catalog", zone: "main" }, ["click"]),
      ...(drawerOpen
        ? [
            node(
              "sort-drawer",
              { kind: "dialog", layer: "dialog", modal: true, covers: 2, dialogName: "Sort by", zone: "overlay" },
              [],
              [
                node("sort-hdr", { kind: "header", dialogName: "Sort by", zone: "overlay" }, [], [
                  node("sort-title", { role: "heading", text: "Sort by", dialogName: "Sort by" }),
                  node(
                    "sort-close",
                    { kind: "button", text: "Close", accessibleName: "Close", dialogName: "Sort by", wayOut: true, focused: true, zone: "overlay" },
                    ["click"]
                  )
                ]),
                node("opt-featured", { kind: "button", text: "Featured", dialogName: "Sort by", zone: "overlay" }, ["click"]),
                node("opt-price-asc", { kind: "button", text: "Price: Low to High", dialogName: "Sort by", zone: "overlay" }, ["click"])
              ]
            )
          ]
        : []),
      ...(sorted ? [node("sorted-indicator", { kind: "button", text: "Price: Low to High", selected: true }, ["click"])] : []),
      node("catalog", { kind: "list", listRole: "dominant" }, ["read_list"])
    ]);

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: sortGoal("g.iter32-lego-sort-buttons"),
      options: { ...SYMBOLIC_OPTS, maxSteps: 2 },
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.targetRef === "sort-close") drawerOpen = false;
        if (req.targetRef === "opt-price-asc") {
          sorted = true;
          drawerOpen = false;
        }
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });

    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["click:opt-price-asc"]);
    assert.equal(out.proofTrees[0]?.winner?.ruleId, "web.trans.choose-button-sort-option");
  }

  // Case B: exact LEGO trace Sort drawer shape with radio inputs inside clickable <li> wrappers
  {
    let chosen = "Relevance";
    let drawerOpen = true;
    const events: string[] = [];
    const currentView = () => view([
      node("0:35", { kind: "button", text: "Sort by", aboveList: "0:433", zone: "main" }, ["click"]),
      ...(drawerOpen
        ? [
            node(
              "0:543",
              { kind: "dialog", layer: "dialog", modal: true, covers: 2, dialogName: "Sort by", zone: "overlay" },
              [],
              [
                node("0:546", { kind: "header", dialogName: "Sort by", zone: "overlay" }, [], [
                  node("0:544", { role: "heading", text: "Sort by", dialogName: "Sort by" }),
                  node(
                    "0:545",
                    { kind: "button", text: "Close", accessibleName: "Close", dialogName: "Sort by", wayOut: true, focused: true, zone: "overlay" },
                    ["click"]
                  )
                ]),
                node("0:561", { kind: "radiogroup", text: "Sort by", dialogName: "Sort by" }, [], [
                  node("0:548", { kind: "clickable", group: "Sort by", dialogName: "Sort by", zone: "overlay" }, ["click"], [
                    node(
                      "0:547",
                      { kind: "radio", group: "Sort by", text: "Relevance", dialogName: "Sort by", ...(chosen === "Relevance" ? { checked: true } : { unchecked: true }), zone: "overlay" },
                      ["click", "check"]
                    )
                  ]),
                  node("0:552", { kind: "clickable", group: "Sort by", dialogName: "Sort by", zone: "overlay" }, ["click"], [
                    node(
                      "0:551",
                      { kind: "radio", group: "Sort by", text: "Price: Low to High", dialogName: "Sort by", ...(chosen === "Price: Low to High" ? { checked: true } : { unchecked: true }), zone: "overlay" },
                      ["click", "check"]
                    )
                  ])
                ]),
                node("0:562", { kind: "button", text: "Apply", prominence: "primary", visualRole: "cta", dialogName: "Sort by", zone: "overlay" }, ["click"])
              ]
            )
          ]
        : []),
      node("0:433", { kind: "list", listRole: "dominant" }, ["read_list"])
    ]);

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: sortGoal("g.iter32-lego-sort-radios"),
      options: { ...SYMBOLIC_OPTS, maxSteps: 1 },
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.targetRef === "0:545") drawerOpen = false;
        if (req.targetRef === "0:551") chosen = "Price: Low to High";
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });

    assert.equal(events[0], "check:0:551");
    assert.equal(events.includes("click:0:545"), false, `Sort drawer Close button must never be clicked, got ${JSON.stringify(events)}`);
    assert.equal(out.proofTrees[0]?.winner?.ruleId, "web.trans.choose-radio-sort-option");
  }

  // Case C: ARIA radio sort option offering click only (no check action)
  {
    const events: string[] = [];
    const currentView = () => view([
      node("sort-drawer", { kind: "dialog", layer: "dialog", modal: true, zone: "overlay" }, [], [
        node("sort-close", { kind: "button", text: "Close", wayOut: true, zone: "overlay" }, ["click"]),
        node("r-asc", { kind: "radio", text: "Price: Low to High", unchecked: true, zone: "overlay" }, ["click"])
      ])
    ]);

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: sortGoal("g.iter32-radio-click-only"),
      options: { ...SYMBOLIC_OPTS, maxSteps: 1 },
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });

    assert.equal(events[0], "click:r-asc");
    assert.equal(events.includes("click:sort-close"), false, `Sort drawer Close button must never be clicked, got ${JSON.stringify(events)}`);
    assert.equal(out.proofTrees[0]?.winner?.ruleId, "web.trans.choose-radio-sort-option-click");
  }
});

test("iter32 Filters, agent_opened, and Search drawers are protected from modal dismissal", async () => {
  const { core, kb } = await loadKb();

  // Case A: Filters drawer with checkbox matching filterOption + Apply filters button
  {
    let checked = false;
    let drawerOpen = true;
    let applied = false;
    const events: string[] = [];
    const currentView = () => view(
      [
        ...(drawerOpen
          ? [
              node("filter-drawer", { kind: "dialog", layer: "dialog", modal: true, dialogName: "Filters", zone: "overlay" }, [], [
                node("filter-close", { kind: "button", text: "Close", dialogName: "Filters", wayOut: true, zone: "overlay" }, ["click"]),
                node(
                  "cb-in-stock",
                  { kind: "checkbox", text: "In Stock", ...(checked ? { checked: true } : { unchecked: true }), zone: "overlay" },
                  ["click", "check"]
                ),
                node("btn-apply", { kind: "button", text: "Apply filters", zone: "overlay" }, ["click"])
              ])
            ]
          : []),
        node("catalog", { kind: "list", listRole: "dominant" }, ["read_list"])
      ],
      applied ? { url: "/catalog?filter=in-stock" } : undefined
    );

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: filterGoal("g.iter32-filter-drawer-checkbox"),
      options: { ...SYMBOLIC_OPTS, maxSteps: 2 },
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.targetRef === "cb-in-stock") checked = true;
        if (req.targetRef === "btn-apply") {
          drawerOpen = false;
          applied = true;
        }
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });

    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["check:cb-in-stock", "click:btn-apply"]);
  }

  // Case B: Filters drawer with button facet matching filterOption
  {
    let filtered = false;
    const events: string[] = [];
    const currentView = () => view([
      node("filter-drawer", { kind: "dialog", layer: "dialog", modal: true, dialogName: "Filters", zone: "overlay" }, [], [
        node("filter-close", { kind: "button", text: "Close", dialogName: "Filters", wayOut: true, zone: "overlay" }, ["click"]),
        node("facet-in-stock", { kind: "button", text: "In Stock", ...(filtered ? { pressed: true } : {}), zone: "overlay" }, ["click"])
      ])
    ]);

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: filterGoal("g.iter32-filter-drawer-button"),
      options: { ...SYMBOLIC_OPTS, maxSteps: 2 },
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.targetRef === "facet-in-stock") filtered = true;
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });

    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["click:facet-in-stock"]);
  }

  // Case C: origin="agent_opened" drawer wrapped in a covering backdrop layer
  {
    let sorted = false;
    const events: string[] = [];
    const currentView = () => view([
      node("backdrop", { kind: "layer", layer: "layer", covers: 5 }, [], [
        node(
          "agent-drawer",
          { kind: "dialog", layer: "dialog", modal: true, origin: "agent_opened", zone: "overlay" },
          [],
          [
            node("agent-close", { kind: "button", text: "Close", wayOut: true, zone: "overlay" }, ["click"]),
            node("agent-opt", { kind: "button", text: "Price: Low to High", ...(sorted ? { selected: true } : {}), zone: "overlay" }, ["click"])
          ]
        )
      ])
    ]);

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: {
        id: "g.iter32-agent-opened-drawer",
        kind: "achieve_facts",
        inputBindings: { sortOption: "Price: Low to High" },
        facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: "sorted_results" }] } }]
      },
      options: { ...SYMBOLIC_OPTS, maxSteps: 2 },
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.targetRef === "agent-opt") sorted = true;
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });

    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["click:agent-opt"]);
  }

  // Case D: modal Search drawer with field[search] and Close button types searchQuery instead of dismissing
  {
    let query = "";
    const events: string[] = [];
    const currentView = () => view([
      node("search-modal", { kind: "dialog", layer: "dialog", modal: true, zone: "overlay" }, [], [
        node("search-close", { kind: "button", text: "Close", wayOut: true, zone: "overlay" }, ["click"]),
        node("search-input", { kind: "field[search]", placeholder: "Search", value: query, zone: "overlay" }, ["type"])
      ]),
      ...(query === "Technic" ? [node("res-h1", { kind: "h1", text: "Results for Technic" })] : [])
    ]);

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: {
        id: "g.iter32-search-drawer",
        kind: "achieve_facts",
        inputBindings: { searchQuery: "Technic" },
        facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: "search_results" }] } }]
      },
      options: { ...SYMBOLIC_OPTS, maxSteps: 2 },
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.action === "type" && req.targetRef === "search-input") query = String(req.params?.text ?? "");
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });

    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["type:search-input"]);
  }
});

test("iter32 genuine cookie, newsletter, age-gate, and promo modals STILL dismiss before sort/search/extract", async () => {
  const { core, kb } = await loadKb();

  // Case A: Cookie modal still fires dismiss-cookie-reject even with sortOption bound
  {
    let cookieOpen = true;
    let sorted = false;
    const events: string[] = [];
    const currentView = () => view([
      ...(cookieOpen
        ? [
            node("cookie-dlg", { kind: "dialog", layer: "dialog", modal: true, zone: "overlay" }, [], [
              node("cookie-copy", { kind: "p", text: "We use cookies to improve your experience." }),
              node("cookie-reject", { kind: "button", text: "Reject All", wayOut: true, zone: "overlay" }, ["click"]),
              node("cookie-accept", { kind: "button", text: "Accept All", zone: "overlay" }, ["click"])
            ])
          ]
        : []),
      node("opt-price", { kind: "button", text: "Price: Low to High", ...(sorted ? { selected: true } : {}) }, ["click"])
    ]);

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: sortGoal("g.iter32-cookie-before-sort"),
      options: SYMBOLIC_OPTS,
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.targetRef === "cookie-reject") cookieOpen = false;
        if (req.targetRef === "opt-price") sorted = true;
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });

    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["click:cookie-reject", "click:opt-price"]);
    assert.ok(
      out.proofTrees[0]?.winner?.ruleId === "web.trans.dismiss-cookie-overlay-reject" ||
        out.proofTrees[0]?.winner?.ruleId === "web.trans.dismiss-cookie-reject",
      `Expected cookie reject rule, got ${String(out.proofTrees[0]?.winner?.ruleId)}`
    );
  }

  // Case B: Newsletter modal mentioning "order" still fires dismiss-modal-close before extract (and alongside page search box)
  {
    let promoOpen = true;
    const events: string[] = [];
    const currentView = () => view([
      node("page-root", { kind: "div" }, [], [
        node("header-search", { kind: "field[search]", placeholder: "Search", value: "", zone: "header" }, ["type"]),
        ...(promoOpen
          ? [
              node("promo-dlg", { kind: "dialog", layer: "dialog", modal: true, zone: "overlay" }, [], [
                node("promo-copy", { kind: "p", text: "Get 10% off your first order when you subscribe." }),
                node("promo-email", { kind: "field:email", placeholder: "Email", value: "", zone: "overlay" }, ["type"]),
                node("promo-close", { kind: "button", text: "Close", wayOut: true, zone: "overlay" }, ["click"])
              ])
            ]
          : []),
        node("catalog", { kind: "list", listRole: "dominant" }, ["read_list"])
      ])
    ]);

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: {
        id: "g.iter32-newsletter-before-extract",
        kind: "extract_data",
        inputBindings: { searchQuery: "Technic", sortOption: "Price: Low to High" },
        fields: ["title"]
      },
      options: { ...SYMBOLIC_OPTS, maxSteps: 2 },
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.targetRef === "promo-close") promoOpen = false;
        if (req.action === "read_list") {
          return { ok: true, view: currentView(), data: { rows: [{ title: "Car" }], coverage: { more: false } } };
        }
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });

    assert.equal(events[0], "click:promo-close");
    assert.equal(out.proofTrees[0]?.winner?.ruleId, "web.trans.dismiss-nested-modal-d1");
  }

  // Case C: Age-gate modal still dismisses via Continue before search
  {
    let ageGateOpen = true;
    let query = "";
    const events: string[] = [];
    const currentView = () => view([
      ...(ageGateOpen
        ? [
            node("age-gate", { kind: "dialog", layer: "dialog", modal: true, zone: "overlay" }, [], [
              node("age-continue", { kind: "button", text: "Continue", zone: "overlay" }, ["click"]),
              node("age-policy", { kind: "link", text: "Cookie Policy", zone: "overlay" }, ["click"])
            ])
          ]
        : []),
      node("search-box", { kind: "field[search]", placeholder: "Search", value: query, zone: "header" }, ["type"]),
      ...(query === "Technic" ? [node("res-h1", { kind: "h1", text: "Results for Technic" })] : [])
    ]);

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: {
        id: "g.iter32-age-gate-before-search",
        kind: "achieve_facts",
        inputBindings: { searchQuery: "Technic" },
        facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: "search_results" }] } }]
      },
      options: SYMBOLIC_OPTS,
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.targetRef === "age-continue") ageGateOpen = false;
        if (req.action === "type" && req.targetRef === "search-box") query = String(req.params?.text ?? "");
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });

    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["click:age-continue", "type:search-box"]);
    assert.equal(out.proofTrees[0]?.winner?.ruleId, "web.trans.dismiss-overlay-continue");
  }

  // Case D: Concurrent cookie modal + open Sort drawer dismisses ONLY cookie modal first, then selects sort option
  {
    let cookieOpen = true;
    let sorted = false;
    const events: string[] = [];
    const currentView = () => view([
      ...(cookieOpen
        ? [
            node("cookie-dlg", { kind: "dialog", layer: "dialog", modal: true, zone: "overlay" }, [], [
              node("cookie-copy", { kind: "p", text: "We use cookies to personalize content." }),
              node("cookie-close", { kind: "button", text: "Close", wayOut: true, zone: "overlay" }, ["click"])
            ])
          ]
        : []),
      node("sort-drawer", { kind: "dialog", layer: "dialog", modal: true, dialogName: "Sort by", zone: "overlay" }, [], [
        node("sort-close", { kind: "button", text: "Close", dialogName: "Sort by", wayOut: true, zone: "overlay" }, ["click"]),
        node("opt-price", { kind: "button", text: "Price: Low to High", ...(sorted ? { selected: true } : {}), zone: "overlay" }, ["click"])
      ])
    ]);

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: sortGoal("g.iter32-concurrent-cookie-and-sort-drawer"),
      options: SYMBOLIC_OPTS,
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.targetRef === "cookie-close") cookieOpen = false;
        if (req.targetRef === "opt-price") sorted = true;
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });

    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["click:cookie-close", "click:opt-price"]);
    assert.equal(out.proofTrees[0]?.winner?.ruleId, "web.trans.dismiss-nested-modal-d1");
    assert.equal(out.proofTrees[1]?.winner?.ruleId, "web.trans.choose-button-sort-option");
  }
});
