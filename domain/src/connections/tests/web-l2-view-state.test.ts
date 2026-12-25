import assert from "node:assert/strict";
import { test } from "node:test";
import type { GoalSpec } from "@fluxiq/contracts/connections";
import type { EnvironmentNode, EnvironmentView } from "@fluxiq/contracts/environment-nodes";
import { webEnvironment } from "../../environment";
import {
  FLUXIQ_WEB_L2_PACK,
  loadCoreConnectionsRuntime,
  WEB_L2_LEXICON,
  WEB_L2_RULES
} from "../index";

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

function view(nodes: readonly EnvironmentNode[]): EnvironmentView {
  return { nodes: [...nodes], settled: true };
}

function verifyOffline(recordings: readonly unknown[]) {
  return Promise.resolve({
    ok: recordings.length > 0,
    checkedSteps: recordings.length,
    summary: `Offline verified ${String(recordings.length)} step(s).`
  });
}

test("Iter 4 lexicon and view-state FactRules cover triggers, sort controls, pagination exclusions, and context_matches", () => {
  const searchSubmit = WEB_L2_LEXICON.find((e) => e.concept === "search_submit");
  const sortControl = WEB_L2_LEXICON.find((e) => e.concept === "sort_control");
  const sortOptionLabel = WEB_L2_LEXICON.find((e) => e.concept === "sort_option_label");
  const sortOption = WEB_L2_LEXICON.find((e) => e.concept === "sort_option");
  const viewDetails = WEB_L2_LEXICON.find((e) => e.concept === "view_details");
  const nextPage = WEB_L2_LEXICON.find((e) => e.concept === "next_page_control");
  assert.ok(searchSubmit && sortControl && sortOptionLabel && sortOption && viewDetails && nextPage);

  for (const form of ["search", "open search", "toggle search", "search bar", "find"]) {
    assert.ok(searchSubmit.surfaceForms.includes(form), `search_submit missing '${form}'`);
  }
  for (const form of ["sort", "sort by", "order", "display"]) {
    assert.ok(sortControl.surfaceForms.includes(form), `sort_control missing '${form}'`);
  }
  for (const form of ["relevance", "best match", "most relevant", "featured", "recommended", "popular", "newest", "top rated"]) {
    assert.ok(sortOptionLabel.surfaceForms.includes(form), `sort_option_label missing '${form}'`);
  }
  for (const form of ["submission date", "downloads"]) {
    assert.ok(sortOption.surfaceForms.includes(form), `sort_option missing '${form}'`);
  }
  assert.equal(
    new Set(sortOption.surfaceForms).size,
    sortOption.surfaceForms.length,
    "sort_option must not contain duplicate surface forms"
  );
  for (const form of ["learn more", "read more", "see more", "more info", "more details"]) {
    assert.ok(viewDetails.surfaceForms.includes(form), `view_details missing '${form}'`);
  }
  assert.deepEqual(
    [...(viewDetails.negatesConcepts ?? [])].sort(),
    ["next_batch", "next_page_control"]
  );
  assert.ok(!nextPage.surfaceForms.includes("see more"), "bare 'see more' must not be in next_page_control");

  const factRules = WEB_L2_RULES.filter((r) => r.kind === "fact");
  for (const ruleId of [
    "web.fact.nav-category-button",
    "web.fact.view-state-search-results-url-search",
    "web.fact.view-state-search-results-url-query-param",
    "web.fact.view-state-search-results-url-q-param",
    "web.fact.view-state-search-results-title",
    "web.fact.view-state-search-results-h1",
    "web.fact.view-state-nav-slug-link-current",
    "web.fact.view-state-nav-slug-tab-selected",
    "web.fact.view-state-nav-slug-button-pressed",
    "web.fact.view-state-nav-slug-h1",
    "web.fact.view-state-nav-slug-title",
    "web.fact.view-state-nav-slug-url",
    "web.fact.view-state-sorted-select-value",
    "web.fact.view-state-sorted-combobox-value",
    "web.fact.view-state-sorted-option-selected",
    "web.fact.view-state-sorted-menuitem-selected",
    "web.fact.view-state-sorted-url-sort-param",
    "web.fact.view-state-sorted-url-order-param",
    "web.fact.sort-control-mismatch-select-options",
    "web.fact.sort-control-mismatch-combobox"
  ]) {
    const rule = factRules.find((r) => r.id === ruleId);
    assert.ok(rule !== undefined, `Missing FactRule '${ruleId}'`);
    assert.equal(rule.stratum, 0, `${ruleId} must stay at stratum 0`);
  }
  for (const ruleId of [
    "web.fact.visible-sort-option-match-option",
    "web.fact.visible-sort-option-match-menuitem"
  ]) {
    const rule = factRules.find((r) => r.id === ruleId);
    assert.ok(rule !== undefined, `Missing FactRule '${ruleId}'`);
    assert.equal(rule.stratum, 1, `${ruleId} must stay at stratum 1`);
  }
  for (const rule of factRules) {
    for (const clause of rule.when) {
      if (clause.atom.predicate === "context_matches") {
        assert.equal(clause.atom.args.length, 2, `${rule.id} context_matches must take 2 args`);
      }
    }
  }
});

test("Table-hosted nav links, lowercase navCategory, unlisted button category, and targetQuery prefer short nav labels", async () => {
  const core = await loadCoreConnectionsRuntime();
  const kb = core.compileKnowledgeBase([core.FLUXIQ_GLOBAL_MODEL_V1, FLUXIQ_WEB_L2_PACK], webEnvironment);

  for (const bindings of [
    { navCategory: "Show", targetSection: "show_section" },
    { navCategory: "show", targetSection: "show_section" },
    { targetQuery: "Show" }
  ] as const) {
    let inSection = false;
    const clicked: string[] = [];
    const currentView = () => view([
      node("layout-table", { kind: "table" }, [], [
        node("top-bar", { kind: "row" }, [], [
          node("nav-new", { kind: "link", text: "New" }, ["click"]),
          node("nav-show", { kind: "link", text: "Show", ...(inSection ? { current: true } : {}) }, ["click"]),
          node("nav-ask", { kind: "link", text: "Ask" }, ["click"])
        ])
      ]),
      node("story-1", { kind: "link", text: "Show: A Very Long Project Announcement Title" }, ["click"]),
      ...(inSection ? [node("sec-h1", { kind: "h1", text: "Show" })] : []),
      node("feed", { kind: "table", text: inSection ? "Show items" : "Front items" }, ["read_list"])
    ]);
    const goal: GoalSpec = "navCategory" in bindings
      ? {
          id: "goal.table-nav",
          kind: "sequence",
          inputBindings: { ...bindings },
          steps: [
            { id: "s1", kind: "achieve_facts", facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: "show_section" }] } }] },
            { id: "s2", kind: "extract_data", fields: ["title"] }
          ]
        }
      : { id: "goal.target-nav", kind: "extract_data", fields: ["title"], inputBindings: { ...bindings } };
    const outcome = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal,
      options: { reasoner: "symbolic", offlineEngine: true, recordings: true },
      getView: currentView,
      dispatch: async (req) => {
        if (req.action === "click") clicked.push(req.targetRef ?? "");
        if (req.targetRef === "nav-show") inSection = true;
        if (req.action === "read_list") {
          return { ok: true, view: currentView(), data: { rows: [{ title: "Item 1" }], coverage: { more: false } } };
        }
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });
    assert.equal(outcome.status, "achieved");
    assert.deepEqual(clicked, ["nav-show"], `Expected nav-show for ${JSON.stringify(bindings)}, got ${JSON.stringify(clicked)}`);
  }

  {
    let active = false;
    const clicked: string[] = [];
    const currentView = () => view([
      node("btn-packages", { kind: "button", text: "Packages", ...(active ? { pressed: true } : {}) }, ["click"]),
      node("list", { kind: "table", text: "Items" }, ["read_list"])
    ]);
    const outcome = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: {
        id: "goal.unlisted-btn-nav",
        kind: "sequence",
        inputBindings: { navCategory: "packages", targetSection: "packages_view" },
        steps: [
          { id: "s1", kind: "achieve_facts", facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: "packages_view" }] } }] },
          { id: "s2", kind: "extract_data", fields: ["title"] }
        ]
      },
      options: { reasoner: "symbolic", offlineEngine: true, recordings: true },
      getView: currentView,
      dispatch: async (req) => {
        if (req.action === "click") clicked.push(req.targetRef ?? "");
        if (req.targetRef === "btn-packages") active = true;
        if (req.action === "read_list") {
          return { ok: true, view: currentView(), data: { rows: [{ title: "Pkg A" }], coverage: { more: false } } };
        }
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });
    assert.equal(outcome.status, "achieved");
    assert.deepEqual(clicked, ["btn-packages"]);
  }
});

test("Collapsed search trigger button/link opens search, latches search_results via h1, and never re-opens on results", async () => {
  const core = await loadCoreConnectionsRuntime();
  const kb = core.compileKnowledgeBase([core.FLUXIQ_GLOBAL_MODEL_V1, FLUXIQ_WEB_L2_PACK], webEnvironment);

  for (const triggerKind of ["button", "link"] as const) {
    let searchOpen = false;
    let query = "";
    let resultsShown = false;
    const events: string[] = [];
    const currentView = () => view([
      ...(searchOpen
        ? [node("search-in", { kind: "field[search]", name: "Search bar", value: query }, ["click", "type"])]
        : [node("search-toggle", { kind: triggerKind, name: triggerKind === "button" ? "Toggle search" : "Open search" }, ["click"])]),
      ...(resultsShown ? [node("res-h1", { kind: "h1", text: "quantum optics" })] : [node("home-h1", { kind: "h1", text: "Welcome" })]),
      node("table", { kind: "table", text: "Records" }, ["read_list"])
    ]);
    const outcome = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: {
        id: `goal.search-trigger-${triggerKind}`,
        kind: "sequence",
        inputBindings: { searchQuery: "quantum optics" },
        steps: [
          { id: "s1", kind: "achieve_facts", facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: "search_results" }] } }] },
          { id: "s2", kind: "extract_data", fields: ["title"] }
        ]
      },
      options: { reasoner: "symbolic", offlineEngine: true, recordings: true },
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.targetRef === "search-toggle") searchOpen = true;
        if (req.targetRef === "search-in" && req.action === "type") {
          query = String(req.params.text ?? "");
          resultsShown = true;
          searchOpen = false;
        }
        if (req.action === "read_list") {
          return { ok: true, view: currentView(), data: { rows: [{ title: "Paper 1" }], coverage: { more: false } } };
        }
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });
    assert.equal(outcome.status, "achieved");
    assert.deepEqual(events, ["click:search-toggle", "type:search-in", "read_list:table"]);
  }
});

test("Sort select prefers Order over unrelated Display dropdown, handles unlabeled options-only select, and latches sorted_results", async () => {
  const core = await loadCoreConnectionsRuntime();
  const kb = core.compileKnowledgeBase([core.FLUXIQ_GLOBAL_MODEL_V1, FLUXIQ_WEB_L2_PACK], webEnvironment);

  {
    let orderVal = "Relevance";
    const events: string[] = [];
    const currentView = () => view([
      node("page-size", { kind: "select", name: "Display", value: "25", options: ["25", "50", "100"] }, ["select"]),
      node("sort-order", { kind: "select", name: "Order", value: orderVal, options: ["Relevance", "Submission date"] }, ["select"]),
      node("results", { kind: "table", text: "Items" }, ["read_list"])
    ]);
    const outcome = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: {
        id: "goal.order-vs-display",
        kind: "sequence",
        inputBindings: { sortOption: "Submission date" },
        steps: [
          { id: "s1", kind: "achieve_facts", facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: "sorted_results" }] } }] },
          { id: "s2", kind: "extract_data", fields: ["title"] }
        ]
      },
      options: { reasoner: "symbolic", offlineEngine: true, recordings: true },
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.targetRef === "sort-order" && req.action === "select") orderVal = String(req.params.option ?? "");
        if (req.action === "read_list") {
          return { ok: true, view: currentView(), data: { rows: [{ title: "Newest" }], coverage: { more: false } } };
        }
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });
    assert.equal(outcome.status, "achieved");
    assert.deepEqual(events, ["select:sort-order", "read_list:results"]);
  }

  {
    let selVal = "Relevance";
    const events: string[] = [];
    const currentView = () => view([
      node("unlabeled-sort", { kind: "select", value: selVal, options: ["Relevance", "Downloads"] }, ["select"]),
      node("results", { kind: "table", text: "Packages" }, ["read_list"])
    ]);
    const outcome = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: {
        id: "goal.unlabeled-sort-select",
        kind: "sequence",
        inputBindings: { sortOption: "Downloads" },
        steps: [
          { id: "s1", kind: "achieve_facts", facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: "sorted_results" }] } }] },
          { id: "s2", kind: "extract_data", fields: ["title"] }
        ]
      },
      options: { reasoner: "symbolic", offlineEngine: true, recordings: true },
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.targetRef === "unlabeled-sort" && req.action === "select") selVal = String(req.params.option ?? "");
        if (req.action === "read_list") {
          return { ok: true, view: currentView(), data: { rows: [{ title: "Top pkg" }], coverage: { more: false } } };
        }
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });
    assert.equal(outcome.status, "achieved");
    assert.deepEqual(events, ["select:unlabeled-sort", "read_list:results"]);
  }
});

test("2-page pagination fires immediately after batch_read past secondary lists and skips all 5 non-pagination distractors", async () => {
  const core = await loadCoreConnectionsRuntime();
  const kb = core.compileKnowledgeBase([core.FLUXIQ_GLOBAL_MODEL_V1, FLUXIQ_WEB_L2_PACK], webEnvironment);

  {
    let page = 1;
    const events: string[] = [];
    const currentView = () => view([
      node("d-learn", { kind: "link", text: "Learn more" }, ["click"]),
      node("d-read", { kind: "link", text: "Read more" }, ["click"]),
      node("d-see", { kind: "link", text: "See more" }, ["click"]),
      node("d-info", { kind: "link", text: "More info" }, ["click"]),
      node("d-details", { kind: "link", text: "More details" }, ["click"]),
      node("items", { kind: "table", text: `Primary records page ${String(page)}` }, ["read_list"], [
        node(`r1-${String(page)}`, { kind: "row", text: `Row ${String(page)}A` }),
        node(`r2-${String(page)}`, { kind: "row", text: `Row ${String(page)}B` }),
        node(`r3-${String(page)}`, { kind: "row", text: `Row ${String(page)}C` })
      ]),
      node("sidebar", { kind: "list", text: "Sidebar links" }, ["read_list"], [
        node(`s1-${String(page)}`, { kind: "li", text: "About" })
      ]),
      ...(page === 1 ? [node("more", { kind: "link", text: "More" }, ["click"])] : [])
    ]);
    const outcome = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: { id: "goal.2page-distractors", kind: "extract_data", fields: ["title"], extraction: { batchLimit: 2 } },
      options: { reasoner: "symbolic", offlineEngine: true, recordings: true },
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.action === "read_list") {
          return { ok: true, view: currentView(), data: { rows: [{ title: `Row ${String(page)}` }], coverage: { more: page === 1 } } };
        }
        if (req.action === "click" && req.targetRef === "more") {
          page = 2;
          return { ok: true, view: currentView() };
        }
        return { ok: false, error: `Unexpected ${req.action}:${req.targetRef ?? ""}` };
      },
      verifyOffline
    });
    assert.equal(outcome.status, "achieved");
    assert.deepEqual(events, ["read_list:items", "click:more", "read_list:items"]);
  }

  {
    let page = 1;
    const events: string[] = [];
    const currentView = () => view([
      node("items", { kind: "table", text: `Primary records page ${String(page)}` }, page === 1 ? ["read_list", "next_page"] : ["read_list"], [
        node(`p1-${String(page)}`, { kind: "row", text: `Page ${String(page)}A` }),
        node(`p2-${String(page)}`, { kind: "row", text: `Page ${String(page)}B` }),
        node(`p3-${String(page)}`, { kind: "row", text: `Page ${String(page)}C` })
      ]),
      node("sidebar", { kind: "list", text: "Sidebar links" }, ["read_list"], [
        node(`sb-${String(page)}`, { kind: "li", text: "About" })
      ])
    ]);
    const outcome = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: { id: "goal.2page-next-action", kind: "extract_data", fields: ["title"], extraction: { batchLimit: 2 } },
      options: { reasoner: "symbolic", offlineEngine: true, recordings: true },
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.action === "read_list") {
          return { ok: true, view: currentView(), data: { rows: [{ title: `Page ${String(page)}` }], coverage: { more: page === 1 } } };
        }
        if (req.action === "next_page" && req.targetRef === "items") {
          page = 2;
          return { ok: true, view: currentView() };
        }
        return { ok: false, error: `Unexpected ${req.action}:${req.targetRef ?? ""}` };
      },
      verifyOffline
    });
    assert.equal(outcome.status, "achieved");
    assert.deepEqual(events, ["read_list:items", "next_page:items", "read_list:items"]);
  }
});

test("Sort controls exclude repeating data-card links mentioning downloads and guard menuitems by sorted_results", async () => {
  const core = await loadCoreConnectionsRuntime();
  const kb = core.compileKnowledgeBase([core.FLUXIQ_GLOBAL_MODEL_V1, FLUXIQ_WEB_L2_PACK], webEnvironment);

  // Case 1: repeating package cards inside a read_list container mention "downloads" — click sort bar link, never card link
  {
    let sorted = false;
    const events: string[] = [];
    const currentView = () => view([
      node("sort-bar", { kind: "region" }, [], [
        node("sort-rel", { kind: "link", text: "Relevance", ...(!sorted ? { current: true } : {}) }, ["click"]),
        node("sort-dl", { kind: "link", text: "Downloads", ...(sorted ? { current: true } : {}) }, ["click"])
      ]),
      node("pkg-list", { kind: "list", text: "Packages" }, ["read_list"], [
        node("card-1", { kind: "li" }, [], [
          node("card-1-link", { kind: "link", text: "alpha-pkg 1.0 - 500k downloads" }, ["click"])
        ]),
        node("card-2", { kind: "li" }, [], [
          node("card-2-link", { kind: "link", text: "beta-pkg 2.0 - 200k downloads" }, ["click"])
        ])
      ])
    ]);
    const outcome = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: {
        id: "goal.sort-excludes-cards",
        kind: "sequence",
        inputBindings: { sortOption: "Downloads" },
        steps: [
          { id: "s1", kind: "achieve_facts", facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: "sorted_results" }] } }] },
          { id: "s2", kind: "extract_data", fields: ["title"] }
        ]
      },
      options: { reasoner: "symbolic", offlineEngine: true, recordings: true },
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.targetRef === "sort-dl") sorted = true;
        if (req.action === "read_list") {
          return { ok: true, view: currentView(), data: { rows: [{ title: "alpha-pkg" }], coverage: { more: false } } };
        }
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });
    assert.equal(outcome.status, "achieved");
    assert.deepEqual(events, ["click:sort-dl", "read_list:pkg-list"]);
  }

  // Case 2: card links mentioning "downloads" are ignored even when the only valid sort control is a select dropdown
  {
    let sortVal = "Relevance";
    const events: string[] = [];
    const currentView = () => view([
      node("sort-sel", { kind: "select", name: "Sort by", value: sortVal, options: ["Relevance", "Downloads"] }, ["select"]),
      node("pkg-list", { kind: "list", text: "Packages" }, ["read_list"], [
        node("c1", { kind: "li" }, [], [node("c1-link", { kind: "link", text: "pkg-a 120k downloads" }, ["click"])]),
        node("c2", { kind: "li" }, [], [node("c2-link", { kind: "link", text: "pkg-b 90k downloads" }, ["click"])])
      ])
    ]);
    const outcome = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: {
        id: "goal.sort-select-beats-card-links",
        kind: "sequence",
        inputBindings: { sortOption: "Downloads" },
        steps: [
          { id: "s1", kind: "achieve_facts", facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: "sorted_results" }] } }] },
          { id: "s2", kind: "extract_data", fields: ["title"] }
        ]
      },
      options: { reasoner: "symbolic", offlineEngine: true, recordings: true },
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.targetRef === "sort-sel" && req.action === "select") sortVal = String(req.params.option ?? "");
        if (req.action === "read_list") {
          return { ok: true, view: currentView(), data: { rows: [{ title: "pkg-a" }], coverage: { more: false } } };
        }
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });
    assert.equal(outcome.status, "achieved");
    assert.deepEqual(events, ["select:sort-sel", "read_list:pkg-list"]);
  }

  // Case 3: menuitem sort chooses only matching menuitem and stops once sorted_results is true
  {
    let sorted = false;
    const events: string[] = [];
    const currentView = () => ({
      context: { url: sorted ? "https://catalog.example/items?sort=downloads" : "https://catalog.example/items" },
      settled: true,
      nodes: [
        node("mi-other", { kind: "menuitem", text: "Account settings" }, ["click"]),
        node("mi-dl", { kind: "menuitem", text: "Downloads" }, ["click"]),
        node("pkg-list", { kind: "table", text: "Items" }, ["read_list"])
      ]
    });
    const outcome = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: {
        id: "goal.menuitem-sort-guard",
        kind: "sequence",
        inputBindings: { sortOption: "Downloads" },
        steps: [
          { id: "s1", kind: "achieve_facts", facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: "sorted_results" }] } }] },
          { id: "s2", kind: "extract_data", fields: ["title"] }
        ]
      },
      options: { reasoner: "symbolic", offlineEngine: true, recordings: true },
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.targetRef === "mi-dl") sorted = true;
        if (req.action === "read_list") {
          return { ok: true, view: currentView(), data: { rows: [{ title: "Item 1" }], coverage: { more: false } } };
        }
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });
    assert.equal(outcome.status, "achieved");
    assert.deepEqual(events, ["click:mi-dl", "read_list:pkg-list"]);
  }
});

test("Disagreeing sort select prevents premature sorted_results URL latch, and sort-option trigger button opens sort menu", async () => {
  const core = await loadCoreConnectionsRuntime();
  const kb = core.compileKnowledgeBase([core.FLUXIQ_GLOBAL_MODEL_V1, FLUXIQ_WEB_L2_PACK], webEnvironment);

  // Case 1: default URL already carries order= param, but active <select> disagrees with requested sortOption
  {
    let orderVal = "Announcement date (newest first)";
    let currentUrl = "https://papers.example/search?query=transformers&order=-announced_date_first";
    const events: string[] = [];
    const currentView = () => ({
      context: { url: currentUrl },
      settled: true,
      nodes: [
        node("page-size", { kind: "select", name: "Display", value: "50", options: ["25", "50", "100"] }, ["select"]),
        node("sort-order", {
          kind: "select",
          name: "Order",
          value: orderVal,
          options: ["Announcement date (newest first)", "Submission date (newest first)"]
        }, ["select"]),
        node("results", { kind: "list", text: "Search results" }, ["read_list"])
      ]
    });
    const outcome = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: {
        id: "goal.disagreeing-order-url",
        kind: "sequence",
        inputBindings: { sortOption: "Submission date (newest first)" },
        steps: [
          { id: "s1", kind: "achieve_facts", facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: "sorted_results" }] } }] },
          { id: "s2", kind: "extract_data", fields: ["title"] }
        ]
      },
      options: { reasoner: "symbolic", offlineEngine: true, recordings: true },
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.targetRef === "sort-order" && req.action === "select") {
          orderVal = String(req.params.option ?? "");
          currentUrl = "https://papers.example/search?query=transformers&order=-submitted_date";
        }
        if (req.action === "read_list") {
          return { ok: true, view: currentView(), data: { rows: [{ title: "Paper 1" }], coverage: { more: false } } };
        }
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });
    assert.equal(outcome.status, "achieved");
    assert.deepEqual(events, ["select:sort-order", "read_list:results"]);
  }

  // Case 2: <button>Relevance</button> (unlabeled by "Sort by") opens sort menu when sortOption="Downloads",
  // and unrelated Display select does not block URL sort latch after choosing Downloads.
  {
    let menuOpen = false;
    let activeSort = "Relevance";
    let currentUrl = "https://packages.example/search?q=serde";
    const events: string[] = [];
    const currentView = () => ({
      context: { url: currentUrl },
      settled: true,
      nodes: [
        node("page-size", { kind: "select", name: "Display", value: "25", options: ["25", "50", "100"] }, ["select"]),
        node("sort-trigger", { kind: "button", text: activeSort, ...(menuOpen ? { open: true } : {}) }, ["click"]),
        ...(menuOpen
          ? [
              node("mi-rel", { kind: "menuitem", text: "Relevance" }, ["click"]),
              node("mi-dl", { kind: "menuitem", text: "Downloads" }, ["click"]),
              node("mi-recent-dl", { kind: "menuitem", text: "Recent Downloads" }, ["click"])
            ]
          : []),
        node("pkg-list", { kind: "list", text: "Packages" }, ["read_list"], [
          node("card-1", { kind: "li" }, [], [
            node("card-1-link", { kind: "link", text: "alpha-crate 1.0 - 900k downloads" }, ["click"]),
            node("card-1-btn", { kind: "button", text: "Relevance" }, ["click"])
          ]),
          node("card-2", { kind: "li" }, [], [
            node("card-2-link", { kind: "link", text: "beta-crate 2.0 - 400k downloads" }, ["click"])
          ])
        ])
      ]
    });
    const outcome = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: {
        id: "goal.sort-option-label-button-trigger",
        kind: "sequence",
        inputBindings: { sortOption: "Downloads" },
        steps: [
          { id: "s1", kind: "achieve_facts", facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: "sorted_results" }] } }] },
          { id: "s2", kind: "extract_data", fields: ["title"] }
        ]
      },
      options: { reasoner: "symbolic", offlineEngine: true, recordings: true },
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.targetRef === "sort-trigger") menuOpen = true;
        if (req.targetRef === "mi-dl") {
          activeSort = "Downloads";
          menuOpen = false;
          currentUrl = "https://packages.example/search?q=serde&sort=downloads";
        }
        if (req.action === "read_list") {
          return { ok: true, view: currentView(), data: { rows: [{ title: "alpha-crate" }], coverage: { more: false } } };
        }
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });
    assert.equal(outcome.status, "achieved");
    assert.deepEqual(events, ["click:sort-trigger", "click:mi-dl", "read_list:pkg-list"]);
  }
});

test("next_page never targets a pagination link node after read_list on a list", async () => {
  const core = await loadCoreConnectionsRuntime();
  const kb = core.compileKnowledgeBase([core.FLUXIQ_GLOBAL_MODEL_V1, FLUXIQ_WEB_L2_PACK], webEnvironment);

  // Case 1: Both the list container and the pagination link advertise next_page —
  // next_page must target ONLY the list that was just read, never the link node.
  {
    let page = 1;
    const events: string[] = [];
    const currentView = () => view([
      node("0:390", { kind: "list", text: `Stories page ${String(page)}` }, page === 1 ? ["read_list", "next_page"] : ["read_list"], [
        node(`story-1-${String(page)}`, { kind: "li", text: `Story ${String(page)}A` }),
        node(`story-2-${String(page)}`, { kind: "li", text: `Story ${String(page)}B` }),
        node(`story-3-${String(page)}`, { kind: "li", text: `Story ${String(page)}C` })
      ]),
      ...(page === 1
        ? [node("0:393", { kind: "link", text: "Page 2", link: "/newest/page/2" }, ["click", "next_page"])]
        : [])
    ]);
    const outcome = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: { id: "goal.next-page-targets-list-not-link", kind: "extract_data", fields: ["title"], extraction: { batchLimit: 2 } },
      options: { reasoner: "symbolic", offlineEngine: true, recordings: true },
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.action === "next_page") {
          assert.notEqual(req.targetRef, "0:393", "next_page must never target a pagination link node");
          if (req.targetRef === "0:390") {
            page = 2;
            return { ok: true, view: currentView() };
          }
        }
        if (req.action === "read_list") {
          return { ok: true, view: currentView(), data: { rows: [{ title: `Story ${String(page)}A` }], coverage: { more: page === 1 } } };
        }
        return { ok: false, error: `Unexpected ${req.action}:${req.targetRef ?? ""}` };
      },
      verifyOffline
    });
    assert.equal(outcome.status, "achieved");
    assert.deepEqual(events, ["read_list:0:390", "next_page:0:390", "read_list:0:390"]);
  }

  // Case 2: Only the pagination link advertises next_page alongside click while the list does not —
  // must click the pagination link instead of dispatching next_page against the link node.
  {
    let page = 1;
    const events: string[] = [];
    const currentView = () => view([
      node("0:390", { kind: "list", text: `Stories page ${String(page)}` }, ["read_list"], [
        node(`s-1-${String(page)}`, { kind: "li", text: `Entry ${String(page)}A` }),
        node(`s-2-${String(page)}`, { kind: "li", text: `Entry ${String(page)}B` }),
        node(`s-3-${String(page)}`, { kind: "li", text: `Entry ${String(page)}C` })
      ]),
      ...(page === 1
        ? [node("0:393", { kind: "link", text: "Next", link: "/newest/page/2" }, ["click", "next_page"])]
        : [])
    ]);
    const outcome = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: { id: "goal.click-link-not-next-page-on-link", kind: "extract_data", fields: ["title"], extraction: { batchLimit: 2 } },
      options: { reasoner: "symbolic", offlineEngine: true, recordings: true },
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.action === "next_page") {
          assert.fail(`next_page must never target non-list node ${req.targetRef ?? ""}`);
        }
        if (req.action === "click" && req.targetRef === "0:393") {
          page = 2;
          return { ok: true, view: currentView() };
        }
        if (req.action === "read_list") {
          return { ok: true, view: currentView(), data: { rows: [{ title: `Entry ${String(page)}A` }], coverage: { more: page === 1 } } };
        }
        return { ok: false, error: `Unexpected ${req.action}:${req.targetRef ?? ""}` };
      },
      verifyOffline
    });
    assert.equal(outcome.status, "achieved");
    assert.deepEqual(events, ["read_list:0:390", "click:0:393", "read_list:0:390"]);
  }
});
