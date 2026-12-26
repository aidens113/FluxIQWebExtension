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

function filterAndExtractGoal(id: string, filterOption: string): GoalSpec {
  return {
    id,
    kind: "sequence",
    inputBindings: { filterOption },
    steps: [
      { id: "s1", kind: "achieve_facts", facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: "filtered_results" }] } }] },
      { id: "s2", kind: "extract_data", fields: ["title"] }
    ]
  };
}

test("Web L2 filtered_results rules compile, pass verifier with 0 errors, and have unique rule IDs", async () => {
  const { core, kb } = await loadKb();
  assert.ok(kb.factRules.length > 0 && kb.transitionRules.length > 0);

  const ids = WEB_L2_RULES.map((rule) => rule.id);
  assert.equal(new Set(ids).size, ids.length, "WEB_L2_RULES must not contain duplicate rule IDs");

  const verification = core.verifyKnowledgeBase([core.FLUXIQ_GLOBAL_MODEL_V1, FLUXIQ_WEB_L2_PACK], webEnvironment, {
    rejectShadowedRules: true
  });
  assert.equal(verification.ok, true, `Expected 0 verification errors, got: ${JSON.stringify(verification.issues)}`);
  assert.equal(verification.issues.filter((i) => i.severity === "error").length, 0);

  const factRules = WEB_L2_RULES.filter((r) => r.kind === "fact");
  for (const [ruleId, expectedStratum] of [
    ["web.fact.view-state-filtered-select-value", 0],
    ["web.fact.view-state-filtered-combobox-value", 0],
    ["web.fact.view-state-filtered-checkbox-checked", 3],
    ["web.fact.view-state-filtered-radio-checked", 3],
    ["web.fact.view-state-filtered-option-selected", 3],
    ["web.fact.view-state-filtered-menuitem-selected", 3],
    ["web.fact.view-state-filtered-tab-selected", 0],
    ["web.fact.view-state-filtered-link-current", 0],
    ["web.fact.view-state-filtered-button-pressed", 3],
    ["web.fact.view-state-filtered-button-selected", 3],
    ["web.fact.view-state-filtered-h1", 0],
    ["web.fact.view-state-filtered-url-filter", 0],
    ["web.fact.view-state-filtered-url-category", 0],
    ["web.fact.view-state-filtered-url-tag", 0],
    ["web.fact.empty-search-results", 0]
  ] as const) {
    const rule = factRules.find((r) => r.id === ruleId);
    assert.ok(rule !== undefined, `Missing FactRule '${ruleId}'`);
    assert.equal(rule.stratum, expectedStratum, `${ruleId} must be at stratum ${String(expectedStratum)}`);
  }

  const transitionRules = WEB_L2_RULES.filter((r) => r.kind === "transition");
  for (const ruleId of [
    "web.trans.select-filter-option-matched-options",
    "web.trans.check-filter-option-binding",
    "web.trans.click-filter-facet-exact-link",
    "web.trans.click-filter-facet-exact-button",
    "web.trans.click-filter-facet-link",
    "web.trans.click-filter-facet-button",
    "web.trans.widen-search-scope"
  ]) {
    assert.ok(transitionRules.some((r) => r.id === ruleId), `Missing TransitionRule '${ruleId}'`);
  }
});

test("Select dropdown with matching filterOption beats unrelated select and latches filtered_results without looping", async () => {
  const { core, kb } = await loadKb();
  let topicVal = "All topics";
  const events: string[] = [];

  const currentView = () =>
    view([
      node("page-size", { kind: "select", name: "Per page", value: "25", options: ["25", "50", "100"] }, ["select"]),
      node("topic-sel", { kind: "select", name: "Topic", value: topicVal, options: ["All topics", "Robotics", "Climate"] }, ["select"]),
      node("items", { kind: "table", text: "Articles" }, ["read_list"])
    ]);

  const outcome = await core.runSymbolicFluxNode({
    environment: webEnvironment,
    kb,
    goal: filterAndExtractGoal("goal.filter-select-matched", "Robotics"),
    options: SYMBOLIC_OPTS,
    getView: currentView,
    dispatch: async (req) => {
      events.push(`${req.action}:${req.targetRef ?? ""}`);
      if (req.targetRef === "topic-sel" && req.action === "select") {
        topicVal = String(req.params.option ?? "");
      }
      if (req.action === "read_list") {
        return { ok: true, view: currentView(), data: { rows: [{ title: "Robotics 101" }], coverage: { more: false } } };
      }
      return { ok: true, view: currentView() };
    },
    verifyOffline
  });

  assert.equal(outcome.status, "achieved");
  assert.deepEqual(events, ["select:topic-sel", "read_list:items"]);
});

test("Checkbox with filterOption checks the matching box and derives filtered_results once checked", async () => {
  const { core, kb } = await loadKb();
  let remoteChecked = false;
  const events: string[] = [];

  const currentView = () =>
    view([
      node("cb-fulltime", { kind: "checkbox", text: "Full-time", unchecked: true }, ["check"]),
      node(
        "cb-remote",
        { kind: "checkbox", text: "Remote only", ...(remoteChecked ? { checked: true } : { unchecked: true }) },
        ["check"]
      ),
      node("jobs", { kind: "list", text: "Openings" }, ["read_list"])
    ]);

  const outcome = await core.runSymbolicFluxNode({
    environment: webEnvironment,
    kb,
    goal: filterAndExtractGoal("goal.filter-checkbox", "Remote only"),
    options: SYMBOLIC_OPTS,
    getView: currentView,
    dispatch: async (req) => {
      events.push(`${req.action}:${req.targetRef ?? ""}`);
      if (req.targetRef === "cb-remote" && req.action === "check") {
        remoteChecked = req.params.checked === true;
      }
      if (req.action === "read_list") {
        return { ok: true, view: currentView(), data: { rows: [{ title: "Distributed Engineer" }], coverage: { more: false } } };
      }
      return { ok: true, view: currentView() };
    },
    verifyOffline
  });

  assert.equal(outcome.status, "achieved");
  assert.deepEqual(events, ["check:cb-remote", "read_list:jobs"]);
});

test("Facet link and button outside extractable records click matching facet and latch filtered_results via current or h1", async () => {
  const { core, kb } = await loadKb();

  // Case 1: exact facet link preferred over substring facet link, latched via current: true
  {
    let active = false;
    const events: string[] = [];
    const currentView = () =>
      view([
        node("facet-sub", { kind: "link", text: "Rust (42)" }, ["click"]),
        node("facet-exact", { kind: "link", text: "Rust", ...(active ? { current: true } : {}) }, ["click"]),
        node("results", { kind: "list", text: "Packages" }, ["read_list"])
      ]);

    const outcome = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: filterAndExtractGoal("goal.filter-facet-link-current", "Rust"),
      options: SYMBOLIC_OPTS,
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.targetRef === "facet-exact") active = true;
        if (req.action === "read_list") {
          return { ok: true, view: currentView(), data: { rows: [{ title: "Crate A" }], coverage: { more: false } } };
        }
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });

    assert.equal(outcome.status, "achieved");
    assert.deepEqual(events, ["click:facet-exact", "read_list:results"]);
  }

  // Case 2: substring facet button ("Python (42)") clicks and latches via matching h1
  {
    let filtered = false;
    const events: string[] = [];
    const currentView = () =>
      view([
        node("facet-btn", { kind: "button", text: "Python (42)" }, ["click"]),
        node("heading", { kind: "h1", text: filtered ? "Python Projects" : "All Projects" }),
        node("results", { kind: "list", text: "Projects" }, ["read_list"])
      ]);

    const outcome = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: filterAndExtractGoal("goal.filter-facet-btn-h1", "Python"),
      options: SYMBOLIC_OPTS,
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.targetRef === "facet-btn") filtered = true;
        if (req.action === "read_list") {
          return { ok: true, view: currentView(), data: { rows: [{ title: "Project 1" }], coverage: { more: false } } };
        }
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });

    assert.equal(outcome.status, "achieved");
    assert.deepEqual(events, ["click:facet-btn", "read_list:results"]);
  }

  // Case 3: URL cue + filterOption latches filtered_results, while bare homepage URL without cue does not
  {
    let filtered = false;
    const events: string[] = [];
    const currentView = () =>
      view(
        [
          node("facet-go", { kind: "link", text: "California" }, ["click"]),
          node("results", { kind: "table", text: "Parks" }, ["read_list"])
        ],
        { url: filtered ? "/parks?state=california" : "/california-overview" }
      );

    const outcome = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: filterAndExtractGoal("goal.filter-url-cue", "California"),
      options: SYMBOLIC_OPTS,
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.targetRef === "facet-go") filtered = true;
        if (req.action === "read_list") {
          return { ok: true, view: currentView(), data: { rows: [{ title: "Redwood" }], coverage: { more: false } } };
        }
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });

    assert.equal(outcome.status, "achieved");
    assert.deepEqual(events, ["click:facet-go", "read_list:results"]);
  }
});

test("Facet rules never click items inside extractable records or pagination controls", async () => {
  const { core, kb } = await loadKb();

  // Case 1: matching links inside repeating list records are ignored in favor of the sidebar facet link
  {
    let filtered = false;
    const events: string[] = [];
    const currentView = () =>
      view([
        node("sidebar", { kind: "region" }, [], [
          node("facet-rust", { kind: "link", text: "Rust (18)", ...(filtered ? { current: true } : {}) }, ["click"])
        ]),
        node("items", { kind: "list", text: "Entries" }, ["read_list"], [
          node("row-1", { kind: "li" }, [], [
            node("row-1-link", { kind: "link", text: "Rust" }, ["click"])
          ]),
          node("row-2", { kind: "li" }, [], [
            node("row-2-link", { kind: "link", text: "Rust guide" }, ["click"])
          ])
        ])
      ]);

    const outcome = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: filterAndExtractGoal("goal.filter-skips-records", "Rust"),
      options: SYMBOLIC_OPTS,
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.targetRef === "facet-rust") filtered = true;
        if (req.action === "read_list") {
          return { ok: true, view: currentView(), data: { rows: [{ title: "Entry 1" }], coverage: { more: false } } };
        }
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });

    assert.equal(outcome.status, "achieved");
    assert.deepEqual(events, ["click:facet-rust", "read_list:items"]);
  }

  // Case 2: pagination control matching filterOption is never clicked by facet rules
  {
    const events: string[] = [];
    const paginationOnlyView = view([
      node("next-link", { kind: "link", text: "Next" }, ["click"]),
      node("items", { kind: "list", text: "Entries" }, ["read_list"], [
        node("r1", { kind: "li" }, [], [node("r1-a", { kind: "link", text: "Next" }, ["click"])]),
        node("r2", { kind: "li" }, [], [node("r2-a", { kind: "link", text: "Next item" }, ["click"])])
      ])
    ]);

    const outcome = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: filterAndExtractGoal("goal.filter-skips-pagination", "Next"),
      options: SYMBOLIC_OPTS,
      getView: () => paginationOnlyView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        return { ok: true, view: paginationOnlyView };
      },
      verifyOffline
    });

    assert.notEqual(outcome.status, "achieved");
    assert.deepEqual(
      events.filter((e) => e.startsWith("click:")),
      [],
      `Must never click pagination or record links, got ${JSON.stringify(events)}`
    );
    assert.equal(
      outcome.proofTrees.some(
        (pt) =>
          (pt.winner?.ruleId.startsWith("web.trans.click-filter-facet") ?? false) ||
          pt.runnerUps.some((r) => r.ruleId.startsWith("web.trans.click-filter-facet") && r.reason === "outranked")
      ),
      false,
      "Facet click rules must not match pagination or extractable record links"
    );
  }
});

test("Zero-results page fires web.trans.widen-search-scope during sort_results and extract_records stages", async () => {
  const { core, kb } = await loadKb();

  // Case 1: search_results already latched by URL -> active stage is sort_results
  {
    let widened = false;
    let sortVal = "Relevance";
    const events: string[] = [];

    const currentView = () =>
      view(
        [
          ...(widened
            ? []
            : [node("empty-msg", { kind: "text", text: "Sorry, your query produced no results." })]),
          node(
            "widen-link",
            { kind: "link", text: "Search in all archives.", ...(widened ? { current: true } : {}) },
            ["click"]
          ),
          node("sort-sel", { kind: "select", name: "Sort by", value: sortVal, options: ["Relevance", "Newest"] }, ["select"]),
          node("results", { kind: "list", text: "Search results" }, ["read_list"])
        ],
        { url: widened ? "/search?query=quantum&scope=all" : "/search?query=quantum&scope=narrow" }
      );

    const goal: GoalSpec = {
      id: "goal.widen-during-sort",
      kind: "sequence",
      inputBindings: { searchQuery: "quantum", sortOption: "Newest" },
      steps: [
        { id: "s1", kind: "achieve_facts", facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: "search_results" }] } }] },
        { id: "s2", kind: "achieve_facts", facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: "sorted_results" }] } }] },
        { id: "s3", kind: "extract_data", fields: ["title"] }
      ]
    };

    const outcome = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal,
      options: SYMBOLIC_OPTS,
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.targetRef === "widen-link" && req.action === "click") widened = true;
        if (req.targetRef === "sort-sel" && req.action === "select") sortVal = String(req.params.option ?? "");
        if (req.action === "read_list") {
          return { ok: true, view: currentView(), data: { rows: [{ title: "Quantum Optics" }], coverage: { more: false } } };
        }
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });

    assert.equal(outcome.status, "achieved");
    assert.deepEqual(events, ["click:widen-link", "select:sort-sel", "read_list:results"]);
    assert.equal(outcome.proofTrees[0]?.winner?.ruleId, "web.trans.widen-search-scope");
  }

  // Case 2: search_results already latched by URL -> active stage is extract_records (extract_data)
  {
    let widened = false;
    const events: string[] = [];

    const currentView = () =>
      view(
        [
          ...(widened
            ? []
            : [node("empty-msg", { kind: "status", text: "Sorry, your query produced no results." })]),
          node("widen-link", { kind: "link", text: "Search in all archives." }, ["click"]),
          node("results", { kind: "list", text: "Search results" }, ["read_list"])
        ],
        { url: widened ? "/search?query=quantum&scope=all" : "/search?query=quantum&scope=narrow" }
      );

    const goal: GoalSpec = {
      id: "goal.widen-during-extract",
      kind: "sequence",
      inputBindings: { searchQuery: "quantum" },
      steps: [
        { id: "s1", kind: "achieve_facts", facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: "search_results" }] } }] },
        { id: "s2", kind: "extract_data", fields: ["title"] }
      ]
    };

    const outcome = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal,
      options: SYMBOLIC_OPTS,
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.targetRef === "widen-link" && req.action === "click") widened = true;
        if (req.action === "read_list") {
          return { ok: true, view: currentView(), data: { rows: [{ title: "Quantum Mechanics" }], coverage: { more: false } } };
        }
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });

    assert.equal(outcome.status, "achieved");
    assert.deepEqual(events, ["click:widen-link", "read_list:results"]);
    assert.equal(outcome.proofTrees[0]?.winner?.ruleId, "web.trans.widen-search-scope");
  }
});

test("Non-empty results page does NOT fire web.trans.widen-search-scope", async () => {
  const { core, kb } = await loadKb();
  const events: string[] = [];

  const nonEmptyView = view(
    [
      node("summary", { kind: "text", text: "Showing 25 results for quantum" }),
      // Clickable element mentioning "no results" must not satisfy non-clickable web.fact.empty-search-results
      node("help-link", { kind: "link", text: "Why did I get no results?" }, ["click"]),
      node("widen-link", { kind: "link", text: "Search in all archives." }, ["click"]),
      node("results", { kind: "list", text: "Search results" }, ["read_list"])
    ],
    { url: "/search?query=quantum&scope=narrow" }
  );

  const goal: GoalSpec = {
    id: "goal.non-empty-no-widen",
    kind: "sequence",
    inputBindings: { searchQuery: "quantum" },
    steps: [
      { id: "s1", kind: "achieve_facts", facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: "search_results" }] } }] },
      { id: "s2", kind: "extract_data", fields: ["title"] }
    ]
  };

  const outcome = await core.runSymbolicFluxNode({
    environment: webEnvironment,
    kb,
    goal,
    options: SYMBOLIC_OPTS,
    getView: () => nonEmptyView,
    dispatch: async (req) => {
      events.push(`${req.action}:${req.targetRef ?? ""}`);
      if (req.action === "read_list") {
        return { ok: true, view: nonEmptyView, data: { rows: [{ title: "Quantum Optics" }], coverage: { more: false } } };
      }
      return { ok: true, view: nonEmptyView };
    },
    verifyOffline
  });

  assert.equal(outcome.status, "achieved");
  assert.deepEqual(events, ["read_list:results"]);
  assert.equal(
    outcome.proofTrees.some(
      (pt) =>
        pt.winner?.ruleId === "web.trans.widen-search-scope" ||
        pt.runnerUps.some((r) => r.ruleId === "web.trans.widen-search-scope" && r.reason === "outranked")
    ),
    false,
    "web.trans.widen-search-scope must not fire on non-empty results pages"
  );
});
