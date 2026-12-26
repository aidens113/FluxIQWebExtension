import assert from "node:assert/strict";
import { test } from "node:test";
import type { GoalSpec } from "@fluxiq/contracts/connections";
import type { EnvironmentNode, EnvironmentView } from "@fluxiq/contracts/environment-nodes";
import { webEnvironment } from "../../../environment";
import {
  buildWebL2Pack,
  filterRulesByObservabilityGate,
  loadCoreConnectionsRuntime,
  WEB_L2_LEXICON,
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

type InferApi = {
  groundAttributeText: unknown;
  ingestEnvironmentView: (input: {
    environment: typeof webEnvironment;
    view: EnvironmentView;
    lexicon: readonly unknown[];
    groundText: unknown;
  }) => { resolveRef: (nodeId: string) => string | undefined };
  runStratifiedInference: (input: {
    kb: unknown;
    workingMemory: unknown;
    inputBindings?: Readonly<Record<string, unknown>>;
  }) => {
    derivedFacts: readonly {
      predicate: string;
      args: readonly { kind: string; nodeId?: string; value?: unknown }[];
    }[];
  };
};

function hasSearchResultsViewState(
  inferApi: InferApi,
  kb: unknown,
  currentView: EnvironmentView,
  searchQuery: string
): boolean {
  const wm = inferApi.ingestEnvironmentView({
    environment: webEnvironment,
    view: currentView,
    lexicon: (kb as { lexicon: readonly unknown[] }).lexicon,
    groundText: inferApi.groundAttributeText
  });
  const inferred = inferApi.runStratifiedInference({
    kb,
    workingMemory: wm,
    inputBindings: { searchQuery }
  });
  return inferred.derivedFacts.some(
    (fact) => fact.predicate === "view_state" && fact.args[0]?.value === "search_results"
  );
}

function searchGoal(id: string, searchQuery: string): GoalSpec {
  return {
    id,
    kind: "achieve_facts",
    inputBindings: { searchQuery },
    facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: "search_results" }] } }]
  };
}

test("iter37 observability gate, unique IDs, strict K3 clauses, and strict KB verifier pass", async () => {
  const gate = filterRulesByObservabilityGate(WEB_L2_RULES, webEnvironment);
  assert.equal(
    gate.report.rejectedRuleCount,
    0,
    `Expected 0 observability rejections, got: ${JSON.stringify(gate.report.rejections)}`
  );
  assert.equal(gate.acceptedRules.length, WEB_L2_RULES.length);

  const ruleIds = WEB_L2_RULES.map((rule) => rule.id);
  assert.equal(new Set(ruleIds).size, ruleIds.length, "WEB_L2_RULES must not contain duplicate rule IDs");

  const lexIds = WEB_L2_LEXICON.map((entry) => entry.id);
  assert.equal(new Set(lexIds).size, lexIds.length, "WEB_L2_LEXICON must not contain duplicate entry IDs");

  for (const rule of WEB_L2_RULES) {
    if (rule.kind !== "fact" || !rule.id.startsWith("web.fact.view-state-search-results")) continue;
    for (const clause of rule.when) {
      assert.notEqual(
        clause.expectedTruth,
        "false",
        `Rule '${rule.id}' must use strict K3 expectedTruth ('true' or 'unknown'), not 'false'`
      );
    }
  }

  const { core, pack } = await loadKb();
  const verification = core.verifyKnowledgeBase([core.FLUXIQ_GLOBAL_MODEL_V1, pack], webEnvironment, {
    rejectShadowedRules: true
  });
  assert.equal(verification.ok, true, `Expected 0 verification errors, got: ${JSON.stringify(verification.issues)}`);
  assert.equal(verification.issues.filter((issue) => issue.severity === "error").length, 0);
});

test("iter37 Peet's-shaped homepage does NOT derive search_results from search-field dropdown helper text and fires type-search-query", async () => {
  const { core, kb } = await loadKb();
  const inferApi = core as unknown as InferApi;
  const helperRecordKey =
    "Search our site Header Search. This field dynamically updates on each key stroke. Press the down arrow in order to navigate to the search results dropdown menu after typing in your search terms. Search coffees & more..";

  const cases: readonly { readonly name: string; readonly pageView: EnvironmentView }[] = [
    {
      name: "recordKey inherited across form, field[search], and span",
      pageView: view(
        [
          node("0:22", { kind: "form", zone: "header", recordKey: helperRecordKey }, [], [
            node(
              "0:21",
              {
                kind: "field[search]",
                zone: "header",
                text: "Search our site",
                accessibleName: "Search our site",
                value: "",
                recordKey: helperRecordKey
              },
              ["click", "type", "clear", "keypress"]
            ),
            node("0:194", { text: "Search coffees & more..", recordKey: helperRecordKey })
          ])
        ],
        {
          url: "https://www.peets.com/",
          title: "Peet's Coffee | The Original Craft Coffee Since 1966"
        }
      )
    },
    {
      name: "field[search] text/accessibleName directly mentions search results dropdown menu",
      pageView: view(
        [
          node(
            "0:21",
            {
              kind: "field[search]",
              zone: "header",
              text: "Search our site. Type and hit enter to navigate to the search results dropdown menu",
              accessibleName: "Search our site. Type and hit enter to navigate to the search results dropdown menu",
              value: ""
            },
            ["click", "type", "clear", "keypress"]
          )
        ],
        {
          url: "https://www.peets.com/",
          title: "Peet's Coffee | The Original Craft Coffee Since 1966"
        }
      )
    }
  ];

  for (const tc of cases) {
    assert.equal(
      hasSearchResultsViewState(inferApi, kb, tc.pageView, "whole bean coffee"),
      false,
      `Expected no view_state('search_results') for '${tc.name}'`
    );

    const events: string[] = [];
    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: searchGoal(`g.iter37-peets-${tc.name.replace(/[^a-z0-9]+/giu, "-")}`, "whole bean coffee"),
      options: { ...SYMBOLIC_OPTS, maxSteps: 1 },
      getView: () => tc.pageView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        return { ok: false, error: "stop after verifying first action" };
      },
      verifyOffline
    });

    assert.deepEqual(events, ["type:0:21"], `Expected type:0:21 for '${tc.name}', got ${JSON.stringify(events)}`);
    assert.equal(
      out.proofTrees[0]?.winner?.ruleId,
      "web.trans.type-search-query",
      `Expected web.trans.type-search-query for '${tc.name}'`
    );
  }
});

test("iter37 bare interactive controls mentioning 'search results' do NOT derive view_state('search_results')", async () => {
  const { core, kb } = await loadKb();
  const inferApi = core as unknown as InferApi;

  for (const [kind, actions] of [
    ["field[search]", ["click", "type"]],
    ["field", ["click", "type"]],
    ["combobox", ["click", "type"]],
    ["button", ["click"]],
    ["link", ["click"]]
  ] as const) {
    const pageView = view(
      [node("ctrl-1", { kind, text: "Search results", value: "" }, actions)],
      { url: "https://example.com/", title: "Store Home" }
    );
    assert.equal(
      hasSearchResultsViewState(inferApi, kb, pageView, "coffee"),
      false,
      `Interactive ${kind} labeled 'Search results' must not derive view_state('search_results')`
    );
  }
});

test("iter37 Intelligentsia-shaped homepage does NOT derive search_results from root title or h1 and fires open-search-trigger-button", async () => {
  const { core, kb } = await loadKb();
  const inferApi = core as unknown as InferApi;

  const cases: readonly { readonly name: string; readonly title: string; readonly withH1: boolean }[] = [
    { name: "title-brand-first", title: "Intelligentsia Coffee | Single Origin Coffee", withH1: false },
    { name: "title-keyword-first", title: "Single Origin Coffee | Intelligentsia | Fresh Roasted Coffee", withH1: false },
    { name: "title-and-hero-h1", title: "Intelligentsia Coffee | Single Origin Coffee", withH1: true }
  ];

  for (const tc of cases) {
    const pageView = view(
      [
        node("0:11", { kind: "button", zone: "header", text: "Search" }, ["click"]),
        ...(tc.withH1 ? [node("hero-h1", { kind: "h1", text: "Single Origin Coffee" })] : [])
      ],
      { url: "https://www.intelligentsia.com/", title: tc.title }
    );

    assert.equal(
      hasSearchResultsViewState(inferApi, kb, pageView, "single origin coffee"),
      false,
      `Expected no view_state('search_results') for '${tc.name}'`
    );

    let step = 0;
    const openedView = view(
      [node("search-box", { kind: "field[search]", value: "" }, ["click", "type"])],
      { url: "https://www.intelligentsia.com/", title: tc.title }
    );
    const resultsView = view(
      [node("search-box", { kind: "field[search]", value: "single origin coffee" }, ["click", "type"])],
      { url: "https://www.intelligentsia.com/search?q=single+origin+coffee", title: "Search Results | Intelligentsia Coffee" }
    );
    const events: string[] = [];
    const currentView = () => (step === 0 ? pageView : step === 1 ? openedView : resultsView);
    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: searchGoal(`g.iter37-intel-${tc.name}`, "single origin coffee"),
      options: SYMBOLIC_OPTS,
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.action === "click" && req.targetRef === "0:11") step = 1;
        if (req.action === "type" && req.targetRef === "search-box") step = 2;
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });

    assert.equal(out.status, "achieved", `Expected achieved for '${tc.name}', got ${out.status}`);
    assert.deepEqual(events, ["click:0:11", "type:search-box"], `Expected click:0:11 then type:search-box for '${tc.name}', got ${JSON.stringify(events)}`);
    assert.equal(
      out.proofTrees[0]?.winner?.ruleId,
      "web.trans.open-search-trigger-button",
      `Expected web.trans.open-search-trigger-button for '${tc.name}'`
    );
  }
});

test("iter37 genuine search results URLs, explicit title/h1 cues, and SPA instant-search STILL derive search_results", async () => {
  const { core, kb } = await loadKb();
  const inferApi = core as unknown as InferApi;

  const cases: readonly { readonly name: string; readonly query: string; readonly pageView: EnvironmentView }[] = [
    {
      name: "intelligentsia-search-url",
      query: "single origin coffee",
      pageView: view(
        [node("0:11", { kind: "button", zone: "header", text: "Search" }, ["click"])],
        {
          url: "https://www.intelligentsia.com/search?q=single+origin+coffee",
          title: "Search Results | Intelligentsia Coffee"
        }
      )
    },
    {
      name: "peets-search-results-url",
      query: "dark roast",
      pageView: view(
        [node("0:21", { kind: "field[search]", zone: "header", text: "Search our site", value: "" }, ["click", "type"])],
        {
          url: "https://www.peets.com/pages/search-results?q=dark+roast",
          title: "Search | Peet's Coffee"
        }
      )
    },
    {
      name: "collections-route-matching-title",
      query: "single origin coffee",
      pageView: view(
        [node("0:11", { kind: "button", zone: "header", text: "Search" }, ["click"])],
        {
          url: "https://www.intelligentsia.com/collections/coffee",
          title: "Single Origin Coffee | Intelligentsia Coffee"
        }
      )
    },
    {
      name: "explicit-title-search-cue",
      query: "single origin coffee",
      pageView: view(
        [node("0:11", { kind: "button", zone: "header", text: "Search" }, ["click"])],
        {
          url: "https://example.com/",
          title: "Search: Single Origin Coffee"
        }
      )
    },
    {
      name: "explicit-h1-results-for-cue",
      query: "dark roast",
      pageView: view(
        [node("res-h1", { kind: "h1", text: "Results for dark roast" })],
        {
          url: "https://example.com/",
          title: "Store"
        }
      )
    },
    {
      name: "explicit-h1-showing-cue",
      query: "dark roast",
      pageView: view(
        [node("res-h1", { kind: "h1", text: "Showing dark roast" })],
        {
          url: "https://example.com/",
          title: "Store"
        }
      )
    },
    {
      name: "spa-instant-search-field-and-matching-list",
      query: "single origin coffee",
      pageView: view(
        [
          node("search-box", { kind: "field[search]", value: "single origin coffee" }, ["click", "type"]),
          node("results-list", { kind: "list", listRole: "dominant" }, ["read_list"], [
            node("item-1", { kind: "li" }, [], [
              node("item-1-title", { kind: "h3", text: "Single Origin Coffee - Ethiopia" })
            ])
          ])
        ],
        {
          url: "https://www.intelligentsia.com/",
          title: "Intelligentsia Coffee"
        }
      )
    },
    {
      name: "genuine-h1-search-results-heading",
      query: "dark roast",
      pageView: view(
        [node("res-h1", { kind: "h1", text: "Search results" })],
        {
          url: "https://example.com/",
          title: "Store"
        }
      )
    },
    {
      name: "genuine-list-search-results-container",
      query: "dark roast",
      pageView: view(
        [node("results", { kind: "list", text: "Search results" }, ["read_list"])],
        {
          url: "https://example.com/",
          title: "Store"
        }
      )
    }
  ];

  for (const tc of cases) {
    assert.equal(
      hasSearchResultsViewState(inferApi, kb, tc.pageView, tc.query),
      true,
      `Expected view_state('search_results') for '${tc.name}'`
    );
  }
});
