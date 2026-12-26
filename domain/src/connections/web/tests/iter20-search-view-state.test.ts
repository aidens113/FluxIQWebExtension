import assert from "node:assert/strict";
import { test } from "node:test";
import type { GoalSpec } from "@fluxiq/contracts/connections";
import type { EnvironmentNode, EnvironmentView } from "@fluxiq/contracts/environment-nodes";
import { webEnvironment } from "../../../environment";
import {
  FLUXIQ_WEB_L2_PACK,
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
  const kb = core.compileKnowledgeBase([core.FLUXIQ_GLOBAL_MODEL_V1, FLUXIQ_WEB_L2_PACK], webEnvironment);
  return { core, kb };
}

function verifyOffline(recordings: readonly unknown[]) {
  return Promise.resolve({
    ok: recordings.length > 0,
    checkedSteps: recordings.length,
    summary: `Offline verified ${String(recordings.length)} step(s).`
  });
}

function searchAndExtractGoal(id: string, searchQuery: string): GoalSpec {
  return {
    id,
    kind: "sequence",
    inputBindings: { searchQuery },
    steps: [
      { id: "s1", kind: "achieve_facts", facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: "search_results" }] } }] },
      { id: "s2", kind: "extract_data", fields: ["title"] }
    ]
  };
}

function sortAndExtractGoal(id: string, sortOption: string): GoalSpec {
  return {
    id,
    kind: "sequence",
    inputBindings: { sortOption },
    steps: [
      { id: "s1", kind: "achieve_facts", facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: "sorted_results" }] } }] },
      { id: "s2", kind: "extract_data", fields: ["title"] }
    ]
  };
}

test("iter20 search & sorted view-state rules register cleanly at stratum 0 and pass strict KB verifier", async () => {
  const { core, kb } = await loadKb();
  assert.ok(kb.factRules.length > 0);

  const ids = WEB_L2_RULES.map((rule) => rule.id);
  assert.equal(new Set(ids).size, ids.length, "WEB_L2_RULES must not contain duplicate rule IDs");

  for (const slug of ["s", "k", "keyword", "keywords", "term", "terms", "find", "text"] as const) {
    const id = `web.fact.view-state-search-results-url-${slug}-param`;
    const rule = WEB_L2_RULES.find((r) => r.kind === "fact" && r.id === id);
    assert.ok(rule !== undefined, `Missing FactRule '${id}'`);
    assert.equal(rule.stratum, 0);
  }

  for (const suffix of ["search-field", "text-field"] as const) {
    for (const shape of ["list", "list-child", "list-grandchild", "list-record", "list-nested-record"] as const) {
      const id = `web.fact.view-state-search-results-instant-${suffix}-${shape}`;
      const rule = WEB_L2_RULES.find((r) => r.kind === "fact" && r.id === id);
      assert.ok(rule !== undefined, `Missing FactRule '${id}'`);
      assert.equal(rule.stratum, 0);
    }
  }

  for (const kind of ["button", "clickable", "link"] as const) {
    for (const suffix of ["closed", "sort-control", "in-sort-control"] as const) {
      const id = `web.fact.view-state-sorted-${kind}-${suffix}`;
      const rule = WEB_L2_RULES.find((r) => r.kind === "fact" && r.id === id);
      assert.ok(rule !== undefined, `Missing FactRule '${id}'`);
      assert.equal(rule.stratum, 0);
    }
  }

  const verification = core.verifyKnowledgeBase([core.FLUXIQ_GLOBAL_MODEL_V1, FLUXIQ_WEB_L2_PACK], webEnvironment, {
    rejectShadowedRules: true
  });
  assert.equal(verification.ok, true, `Expected 0 verification errors, got: ${JSON.stringify(verification.issues)}`);
  assert.equal(verification.issues.filter((i) => i.severity === "error").length, 0);
});

test("standard search query-param URLs (?s=curry, ?k=laptop, keyword/term/find/text) derive search_results and extract", async () => {
  const { core, kb } = await loadKb();

  const cases: readonly { readonly param: string; readonly query: string }[] = [
    { param: "s", query: "curry" },
    { param: "k", query: "laptop" },
    { param: "keyword", query: "kettle" },
    { param: "keywords", query: "boots" },
    { param: "term", query: "camera" },
    { param: "terms", query: "coffee" },
    { param: "find", query: "jacket" },
    { param: "text", query: "mug" }
  ];

  for (const tc of cases) {
    let submitted = false;
    const events: string[] = [];
    const currentView = () =>
      view(
        [
          node("search-box", { kind: "field[search]", placeholder: "Item search", value: submitted ? tc.query : "" }, ["click", "type", "clear"]),
          node("catalog", { kind: "list", text: "Catalog" }, ["read_list"])
        ],
        {
          url: submitted ? `/?${tc.param}=${tc.query}` : "/",
          title: "Storefront"
        }
      );

    const outcome = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: searchAndExtractGoal(`goal.search-url-${tc.param}`, tc.query),
      options: SYMBOLIC_OPTS,
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.action === "type" && req.targetRef === "search-box") submitted = true;
        if (req.action === "read_list") {
          return { ok: true, view: currentView(), data: { rows: [{ title: `Result ${tc.query}` }], coverage: { more: false } } };
        }
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });

    assert.equal(outcome.status, "achieved", `Expected achieved for ?${tc.param}=${tc.query}, got ${outcome.status}`);
    assert.deepEqual(events, ["type:search-box", "read_list:catalog"]);
  }
});

test("instant-search SPA updates list in-place without URL/title/h1 change and derives search_results for field[search] and field", async () => {
  const { core, kb } = await loadKb();

  // Case A: field[search] with instant-filtered repeating list items (no URL, title, or h1 change)
  {
    let typed = false;
    const events: string[] = [];
    const currentView = () =>
      view(
        [
          node("search-box", { kind: "field[search]", placeholder: "What are you looking for?", value: typed ? "curry" : "" }, ["click", "type", "clear"]),
          node("results-list", { kind: "list", text: "Products" }, ["read_list"], [
            node("item-1", { kind: "li" }, [], [
              node("item-1-title", { kind: "h3", text: typed ? "Red Curry Paste" : "Featured Tea" })
            ]),
            node("item-2", { kind: "li" }, [], [
              node("item-2-title", { kind: "h3", text: typed ? "Yellow Curry Powder" : "Featured Jam" })
            ])
          ])
        ],
        { url: "/catalog", title: "Catalog" }
      );

    const outcome = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: searchAndExtractGoal("goal.instant-search-spa", "curry"),
      options: SYMBOLIC_OPTS,
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.action === "type" && req.targetRef === "search-box") typed = true;
        if (req.action === "read_list") {
          return { ok: true, view: currentView(), data: { rows: [{ title: "Red Curry Paste" }], coverage: { more: false } } };
        }
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });

    assert.equal(outcome.status, "achieved");
    assert.deepEqual(events, ["type:search-box", "read_list:results-list"]);
  }

  // Case B: plain `field` already holding searchQuery with matching read_list text derives search_results directly
  {
    const events: string[] = [];
    const currentView = () =>
      view(
        [
          node("plain-input", { kind: "field", value: "laptop" }, ["click", "type", "clear"]),
          node("results-list", { kind: "list", text: "Products" }, ["read_list"], [
            node("card-1", { kind: "article", text: "Ultralight Laptop 14" })
          ])
        ],
        { url: "/browse", title: "Browse" }
      );

    const outcome = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: searchAndExtractGoal("goal.instant-search-plain-field", "laptop"),
      options: SYMBOLIC_OPTS,
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.action === "read_list") {
          return { ok: true, view: currentView(), data: { rows: [{ title: "Ultralight Laptop 14" }], coverage: { more: false } } };
        }
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });

    assert.equal(outcome.status, "achieved");
    assert.deepEqual(events, ["read_list:results-list"]);
  }

  // Case C: search field populated but list does NOT match searchQuery -> does NOT falsely latch search_results; falls back to submit click
  {
    let submitted = false;
    const events: string[] = [];
    const currentView = () =>
      view(
        [
          node("search-box", { kind: "field[search]", value: "curry" }, ["click", "type", "clear"]),
          node("search-submit", { kind: "button", text: "Search" }, ["click"]),
          node("results-list", { kind: "list", text: "Products" }, ["read_list"], [
            node("item-1", { kind: "li" }, [], [
              node("item-1-title", { kind: "h3", text: submitted ? "Green Curry Sauce" : "Unrelated Biscuits" })
            ])
          ])
        ],
        { url: "/", title: "Home" }
      );

    const outcome = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: searchAndExtractGoal("goal.instant-search-no-false-positive", "curry"),
      options: SYMBOLIC_OPTS,
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.targetRef === "search-submit") submitted = true;
        if (req.action === "read_list") {
          return { ok: true, view: currentView(), data: { rows: [{ title: "Green Curry Sauce" }], coverage: { more: false } } };
        }
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });

    assert.equal(outcome.status, "achieved");
    assert.deepEqual(events, ["click:search-submit", "read_list:results-list"]);
  }
});

test("sorted_results detects clickable/link sort_control triggers and controls inside sort_control parent without firing on product cards", async () => {
  const { core, kb } = await loadKb();

  // Case A: button, clickable, and link carrying Sort + sortOption latch sorted_results directly
  for (const kind of ["button", "clickable", "link"] as const) {
    const events: string[] = [];
    const sortedView = view([
      node("sort-ctrl", { kind, name: "Sort by", text: "Lowest price" }, ["click"]),
      node("catalog", { kind: "list", text: "Catalog" }, ["read_list"])
    ]);

    const outcome = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: sortAndExtractGoal(`goal.sorted-self-${kind}`, "Lowest price"),
      options: SYMBOLIC_OPTS,
      getView: () => sortedView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.action === "read_list") {
          return { ok: true, view: sortedView, data: { rows: [{ title: "Item 1" }], coverage: { more: false } } };
        }
        return { ok: true, view: sortedView };
      },
      verifyOffline
    });

    assert.equal(outcome.status, "achieved");
    assert.deepEqual(events, ["read_list:catalog"]);
  }

  // Case B: button, clickable, and link inside a non-open sort_control parent latch sorted_results
  for (const kind of ["button", "clickable", "link"] as const) {
    const events: string[] = [];
    const sortedView = view([
      node("sort-wrap", { kind: "div", name: "Sort by" }, [], [
        node("sort-active", { kind, text: "Newest" }, ["click"])
      ]),
      node("catalog", { kind: "list", text: "Catalog" }, ["read_list"])
    ]);

    const outcome = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: sortAndExtractGoal(`goal.sorted-parent-${kind}`, "Newest"),
      options: SYMBOLIC_OPTS,
      getView: () => sortedView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.action === "read_list") {
          return { ok: true, view: sortedView, data: { rows: [{ title: "Item 2" }], coverage: { more: false } } };
        }
        return { ok: true, view: sortedView };
      },
      verifyOffline
    });

    assert.equal(outcome.status, "achieved");
    assert.deepEqual(events, ["read_list:catalog"]);
  }

  // Case C: product card button/link inside repeating records MUST NOT falsely latch sorted_results
  {
    let sorted = false;
    const events: string[] = [];
    const currentView = () =>
      view([
        node("sort-select", { kind: "select", name: "Sort by", value: sorted ? "Newest" : "Featured", options: ["Featured", "Newest"] }, ["select"]),
        node("catalog", { kind: "list", text: "Catalog" }, ["read_list"], [
          node("row-1", { kind: "li" }, [], [
            node("row-1-sort-like", { kind: "link", name: "Sort by", text: "Newest" }, ["click"])
          ]),
          node("row-2", { kind: "li" }, [], [
            node("row-2-sort-like", { kind: "link", name: "Sort by", text: "Popular" }, ["click"])
          ])
        ])
      ]);

    const outcome = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: sortAndExtractGoal("goal.sorted-record-guard", "Newest"),
      options: SYMBOLIC_OPTS,
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.action === "select" && req.targetRef === "sort-select") sorted = true;
        if (req.action === "read_list") {
          return { ok: true, view: currentView(), data: { rows: [{ title: "Item 3" }], coverage: { more: false } } };
        }
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });

    assert.equal(outcome.status, "achieved");
    assert.deepEqual(events, ["select:sort-select", "read_list:catalog"]);
  }

  // Case D: closed `link` / `clickable` sort dropdown trigger changing from "Relevance" to "Lowest Price" latches sorted_results without URL sort param
  for (const kind of ["link", "clickable"] as const) {
    let sorted = false;
    const events: string[] = [];
    const currentView = () =>
      view([
        node(
          "sort-trigger",
          { kind, text: sorted ? "Lowest Price" : "Relevance", ...(sorted ? { closed: true } : { open: true }) },
          ["click"]
        ),
        ...(!sorted
          ? [
              node("sort-menu", { kind: "div" }, [], [
                node("opt-rel", { kind, text: "Relevance", current: true }, ["click"]),
                node("opt-low", { kind, text: "Lowest Price" }, ["click"])
              ])
            ]
          : []),
        node("catalog", { kind: "list", text: "Catalog" }, ["read_list"], [
          node("row-1", { kind: "li" }, [], [
            node("row-1-badge", { kind, text: "Lowest Price", closed: true }, ["click"])
          ]),
          node("row-2", { kind: "li" }, [], [
            node("row-2-badge", { kind, text: "Standard Price", closed: true }, ["click"])
          ])
        ])
      ]);

    const outcome = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: sortAndExtractGoal(`goal.sorted-closed-trigger-${kind}`, "Lowest Price"),
      options: SYMBOLIC_OPTS,
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.targetRef === "opt-low") sorted = true;
        if (req.action === "read_list") {
          return { ok: true, view: currentView(), data: { rows: [{ title: "Item 4" }], coverage: { more: false } } };
        }
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });

    assert.equal(outcome.status, "achieved");
    assert.deepEqual(events, ["click:opt-low", "read_list:catalog"]);
  }
});
