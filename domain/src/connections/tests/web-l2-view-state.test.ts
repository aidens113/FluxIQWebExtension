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

function node(ref: string, attributes: EnvironmentNode["attributes"], actions: readonly string[] = [], children: readonly EnvironmentNode[] = []): EnvironmentNode {
  return { ref, attributes, ...(actions.length > 0 ? { actions: [...actions] } : {}), ...(children.length > 0 ? { children: [...children] } : {}) };
}

function view(nodes: readonly EnvironmentNode[]): EnvironmentView {
  return { nodes: [...nodes], settled: true };
}

const SYMBOLIC_OPTS = { reasoner: "symbolic", offlineEngine: true, recordings: true } as const;

async function loadKb() {
  const core = await loadCoreConnectionsRuntime();
  const kb = core.compileKnowledgeBase([core.FLUXIQ_GLOBAL_MODEL_V1, FLUXIQ_WEB_L2_PACK], webEnvironment);
  return { core, kb };
}

function verifyOffline(recordings: readonly unknown[]) {
  return Promise.resolve({ ok: recordings.length > 0, checkedSteps: recordings.length, summary: `Offline verified ${String(recordings.length)} step(s).` });
}

function viewStateExtractGoal(id: string, state: string, inputBindings: Readonly<Record<string, string | number | boolean>>): GoalSpec {
  return {
    id,
    kind: "sequence",
    inputBindings: { ...inputBindings },
    steps: [
      { id: "s1", kind: "achieve_facts", facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: state }] } }] },
      { id: "s2", kind: "extract_data", fields: ["title"] }
    ]
  };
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
  for (const form of ["learn more", "find out more", "read more", "see more", "more info", "more information", "for more information", "more details"]) {
    assert.ok(viewDetails.surfaceForms.includes(form), `view_details missing '${form}'`);
  }
  assert.deepEqual(
    [...(viewDetails.negatesConcepts ?? [])].sort(),
    ["next_batch", "next_page_control"]
  );
  assert.ok(!nextPage.surfaceForms.includes("see more"), "bare 'see more' must not be in next_page_control");

  const factRules = WEB_L2_RULES.filter((r) => r.kind === "fact");
  for (const ruleId of [
    "web.fact.nav-category-button", "web.fact.view-state-search-results-url-search",
    "web.fact.view-state-search-results-url-query-param", "web.fact.view-state-search-results-url-q-param",
    "web.fact.view-state-search-results-title", "web.fact.view-state-search-results-h1",
    "web.fact.view-state-nav-slug-link-current", "web.fact.view-state-nav-slug-tab-selected",
    "web.fact.view-state-nav-slug-button-pressed", "web.fact.view-state-nav-slug-h1",
    "web.fact.view-state-nav-slug-title", "web.fact.view-state-nav-slug-url",
    "web.fact.view-state-sorted-select-value", "web.fact.view-state-sorted-combobox-value",
    "web.fact.view-state-sorted-option-selected", "web.fact.view-state-sorted-menuitem-selected",
    "web.fact.view-state-sorted-url-sort-param", "web.fact.view-state-sorted-url-order-param",
    "web.fact.sort-control-mismatch-select-options", "web.fact.sort-control-mismatch-combobox"
  ]) {
    const rule = factRules.find((r) => r.id === ruleId);
    assert.ok(rule !== undefined, `Missing FactRule '${ruleId}'`);
    assert.equal(rule.stratum, 0, `${ruleId} must stay at stratum 0`);
  }
  for (const ruleId of ["web.fact.visible-sort-option-match-option", "web.fact.visible-sort-option-match-menuitem"]) {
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
  const { core, kb } = await loadKb();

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
      ? viewStateExtractGoal("goal.table-nav", "show_section", bindings)
      : { id: "goal.target-nav", kind: "extract_data", fields: ["title"], inputBindings: { ...bindings } };
    const outcome = await core.runSymbolicFluxNode({
      environment: webEnvironment, kb, goal, options: SYMBOLIC_OPTS, getView: currentView, verifyOffline,
      dispatch: async (req) => {
        if (req.action === "click") clicked.push(req.targetRef ?? "");
        if (req.targetRef === "nav-show") inSection = true;
        if (req.action === "read_list") return { ok: true, view: currentView(), data: { rows: [{ title: "Item 1" }], coverage: { more: false } } };
        return { ok: true, view: currentView() };
      }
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
      environment: webEnvironment, kb, options: SYMBOLIC_OPTS, getView: currentView, verifyOffline,
      goal: viewStateExtractGoal("goal.unlisted-btn-nav", "packages_view", { navCategory: "packages", targetSection: "packages_view" }),
      dispatch: async (req) => {
        if (req.action === "click") clicked.push(req.targetRef ?? "");
        if (req.targetRef === "btn-packages") active = true;
        if (req.action === "read_list") return { ok: true, view: currentView(), data: { rows: [{ title: "Pkg A" }], coverage: { more: false } } };
        return { ok: true, view: currentView() };
      }
    });
    assert.equal(outcome.status, "achieved");
    assert.deepEqual(clicked, ["btn-packages"]);
  }
});

test("Collapsed search trigger button/link opens search, latches search_results via h1, and never re-opens on results", async () => {
  const { core, kb } = await loadKb();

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
      environment: webEnvironment, kb, options: SYMBOLIC_OPTS, getView: currentView, verifyOffline,
      goal: viewStateExtractGoal(`goal.search-trigger-${triggerKind}`, "search_results", { searchQuery: "quantum optics" }),
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.targetRef === "search-toggle") searchOpen = true;
        if (req.targetRef === "search-in" && req.action === "type") {
          query = String(req.params.text ?? "");
          resultsShown = true;
          searchOpen = false;
        }
        if (req.action === "read_list") return { ok: true, view: currentView(), data: { rows: [{ title: "Paper 1" }], coverage: { more: false } } };
        return { ok: true, view: currentView() };
      }
    });
    assert.equal(outcome.status, "achieved");
    assert.deepEqual(events, ["click:search-toggle", "type:search-in", "read_list:table"]);
  }
});

test("Sort select prefers Order over unrelated Display dropdown, handles unlabeled options-only select, and latches sorted_results", async () => {
  const { core, kb } = await loadKb();

  {
    let orderVal = "Relevance";
    const events: string[] = [];
    const currentView = () => view([
      node("page-size", { kind: "select", name: "Display", value: "25", options: ["25", "50", "100"] }, ["select"]),
      node("sort-order", { kind: "select", name: "Order", value: orderVal, options: ["Relevance", "Submission date"] }, ["select"]),
      node("results", { kind: "table", text: "Items" }, ["read_list"])
    ]);
    const outcome = await core.runSymbolicFluxNode({
      environment: webEnvironment, kb, options: SYMBOLIC_OPTS, getView: currentView, verifyOffline,
      goal: viewStateExtractGoal("goal.order-vs-display", "sorted_results", { sortOption: "Submission date" }),
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.targetRef === "sort-order" && req.action === "select") orderVal = String(req.params.option ?? "");
        if (req.action === "read_list") return { ok: true, view: currentView(), data: { rows: [{ title: "Newest" }], coverage: { more: false } } };
        return { ok: true, view: currentView() };
      }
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
      environment: webEnvironment, kb, options: SYMBOLIC_OPTS, getView: currentView, verifyOffline,
      goal: viewStateExtractGoal("goal.unlabeled-sort-select", "sorted_results", { sortOption: "Downloads" }),
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.targetRef === "unlabeled-sort" && req.action === "select") selVal = String(req.params.option ?? "");
        if (req.action === "read_list") return { ok: true, view: currentView(), data: { rows: [{ title: "Top pkg" }], coverage: { more: false } } };
        return { ok: true, view: currentView() };
      }
    });
    assert.equal(outcome.status, "achieved");
    assert.deepEqual(events, ["select:unlabeled-sort", "read_list:results"]);
  }
});

test("2-page pagination fires immediately after batch_read past secondary lists and skips all 5 non-pagination distractors", async () => {
  const { core, kb } = await loadKb();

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
      environment: webEnvironment, kb, options: SYMBOLIC_OPTS, getView: currentView, verifyOffline,
      goal: { id: "goal.2page-distractors", kind: "extract_data", fields: ["title"], extraction: { batchLimit: 2 } },
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.action === "read_list") return { ok: true, view: currentView(), data: { rows: [{ title: `Row ${String(page)}` }], coverage: { more: page === 1 } } };
        if (req.action === "click" && req.targetRef === "more") {
          page = 2;
          return { ok: true, view: currentView() };
        }
        return { ok: false, error: `Unexpected ${req.action}:${req.targetRef ?? ""}` };
      }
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
      node("sidebar", { kind: "list", text: "Sidebar links" }, ["read_list"], [node(`sb-${String(page)}`, { kind: "li", text: "About" })])
    ]);
    const outcome = await core.runSymbolicFluxNode({
      environment: webEnvironment, kb, options: SYMBOLIC_OPTS, getView: currentView, verifyOffline,
      goal: { id: "goal.2page-next-action", kind: "extract_data", fields: ["title"], extraction: { batchLimit: 2 } },
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.action === "read_list") return { ok: true, view: currentView(), data: { rows: [{ title: `Page ${String(page)}` }], coverage: { more: page === 1 } } };
        if (req.action === "next_page" && req.targetRef === "items") {
          page = 2;
          return { ok: true, view: currentView() };
        }
        return { ok: false, error: `Unexpected ${req.action}:${req.targetRef ?? ""}` };
      }
    });
    assert.equal(outcome.status, "achieved");
    assert.deepEqual(events, ["read_list:items", "next_page:items", "read_list:items"]);
  }
});

test("Sort controls exclude repeating data-card links mentioning downloads and guard menuitems by sorted_results", async () => {
  const { core, kb } = await loadKb();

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
      goal: viewStateExtractGoal("goal.sort-excludes-cards", "sorted_results", { sortOption: "Downloads" }),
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
      goal: viewStateExtractGoal("goal.sort-select-beats-card-links", "sorted_results", { sortOption: "Downloads" }),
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
      goal: viewStateExtractGoal("goal.menuitem-sort-guard", "sorted_results", { sortOption: "Downloads" }),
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
  const { core, kb } = await loadKb();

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
      goal: viewStateExtractGoal("goal.disagreeing-order-url", "sorted_results", { sortOption: "Submission date (newest first)" }),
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
      goal: viewStateExtractGoal("goal.sort-option-label-button-trigger", "sorted_results", { sortOption: "Downloads" }),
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
  const { core, kb } = await loadKb();

  // Case 1: Both list and pagination link advertise next_page — target ONLY the list just read
  {
    let page = 1;
    const events: string[] = [];
    const currentView = () => view([
      node("0:390", { kind: "list", text: `Stories page ${String(page)}` }, page === 1 ? ["read_list", "next_page"] : ["read_list"], [
        node(`story-1-${String(page)}`, { kind: "li", text: `Story ${String(page)}A` }),
        node(`story-2-${String(page)}`, { kind: "li", text: `Story ${String(page)}B` }),
        node(`story-3-${String(page)}`, { kind: "li", text: `Story ${String(page)}C` })
      ]),
      ...(page === 1 ? [node("0:393", { kind: "link", text: "Page 2", link: "/newest/page/2" }, ["click", "next_page"])] : [])
    ]);
    const outcome = await core.runSymbolicFluxNode({
      environment: webEnvironment, kb, options: SYMBOLIC_OPTS, getView: currentView, verifyOffline,
      goal: { id: "goal.next-page-targets-list-not-link", kind: "extract_data", fields: ["title"], extraction: { batchLimit: 2 } },
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.action === "next_page") {
          assert.notEqual(req.targetRef, "0:393", "next_page must never target a pagination link node");
          if (req.targetRef === "0:390") {
            page = 2;
            return { ok: true, view: currentView() };
          }
        }
        if (req.action === "read_list") return { ok: true, view: currentView(), data: { rows: [{ title: `Story ${String(page)}A` }], coverage: { more: page === 1 } } };
        return { ok: false, error: `Unexpected ${req.action}:${req.targetRef ?? ""}` };
      }
    });
    assert.equal(outcome.status, "achieved");
    assert.deepEqual(events, ["read_list:0:390", "next_page:0:390", "read_list:0:390"]);
  }

  // Case 2: Only pagination link advertises next_page alongside click — click link, never next_page on link
  {
    let page = 1;
    const events: string[] = [];
    const currentView = () => view([
      node("0:390", { kind: "list", text: `Stories page ${String(page)}` }, ["read_list"], [
        node(`s-1-${String(page)}`, { kind: "li", text: `Entry ${String(page)}A` }),
        node(`s-2-${String(page)}`, { kind: "li", text: `Entry ${String(page)}B` }),
        node(`s-3-${String(page)}`, { kind: "li", text: `Entry ${String(page)}C` })
      ]),
      ...(page === 1 ? [node("0:393", { kind: "link", text: "Next", link: "/newest/page/2" }, ["click", "next_page"])] : [])
    ]);
    const outcome = await core.runSymbolicFluxNode({
      environment: webEnvironment, kb, options: SYMBOLIC_OPTS, getView: currentView, verifyOffline,
      goal: { id: "goal.click-link-not-next-page-on-link", kind: "extract_data", fields: ["title"], extraction: { batchLimit: 2 } },
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.action === "next_page") assert.fail(`next_page must never target non-list node ${req.targetRef ?? ""}`);
        if (req.action === "click" && req.targetRef === "0:393") {
          page = 2;
          return { ok: true, view: currentView() };
        }
        if (req.action === "read_list") return { ok: true, view: currentView(), data: { rows: [{ title: `Entry ${String(page)}A` }], coverage: { more: page === 1 } } };
        return { ok: false, error: `Unexpected ${req.action}:${req.targetRef ?? ""}` };
      }
    });
    assert.equal(outcome.status, "achieved");
    assert.deepEqual(events, ["read_list:0:390", "click:0:393", "read_list:0:390"]);
  }
});

test("Record/prose cookie, loading, and auth cues never false-block read_list, real blockers still fire, and search submit respects search_results", async () => {
  const { core, kb } = await loadKb();
  const runExtract = (getView: () => EnvironmentView, goal: GoalSpec, onDispatch?: (action: string, ref: string) => void) =>
    core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal,
      options: { reasoner: "symbolic", offlineEngine: true, recordings: true },
      getView,
      dispatch: async (req) => {
        onDispatch?.(req.action, req.targetRef ?? "");
        if (req.action === "read_list") {
          return { ok: true, view: getView(), data: { rows: [{ title: "Entry 1" }], coverage: { more: false } } };
        }
        return { ok: true, view: getView() };
      },
      verifyOffline
    });

  // 1a. Cookie mentions inside extractable paper abstracts do NOT trigger view_overlay_active("cookie_banner")
  {
    const events: string[] = [];
    const v1 = view([
      node("outside-close", { kind: "button", text: "Close" }, ["click"]),
      node("papers", { kind: "list", text: "Papers" }, ["read_list"], [
        node("p1", { kind: "li" }, [], [node("abs1", { kind: "p", text: "We study cookie policy compliance and we use cookies notices." })]),
        node("p2", { kind: "li" }, [], [node("abs2", { kind: "p", text: "Privacy choices in web browsers." })])
      ])
    ]);
    const out = await runExtract(() => v1, { id: "goal.cookie-in-record", kind: "extract_data", fields: ["title"] }, (a, r) => events.push(`${a}:${r}`));
    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["read_list:papers"]);
  }

  // 1b. Non-record cookie banner + reject button DOES activate cookie overlay and dismisses before read_list
  {
    let open = true;
    const events: string[] = [];
    const v1b = () => view([
      ...(open ? [node("cb-txt", { kind: "p", text: "We use cookies to improve your visit." }), node("cb-rej", { kind: "button", text: "Reject all" }, ["click"])] : []),
      node("items", { kind: "list", text: "Items" }, ["read_list"], [node("i1", { kind: "li", text: "One" }), node("i2", { kind: "li", text: "Two" })])
    ]);
    const out = await runExtract(v1b, { id: "goal.real-cookie-bar", kind: "extract_data", fields: ["title"] }, (a, r) => {
      events.push(`${a}:${r}`);
      if (r === "cb-rej") open = false;
    });
    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["click:cb-rej", "read_list:items"]);
  }

  // 2a. Card-level "Loading" text/disabled button/progressbar & prose mention do NOT block read_list when list is visible
  {
    const events: string[] = [];
    const v2 = view([
      node("note", { kind: "p", text: "Loading takes under a second" }),
      node("books", { kind: "list", text: "Books" }, ["read_list"], [
        node("b1", { kind: "li" }, [], [
          node("b1-t", { kind: "p", text: "Loading" }),
          node("b1-btn", { kind: "button", text: "Loading...", disabled: true }, ["click"]),
          node("b1-pb", { kind: "progressbar", text: "Loading" })
        ]),
        node("b2", { kind: "li" }, [], [node("b2-t", { kind: "p", text: "Available title" })])
      ])
    ]);
    const out = await runExtract(() => v2, { id: "goal.loading-in-cards", kind: "extract_data", fields: ["title"] }, (a, r) => events.push(`${a}:${r}`));
    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["read_list:books"]);
  }

  // 2b. Explicit progressbar / status loading node OUTSIDE records STILL triggers wait_for_text before read_list
  for (const spinner of [
    node("global-pb", { kind: "progressbar", text: "Loading" }),
    node("global-st", { kind: "status", text: "Loading results..." })
  ]) {
    let loaded = false;
    const events: string[] = [];
    const v2b = () => view([
      ...(!loaded ? [spinner] : [node("ready", { kind: "p", text: "Catalog ready" })]),
      node("books", { kind: "list", text: "Books" }, ["read_list"], [node("b1", { kind: "li", text: "A" }), node("b2", { kind: "li", text: "B" })])
    ]);
    const out = await runExtract(v2b, { id: `goal.${spinner.ref}`, kind: "extract_data", fields: ["title"], inputBindings: { readyText: "Catalog ready" } }, (a, r) => {
      events.push(`${a}:${r}`);
      if (a === "wait_for_text") loaded = true;
    });
    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["wait_for_text:", "read_list:books"]);
  }

  // 3a. Catalog cards with auth prompt text + secondary h2 do NOT block read_list when list is visible
  {
    const events: string[] = [];
    const v3a = view([
      node("side-h2", { kind: "h2", text: "Sign in" }),
      node("books", { kind: "list", text: "Catalog" }, ["read_list"], [
        node("c1", { kind: "li" }, [], [node("c1-p", { kind: "p", text: "Please log in to borrow" }), node("c1-a", { kind: "link", text: "Book A" }, ["click"])]),
        node("c2", { kind: "li" }, [], [node("c2-p", { kind: "p", text: "Sign in required to borrow" }), node("c2-a", { kind: "link", text: "Book B" }, ["click"])])
      ])
    ]);
    const out = await runExtract(() => v3a, { id: "goal.auth-in-cards", kind: "extract_data", fields: ["title"] }, (a, r) => events.push(`${a}:${r}`));
    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["read_list:books"]);
  }

  // 3b. Real auth dialog blocks read_list alongside a list; standalone password login blocks actions
  {
    const events: string[] = [];
    const dialogGated = view([node("dlg", { kind: "dialog", text: "Sign in" }), node("books", { kind: "list", text: "Catalog" }, ["read_list"], [node("c1", { kind: "li", text: "A" }), node("c2", { kind: "li", text: "B" })])]);
    const out = await runExtract(() => dialogGated, { id: "goal.real-auth-dlg", kind: "extract_data", fields: ["title"] }, (a, r) => events.push(`${a}:${r}`));
    assert.notEqual(out.status, "achieved");
    assert.equal(events.some((e) => e.startsWith("read_list:")), false, `read_list must be blocked by dlg, got ${JSON.stringify(events)}`);
  }
  {
    const events: string[] = [];
    const pwOnlyGate = view([node("pw", { kind: "field:password", name: "Password", value: "" }, ["type"]), node("nav-item", { kind: "link", text: "Members" }, ["click"])]);
    const out = await runExtract(() => pwOnlyGate, { id: "goal.real-auth-pw", kind: "achieve_facts", facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: "members" }] } }], inputBindings: { navCategory: "Members", targetSection: "members" } }, (a, r) => events.push(`${a}:${r}`));
    assert.notEqual(out.status, "achieved");
    assert.equal(events.includes("click:nav-item"), false, `nav click must be blocked by standalone login password field, got ${JSON.stringify(events)}`);
  }

  // 4. click-search-submit never re-clicks header Search button once view_state("search_results") is true
  {
    const events: string[] = [];
    const articleView: EnvironmentView = {
      context: { title: "Orbital mechanics - Encyclopedia" },
      settled: true,
      nodes: [
        node("hdr-search", { kind: "field[search]", name: "Search", value: "Orbital mechanics" }, ["click", "type"]),
        node("hdr-go", { kind: "button", text: "Search" }, ["click"]),
        node("art-h1", { kind: "h1", text: "Orbital mechanics" }),
        node("tbl", { kind: "table", text: "Missions" }, ["read_list"])
      ]
    };
    const out = await runExtract(() => articleView, viewStateExtractGoal("goal.no-repeat-search-submit", "search_results", { searchQuery: "Orbital mechanics" }), (a, r) => events.push(`${a}:${r}`));
    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["read_list:tbl"]);
  }
});

test("Informational 'more information' links never derive web_pagination_control and click-next-page-link respects unread lists", async () => {
  const { core, kb } = await loadKb();
  const verification = core.verifyKnowledgeBase([core.FLUXIQ_GLOBAL_MODEL_V1, FLUXIQ_WEB_L2_PACK], webEnvironment, { rejectShadowedRules: true });
  assert.equal(verification.ok, true, `Expected 0 verification errors, got: ${JSON.stringify(verification.issues)}`);
  assert.equal(verification.issues.filter((i) => i.severity === "error").length, 0);
  const inferApi = core as unknown as {
    groundAttributeText: unknown;
    ingestEnvironmentView: (input: { environment: typeof webEnvironment; view: EnvironmentView; lexicon: readonly unknown[]; groundText: unknown }) => { resolveRef: (nodeId: string) => string | undefined };
    runStratifiedInference: (input: { kb: typeof kb; workingMemory: unknown }) => { derivedFacts: readonly { predicate: string; args: readonly { kind: string; nodeId?: string; value?: unknown }[] }[] };
  };
  // 1. Direct stratified inference: informational links do NOT derive web_pagination_control; genuine "Next" does
  const infoView = view([
    node("info-1", { kind: "link", text: "Click here for more information." }, ["click"]),
    node("info-2", { kind: "link", text: "This is a good article. Click here for more information." }, ["click"]),
    node("next-1", { kind: "link", text: "Next" }, ["click"])
  ]);
  const wm = inferApi.ingestEnvironmentView({ environment: webEnvironment, view: infoView, lexicon: kb.lexicon, groundText: inferApi.groundAttributeText });
  const inferred = inferApi.runStratifiedInference({ kb, workingMemory: wm });
  const paginationRefs = inferred.derivedFacts
    .filter((f) => f.predicate === "web_pagination_control")
    .map((f) => wm.resolveRef(String(f.args[0]?.nodeId ?? f.args[0]?.value ?? "")));
  assert.deepEqual(paginationRefs, ["next-1"], `Expected only genuine 'Next' to derive web_pagination_control, got ${JSON.stringify(paginationRefs)}`);

  // 2. End-to-end: article view with only informational links never fires click-next-page-link
  {
    const events: string[] = [];
    const proseOnly = view([
      node("info-1", { kind: "link", text: "Click here for more information." }, ["click"]),
      node("info-2", { kind: "link", text: "This is a good article. Click here for more information." }, ["click"]),
      node("art-h1", { kind: "h1", text: "Summary" })
    ]);
    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment, kb, options: SYMBOLIC_OPTS, getView: () => proseOnly, verifyOffline,
      goal: { id: "goal.no-info-pagination", kind: "extract_data", fields: ["title"] },
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        return { ok: true, view: proseOnly };
      }
    });
    assert.deepEqual(events.filter((e) => e.startsWith("click:")), [], `Informational links must never be clicked, got ${JSON.stringify(events)}`);
    assert.equal(out.proofTrees.some((pt) => pt.winner?.ruleId === "web.trans.click-next-page-link" || pt.runnerUps.some((r) => r.ruleId === "web.trans.click-next-page-link" && r.reason === "outranked")), false);
  }

  // 3. Fallback click-next-page-link never fires (nor competes as candidate) while an unread extractable list exists
  {
    const events: string[] = [];
    const unreadView = view([
      node("tbl", { kind: "table", text: "Records" }, ["read_list"], [node("r1", { kind: "row", text: "Row 1" }), node("r2", { kind: "row", text: "Row 2" })]),
      node("next-1", { kind: "link", text: "Next" }, ["click"])
    ]);
    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment, kb, options: SYMBOLIC_OPTS, getView: () => unreadView, verifyOffline,
      goal: { id: "goal.no-premature-pagination", kind: "extract_data", fields: ["title"], extraction: { batchLimit: 1 } },
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.action === "read_list") return { ok: true, view: unreadView, data: { rows: [{ title: "Row 1" }], coverage: { more: true } } };
        return { ok: false, error: `Unexpected ${req.action}:${req.targetRef ?? ""}` };
      }
    });
    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["read_list:tbl"]);
    const firstStepRules = [out.proofTrees[0]?.winner?.ruleId, ...(out.proofTrees[0]?.runnerUps.filter((r) => r.reason === "outranked").map((r) => r.ruleId) ?? [])];
    assert.equal(firstStepRules.includes("web.trans.click-next-page-link"), false, "click-next-page-link must not match before read_list");
  }
});
