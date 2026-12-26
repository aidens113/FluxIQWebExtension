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

function hasEquivalentTo(left: string, right: string): boolean {
  return WEB_L2_FACTS.some(
    (fact) =>
      fact.predicate === "equivalent_to" &&
      fact.args[0]?.kind === "literal" &&
      fact.args[0].value === left &&
      fact.args[1]?.kind === "literal" &&
      fact.args[1].value === right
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
  const navCategory = WEB_L2_LEXICON.find((e) => e.concept === "nav_category");
  assert.ok(navCategory !== undefined);
  for (const form of ["recent", "latest", "active", "newest"]) {
    assert.ok(navCategory.surfaceForms.includes(form), `nav_category missing '${form}'`);
  }
  for (const [left, right] of [["newest", "recent"], ["newest", "latest"], ["popular", "top"]] as const) {
    assert.ok(hasEquivalentTo(left, right), `Missing equivalent_to(${left}, ${right})`);
  }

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

  // Case 1a: bare covered node without modal/dialog/cookie_banner does NOT block whole page as view_overlay_active
  {
    const clicked: string[] = [];
    const bareCoveredView = view([
      node("skip", { kind: "link", text: "Skip to main content" }, ["click"]),
      node("outside-close", { kind: "button", text: "Close" }, ["click"]),
      node("covered-btn", { kind: "button", text: "Action", covered: true }, ["click"])
    ]);
    const outcome = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: clearGoal,
      options: { reasoner: "symbolic", offlineEngine: true, recordings: true },
      getView: () => bareCoveredView,
      dispatch: async (req) => {
        if (req.action === "click") clicked.push(req.targetRef ?? "");
        return { ok: true, view: bareCoveredView };
      },
      verifyOffline
    });
    assert.deepEqual(clicked, [], `Bare covered control must not trigger dismiss clicks: ${JSON.stringify(clicked)}`);
    assert.equal(outcome.status, "achieved", "Bare covered control without overlay must leave web_view_clear true");
  }

  // Case 1b: active dialog overlay with skip-link and Close button OUTSIDE overlay -> MUST NOT click either
  {
    const clicked: string[] = [];
    const outsideView = view([
      node("skip", { kind: "link", text: "Skip to main content" }, ["click"]),
      node("outside-close", { kind: "button", text: "Close" }, ["click"]),
      node("overlay", { kind: "dialog", layer: "dialog", text: "Blocking notice" }, [])
    ]);
    const outcome = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: clearGoal,
      options: { reasoner: "symbolic", offlineEngine: true, recordings: true },
      getView: () => outsideView,
      dispatch: async (req) => {
        if (req.action === "click") clicked.push(req.targetRef ?? "");
        return { ok: true, view: outsideView };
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
          node("overlay", { kind: "dialog", layer: "dialog", covers: "main-btn" }, [], [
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

test("ARIA menuitem wrapping an inner clickable link activates the inner link rather than the outer menuitem wrapper", async () => {
  const core = await loadCoreConnectionsRuntime();
  const kb = core.compileKnowledgeBase([core.FLUXIQ_GLOBAL_MODEL_V1, FLUXIQ_WEB_L2_PACK], webEnvironment);

  // Case 1: <li role="menuitem"><a href="?sort=downloads">All-Time Downloads</a></li>
  {
    let menuOpen = false;
    let sortedUrl = "https://example.test/search?q=serde";
    const events: string[] = [];
    const currentView = (): EnvironmentView => ({
      nodes: [
        node("sort-trigger", { kind: "button", text: sortedUrl.includes("sort=") ? "Downloads" : "Relevance", ...(menuOpen ? { open: true } : {}) }, ["click"]),
        ...(menuOpen
          ? [
              node("mi-rel", { kind: "menuitem" }, ["click"], [
                node("lnk-rel", { kind: "link", text: "Relevance", ...(!sortedUrl.includes("sort=") ? { current: true } : {}) }, ["click"])
              ]),
              node("mi-all-dl", { kind: "menuitem", name: "All-Time Downloads" }, ["click"], [
                node("lnk-all-dl", { kind: "link", text: "All-Time Downloads", ...(sortedUrl.includes("sort=downloads") ? { current: true } : {}) }, ["click"])
              ]),
              node("mi-recent-dl", { kind: "menuitem", name: "Recent Downloads" }, ["click"], [
                node("lnk-recent-dl", { kind: "link", text: "Recent Downloads", ...(sortedUrl.includes("sort=recent-downloads") ? { current: true } : {}) }, ["click"])
              ])
            ]
          : []),
        node("results", { kind: "list", text: "Results" }, ["read_list"])
      ],
      settled: true,
      context: { url: sortedUrl }
    });

    const outcome = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: { id: "goal.menuitem-link-sort", kind: "extract_data", fields: ["title"], inputBindings: { sortOption: "Downloads" } },
      options: { reasoner: "symbolic", offlineEngine: true, recordings: true },
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.targetRef === "sort-trigger") {
          menuOpen = true;
          return { ok: true, view: currentView() };
        }
        if (req.targetRef === "mi-all-dl" || req.targetRef === "mi-recent-dl") {
          // Clicking the outer <li> wrapper does nothing in SPA routers.
          return { ok: true, view: currentView() };
        }
        if (req.targetRef === "lnk-all-dl") {
          sortedUrl = "https://example.test/search?q=serde&sort=downloads";
          menuOpen = false;
          return { ok: true, view: currentView() };
        }
        if (req.targetRef === "lnk-recent-dl") {
          sortedUrl = "https://example.test/search?q=serde&sort=recent-downloads";
          menuOpen = false;
          return { ok: true, view: currentView() };
        }
        if (req.action === "read_list") {
          return { ok: true, view: currentView(), data: { rows: [{ title: "Top Package" }], coverage: { more: false } } };
        }
        return { ok: false, error: `Unexpected ${req.action}:${req.targetRef ?? ""}` };
      },
      verifyOffline
    });
    assert.equal(outcome.status, "achieved");
    assert.equal(events.length, 3, `Expected 3 steps without wasting clicks on outer menuitem wrappers: ${JSON.stringify(events)}`);
    assert.equal(events[0], "click:sort-trigger");
    assert.ok(events[1] === "click:lnk-all-dl" || events[1] === "click:lnk-recent-dl", `Expected inner link click, got ${events[1]}`);
    assert.equal(events[2], "read_list:results");
  }

  // Case 2: plain <button role="menuitem">Downloads</button> without a child link still clicks the menuitem directly
  {
    let sorted = false;
    const events: string[] = [];
    const currentView = () => view([
      node("mi-plain", { kind: "menuitem", text: "Most Downloads", ...(sorted ? { selected: true } : {}) }, ["click"]),
      node("results", { kind: "list", text: "Results" }, ["read_list"])
    ]);

    const outcome = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: { id: "goal.plain-menuitem-sort", kind: "extract_data", fields: ["title"], inputBindings: { sortOption: "Downloads" } },
      options: { reasoner: "symbolic", offlineEngine: true, recordings: true },
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.targetRef === "mi-plain") {
          sorted = true;
          return { ok: true, view: currentView() };
        }
        if (req.action === "read_list") {
          return { ok: true, view: currentView(), data: { rows: [{ title: "Top Item" }], coverage: { more: false } } };
        }
        return { ok: false, error: `Unexpected ${req.action}:${req.targetRef ?? ""}` };
      },
      verifyOffline
    });
    assert.equal(outcome.status, "achieved");
    assert.deepEqual(events, ["click:mi-plain", "read_list:results"]);
  }
});

test("Web L2 pack source stays 100% site-agnostic (zero domains, URLs, CSS classes, or benchmark site names)", () => {
  const forbidden = /\b(?:hackernews|ycombinator|news\.ycombinator|wikipedia|osrs|oldschool|runescape|arxiv|github|pypi|crates\.io|mdn|stackoverflow|openlibrary|lobsters|lobste\.rs|ds-skip-link|skip-link|mw-content-text|athing)\b|https?:\/\//iu;
  for (const filePath of collectSourceFiles(WEB_PACK_DIR)) {
    const text = readFileSync(filePath, "utf8");
    const match = forbidden.exec(text);
    assert.equal(match, null, `Site-specific term or URL ${JSON.stringify(match?.[0])} found in ${filePath}`);
  }
});
