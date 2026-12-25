import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import type { GoalSpec } from "@fluxiq/contracts/connections";
import type { EnvironmentNode, EnvironmentView } from "@fluxiq/contracts/environment-nodes";
import { webEnvironment } from "../../environment";
import {
  FLUXIQ_WEB_L2_PACK,
  loadCoreConnectionsRuntime,
  WEB_L2_FACTS,
  WEB_L2_LEXICON,
  WEB_L2_RULES
} from "../index";
import { MIND2WEB_PHRASE_CONCEPT_MAP } from "../mind2web-miner";

function findRepoRoot(startDir: string): string {
  let cursor = path.resolve(startDir);
  for (;;) {
    if (existsSync(path.join(cursor, "pnpm-workspace.yaml"))) return cursor;
    const parent = path.dirname(cursor);
    if (parent === cursor) return path.resolve(startDir, "..", "..", "..");
    cursor = parent;
  }
}

const HERE = path.dirname(fileURLToPath(import.meta.url));
const WEB_PACK_DIR = path.resolve(findRepoRoot(HERE), "domain", "src", "connections", "web");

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

function hasFieldAlias(canonical: string, alias: string): boolean {
  return WEB_L2_FACTS.some(
    (fact) =>
      fact.predicate === "field_alias" &&
      fact.args[0]?.kind === "literal" &&
      fact.args[0].value === canonical &&
      fact.args[1]?.kind === "literal" &&
      fact.args[1].value === alias
  );
}

function hasIsA(child: string): boolean {
  return WEB_L2_FACTS.some(
    (fact) =>
      fact.predicate === "is_a" &&
      fact.args[0]?.kind === "literal" &&
      fact.args[0].value === child
  );
}

function collectSourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...collectSourceFiles(full));
    else if (entry.isFile() && entry.name.endsWith(".ts")) out.push(full);
  }
  return out;
}

test("Web L2 lexicon and facts cover dismiss_control, pagination, field_alias, taxonomy, sort_option, and nav_category", () => {
  const dismissControl = WEB_L2_LEXICON.find((e) => e.concept === "dismiss_control");
  const dismissOverlay = WEB_L2_LEXICON.find((e) => e.concept === "dismiss_overlay");
  assert.ok(dismissControl !== undefined, "dismiss_control lexicon entry missing");
  assert.ok(dismissOverlay !== undefined, "dismiss_overlay lexicon entry missing");
  for (const entry of [dismissControl, dismissOverlay]) {
    assert.ok(!entry.surfaceForms.includes("skip"), `${entry.concept} must not include bare 'skip'`);
    assert.ok(
      entry.surfaceForms.every((f) => !f.includes("skip to")),
      `${entry.concept} must not match skip-to-content links`
    );
  }
  assert.ok(
    MIND2WEB_PHRASE_CONCEPT_MAP.every((m) => !m.pattern.test("skip to main content")),
    "Mind2Web phrase concept map must not map 'skip to main content'"
  );

  const nextPage = WEB_L2_LEXICON.find((e) => e.concept === "next_page_control");
  assert.ok(nextPage !== undefined);
  for (const form of ["more", "page 2", "older", "next results", "older posts", "show more", "load more", "view more"]) {
    assert.ok(nextPage.surfaceForms.includes(form), `next_page_control missing '${form}'`);
  }

  assert.ok(WEB_L2_LEXICON.some((e) => e.concept === "sort_option"));
  assert.ok(WEB_L2_LEXICON.some((e) => e.concept === "nav_category"));

  const expectedAliases: readonly (readonly [string, string])[] = [
    ["resource_ref", "url"], ["resource_ref", "href"], ["resource_ref", "link"],
    ["score", "points"], ["score", "votes"], ["score", "upvotes"], ["score", "stars"], ["score", "karma"],
    ["comments", "replies"], ["comments", "answers"],
    ["author", "by"], ["author", "owner"], ["author", "posted by"], ["author", "submitted by"],
    ["published_at", "submitted"], ["published_at", "published"], ["published_at", "released"], ["published_at", "updated"], ["published_at", "date"],
    ["views", "downloads"], ["views", "installs"],
    ["duration", "length"],
    ["tags", "language"], ["tags", "category"], ["tags", "difficulty"], ["tags", "license"],
    ["version", "release"], ["version", "edition"],
    ["level", "rank"], ["level", "lvl"]
  ];
  for (const [canonical, alias] of expectedAliases) {
    assert.ok(hasFieldAlias(canonical, alias), `Missing field_alias(${canonical}, ${alias})`);
  }

  for (const kind of ["combobox", "navigation", "main", "table", "row", "columnheader", "rowheader", "time", "status", "alert", "progressbar"]) {
    assert.ok(hasIsA(kind), `Missing taxonomy is_a fact for '${kind}'`);
  }

  for (const methodId of [
    "web.method.navigate-search-sort-extract",
    "web.method.extract-batch-next-page-repeat",
    "web.method.open-item-read-back"
  ]) {
    assert.ok(WEB_L2_RULES.some((r) => r.kind === "method" && r.id === methodId), `Missing MethodRule '${methodId}'`);
  }
});

test("dismiss-modal-close never clicks 'Skip to main content' or outside Close buttons, but closes genuine covering overlays", async () => {
  const core = await loadCoreConnectionsRuntime();
  const kb = core.compileKnowledgeBase([core.FLUXIQ_GLOBAL_MODEL_V1, FLUXIQ_WEB_L2_PACK], webEnvironment);
  const clearGoal: GoalSpec = {
    id: "goal.clear",
    kind: "achieve_facts",
    facts: [{ atom: { predicate: "web_view_clear", args: [{ kind: "literal", value: true }] } }]
  };

  // Case 1: skip-link outside overlay + false-positive covered node -> MUST NOT click skip-link
  {
    const clicked: string[] = [];
    const skipView = view([
      node("skip", { kind: "link", text: "Skip to main content" }, ["click"]),
      node("outside-close", { kind: "button", text: "Close" }, ["click"]),
      node("covered-btn", { kind: "button", text: "Action", covered: true }, ["click"])
    ]);
    const outcome = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: clearGoal,
      options: { reasoner: "symbolic", offlineEngine: true, recordings: true },
      getView: () => skipView,
      dispatch: async (req) => {
        if (req.action === "click") clicked.push(req.targetRef ?? "");
        return { ok: true, view: skipView };
      },
      verifyOffline
    });
    assert.deepEqual(clicked, [], `Must not click skip-link or outside close button, clicked: ${JSON.stringify(clicked)}`);
    assert.notEqual(outcome.status, "achieved");
  }

  // Case 2: skip-link EVEN inside a dialog -> MUST NOT click skip-link; depth-3 dismiss button IS clicked
  {
    let open = true;
    const clicked: string[] = [];
    const currentView = () => open
      ? view([
          node("overlay", { kind: "dialog", layer: "layer", covers: "main-btn" }, [], [
            node("wrap1", { kind: "region" }, [], [
              node("wrap2", { kind: "region" }, [], [
                node("skip-in-dlg", { kind: "link", text: "Skip to main content" }, ["click"]),
                node("dismiss-btn", { kind: "button", text: "Dismiss announcement" }, ["click"])
              ])
            ])
          ]),
          node("main-btn", { kind: "button", text: "Open item", covered: true }, ["click"])
        ])
      : view([node("main-btn", { kind: "button", text: "Open item" }, ["click"])]);
    const outcome = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: clearGoal,
      options: { reasoner: "symbolic", offlineEngine: true, recordings: true },
      getView: currentView,
      dispatch: async (req) => {
        if (req.action === "click") clicked.push(req.targetRef ?? "");
        if (req.targetRef === "dismiss-btn") open = false;
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });
    assert.equal(outcome.status, "achieved");
    assert.deepEqual(clicked, ["dismiss-btn"]);
  }
});

test("extract_data unblocks open-matching-target, guards lasting controls, and avoids 'Learn more' pagination collisions", async () => {
  const core = await loadCoreConnectionsRuntime();
  const kb = core.compileKnowledgeBase([core.FLUXIQ_GLOBAL_MODEL_V1, FLUXIQ_WEB_L2_PACK], webEnvironment);

  // Case 1: targetQuery opens section link "Show" during extract_data, skips when current: true, then extracts list
  {
    let inSection = false;
    const events: string[] = [];
    const currentView = () => view([
      node("show-link", { kind: "link", text: "Show", ...(inSection ? { current: true } : {}) }, ["click"]),
      node("items", { kind: "table", text: inSection ? "Show items" : "Front items" }, ["read_list"])
    ]);
    const outcome = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: { id: "goal.section-extract", kind: "extract_data", fields: ["title"], inputBindings: { targetQuery: "Show" } },
      options: { reasoner: "symbolic", offlineEngine: true, recordings: true },
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.action === "click" && req.targetRef === "show-link") {
          inSection = true;
          return { ok: true, view: currentView() };
        }
        if (req.action === "read_list") {
          return { ok: true, view: currentView(), data: { rows: [{ title: "Item A" }], coverage: { more: false } } };
        }
        return { ok: false, error: `Unexpected ${req.action}` };
      },
      verifyOffline
    });
    assert.equal(outcome.status, "achieved");
    assert.deepEqual(events, ["click:show-link", "read_list:items"]);
  }

  // Case 2: open-matching-target refuses lasting controls during extract_data
  {
    const clicked: string[] = [];
    const dangerView = view([
      node("danger", { kind: "button", text: "Delete permanently" }, ["click"]),
      node("items", { kind: "table", text: "Records" }, ["read_list"])
    ]);
    const outcome = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: { id: "goal.safe-extract", kind: "extract_data", fields: ["title"], inputBindings: { targetQuery: "Delete permanently" } },
      options: { reasoner: "symbolic", offlineEngine: true, recordings: true },
      getView: () => dangerView,
      dispatch: async (req) => {
        if (req.action === "click") clicked.push(req.targetRef ?? "");
        if (req.action === "read_list") {
          return { ok: true, view: dangerView, data: { rows: [{ title: "Safe" }], coverage: { more: false } } };
        }
        return { ok: true, view: dangerView };
      },
      verifyOffline
    });
    assert.equal(outcome.status, "achieved");
    assert.deepEqual(clicked, []);
  }

  // Case 3: "Learn more" is NOT clicked as pagination; bare "More" IS clicked
  {
    let page = 1;
    const events: string[] = [];
    const currentView = () => view([
      node("learn", { kind: "link", text: "Learn more" }, ["click"]),
      node("items", { kind: "table", text: `Page ${String(page)}` }, ["read_list"]),
      ...(page === 1 ? [node("more", { kind: "link", text: "More" }, ["click"])] : [])
    ]);
    const outcome = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: { id: "goal.more-page", kind: "extract_data", fields: ["title"] },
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
});

test("navCategory -> search -> submit fallback -> ARIA combobox sort -> extract executes cleanly", async () => {
  const core = await loadCoreConnectionsRuntime();
  const kb = core.compileKnowledgeBase([core.FLUXIQ_GLOBAL_MODEL_V1, FLUXIQ_WEB_L2_PACK], webEnvironment);
  let onCategory = false;
  let query = "";
  let resultsLoaded = false;
  let menuOpen = false;
  let sortValue = "Best match";
  const events: string[] = [];

  const currentView = () => view([
    node("nav-newest", { kind: "link", text: "Newest", ...(onCategory ? { current: true } : {}) }, ["click"]),
    node("search-box", { kind: "field[search]", placeholder: "Search", value: query }, ["click", "type"]),
    node("search-go", { kind: "button", text: "Submit search" }, ["click"]),
    node("sort-cb", { kind: "combobox", name: "Sort by", value: sortValue, ...(menuOpen ? { open: true } : {}) }, ["click"]),
    ...(menuOpen
      ? [
          node("opt-stars", { kind: "option", text: "Most stars", ...(sortValue === "Most stars" ? { selected: true } : {}) }, ["click"])
        ]
      : []),
    ...(resultsLoaded ? [node("res-heading", { kind: "h2", text: "Search results" })] : []),
    node("results-list", { kind: "table", text: "Results" }, ["read_list"])
  ]);

  const outcome = await core.runSymbolicFluxNode({
    environment: webEnvironment,
    kb,
    goal: {
      id: "goal.full-nav-search-sort",
      kind: "extract_data",
      fields: ["title", "score"],
      inputBindings: { navCategory: "Newest", searchQuery: "widgets", sortOption: "Most stars" }
    },
    options: { reasoner: "symbolic", offlineEngine: true, recordings: true },
    getView: currentView,
    dispatch: async (req) => {
      events.push(`${req.action}:${req.targetRef ?? ""}`);
      if (req.targetRef === "nav-newest") {
        onCategory = true;
        return { ok: true, view: currentView() };
      }
      if (req.targetRef === "search-box" && req.action === "type") {
        query = String(req.params.text ?? "");
        return { ok: true, view: currentView() };
      }
      if (req.targetRef === "search-go") {
        resultsLoaded = true;
        return { ok: true, view: currentView() };
      }
      if (req.targetRef === "sort-cb") {
        menuOpen = true;
        return { ok: true, view: currentView() };
      }
      if (req.targetRef === "opt-stars") {
        sortValue = "Most stars";
        menuOpen = false;
        return { ok: true, view: currentView() };
      }
      if (req.action === "read_list") {
        return { ok: true, view: currentView(), data: { rows: [{ title: "Widget A", score: "99" }], coverage: { more: false } } };
      }
      return { ok: false, error: `Unexpected ${req.action}:${req.targetRef ?? ""}` };
    },
    verifyOffline
  });

  assert.equal(outcome.status, "achieved");
  assert.deepEqual(events, [
    "click:nav-newest",
    "type:search-box",
    "click:search-go",
    "click:sort-cb",
    "click:opt-stars",
    "read_list:results-list"
  ]);
});

test("scroll-lazy-list scrolls down on lazy lists when scrollForMore is set and no pagination control exists", async () => {
  const core = await loadCoreConnectionsRuntime();
  const kb = core.compileKnowledgeBase([core.FLUXIQ_GLOBAL_MODEL_V1, FLUXIQ_WEB_L2_PACK], webEnvironment);
  let loadedAll = false;
  const actions: string[] = [];
  const currentView = () => view([node("feed", { kind: "item", text: loadedAll ? "All items" : "Partial" }, ["read_list"])]);

  const outcome = await core.runSymbolicFluxNode({
    environment: webEnvironment,
    kb,
    goal: { id: "goal.lazy-scroll", kind: "extract_data", fields: ["title"], inputBindings: { scrollForMore: true } },
    options: { reasoner: "symbolic", offlineEngine: true, recordings: true },
    getView: currentView,
    dispatch: async (req) => {
      actions.push(req.action);
      if (req.action === "read_list") {
        return { ok: true, view: currentView(), data: { rows: [{ title: loadedAll ? "Row 2" : "Row 1" }], coverage: { more: !loadedAll } } };
      }
      if (req.action === "scroll") {
        assert.equal(req.params.direction, "down");
        loadedAll = true;
        return { ok: true, view: currentView() };
      }
      return { ok: false, error: `Unexpected ${req.action}` };
    },
    verifyOffline
  });
  assert.equal(outcome.status, "achieved");
  assert.deepEqual(actions, ["read_list", "scroll", "read_list"]);
});

test("open-matching-target + returnToList supports drill-down back navigation", async () => {
  const core = await loadCoreConnectionsRuntime();
  const kb = core.compileKnowledgeBase([core.FLUXIQ_GLOBAL_MODEL_V1, FLUXIQ_WEB_L2_PACK], webEnvironment);
  let onDetail = false;
  let returned = false;
  const events: string[] = [];
  const currentView = () => onDetail && !returned
    ? view([
        node("heading", { kind: "h1", text: "Article Detail" }),
        node("body", { kind: "p", text: "Full specification details" })
      ])
    : view([
        node("item", { kind: "link", text: "Article Detail", ...(returned ? { current: true } : {}) }, ["click"]),
        node("list", { kind: "table", text: "Catalog" }, ["read_list"])
      ]);

  const outcome = await core.runSymbolicFluxNode({
    environment: webEnvironment,
    kb,
    goal: {
      id: "goal.drill-back",
      kind: "extract_data",
      fields: ["title"],
      inputBindings: { targetQuery: "Article Detail", returnToList: true }
    },
    options: { reasoner: "symbolic", offlineEngine: true, recordings: true },
    getView: currentView,
    dispatch: async (req) => {
      events.push(req.action);
      if (req.action === "click") {
        onDetail = true;
        return { ok: true, view: currentView() };
      }
      if (req.action === "back") {
        returned = true;
        return { ok: true, view: currentView() };
      }
      if (req.action === "read_list") {
        return { ok: true, view: currentView(), data: { rows: [{ title: "Article Detail" }], coverage: { more: false } } };
      }
      return { ok: false, error: `Unexpected ${req.action}` };
    },
    verifyOffline
  });
  assert.equal(outcome.status, "achieved");
  assert.deepEqual(events, ["click", "back", "read_list"]);
});

test("Web L2 pack source stays 100% site-agnostic (zero domains, URLs, CSS classes, or benchmark site names)", () => {
  const forbidden = /\b(?:hackernews|ycombinator|news\.ycombinator|wikipedia|osrs|oldschool|runescape|arxiv|github|pypi|crates\.io|mdn|stackoverflow|openlibrary|lobsters|lobste\.rs|ds-skip-link|skip-link|mw-content-text|athing)\b|https?:\/\//iu;
  for (const filePath of collectSourceFiles(WEB_PACK_DIR)) {
    const text = readFileSync(filePath, "utf8");
    const match = forbidden.exec(text);
    assert.equal(match, null, `Site-specific term or URL ${JSON.stringify(match?.[0])} found in ${filePath}`);
  }
});

test("Iter 4 lexicon and view-state FactRules cover triggers, sort controls, pagination exclusions, and context_matches", () => {
  const searchSubmit = WEB_L2_LEXICON.find((e) => e.concept === "search_submit");
  const sortControl = WEB_L2_LEXICON.find((e) => e.concept === "sort_control");
  const sortOption = WEB_L2_LEXICON.find((e) => e.concept === "sort_option");
  const viewDetails = WEB_L2_LEXICON.find((e) => e.concept === "view_details");
  const nextPage = WEB_L2_LEXICON.find((e) => e.concept === "next_page_control");
  assert.ok(searchSubmit && sortControl && sortOption && viewDetails && nextPage);

  for (const form of ["search", "open search", "toggle search", "search bar", "find"]) {
    assert.ok(searchSubmit.surfaceForms.includes(form), `search_submit missing '${form}'`);
  }
  for (const form of ["sort", "sort by", "order", "display"]) {
    assert.ok(sortControl.surfaceForms.includes(form), `sort_control missing '${form}'`);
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
    "web.fact.view-state-sorted-url-order-param"
  ]) {
    const rule = factRules.find((r) => r.id === ruleId);
    assert.ok(rule !== undefined, `Missing FactRule '${ruleId}'`);
    assert.equal(rule.stratum, 0, `${ruleId} must stay at stratum 0`);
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

  // Case 1: nav bar inside a layout <table> (no <nav>, no aria-current) with story title containing "Show"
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

  // Case 2: unlisted navCategory on a button advances sequence via pressed: true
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
          // Simulate narrow results layout collapsing the search bar again after submitting.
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

  // Case 1: Display page-size dropdown beside Order sort dropdown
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

  // Case 2: Unlabeled <select> matched purely by its options containing sortOption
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

  // Case 1: click "More" pagination link past secondary sidebar list & all 5 distractors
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

  // Case 2: next_page action fires immediately after batch_read past secondary sidebar list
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
