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
import { WEB_L2_SEARCH_FIELD_FACT_RULES, WEB_L2_SEARCH_TRANSITION_RULES } from "../rules";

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

function sortAndExtractGoal(
  id: string,
  sortOption: string,
  sortDirection?: "asc" | "desc"
): GoalSpec {
  return {
    id,
    kind: "sequence",
    inputBindings: {
      sortOption,
      ...(sortDirection !== undefined ? { sortDirection } : {})
    },
    steps: [
      {
        id: "s1",
        kind: "achieve_facts",
        facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: "sorted_results" }] } }]
      },
      { id: "s2", kind: "extract_data", fields: ["title"] }
    ]
  };
}

function searchAndExtractGoal(id: string, searchQuery: string): GoalSpec {
  return {
    id,
    kind: "sequence",
    steps: [
      {
        id: "s1",
        kind: "achieve_facts",
        inputBindings: { searchQuery },
        facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: "search_results" }] } }]
      },
      { id: "s2", kind: "extract_data", fields: ["title"] }
    ]
  };
}

function hasUnknownClause(
  rule: { readonly when: readonly { readonly atom: { readonly predicate: string }; readonly expectedTruth?: string }[] },
  predicate: string
): boolean {
  return rule.when.some((clause) => clause.atom.predicate === predicate && clause.expectedTruth === "unknown");
}

test("iter34 rules pass observability gate, unique IDs, strict K3, stratum 0 view_state, and strict KB verifier", async () => {
  const gate = filterRulesByObservabilityGate(WEB_L2_RULES, webEnvironment);
  assert.equal(
    gate.report.rejectedRuleCount,
    0,
    `Expected 0 observability rejections, got: ${JSON.stringify(gate.report.rejections)}`
  );
  assert.equal(gate.acceptedRules.length, WEB_L2_RULES.length);

  const ids = WEB_L2_RULES.map((rule) => rule.id);
  assert.equal(new Set(ids).size, ids.length, "WEB_L2_RULES must not contain duplicate rule IDs");

  const domFact = WEB_L2_RULES.find((r) => r.kind === "fact" && r.id === "web.fact.dominant-extractable-list-present");
  assert.ok(domFact && domFact.kind === "fact");
  assert.equal(domFact.stratum, 0);

  for (const ruleId of ["web.trans.read-list-extract-non-chrome", "web.trans.read-list-extract"] as const) {
    const rule = WEB_L2_RULES.find((r) => r.kind === "transition" && r.id === ruleId);
    assert.ok(rule && rule.kind === "transition");
    assert.equal(
      hasUnknownClause(rule, "web_dominant_extractable_list_present"),
      true,
      `${ruleId} must guard against web_dominant_extractable_list_present(true)`
    );
  }

  for (const rule of [...WEB_L2_SEARCH_FIELD_FACT_RULES, ...WEB_L2_SEARCH_TRANSITION_RULES]) {
    for (const clause of rule.when) {
      assert.notEqual(clause.expectedTruth, "false", `Rule ${rule.id} must use K3 expectedTruth "unknown"`);
    }
  }

  for (const rule of WEB_L2_RULES) {
    if (
      rule.kind === "fact" &&
      rule.assert.predicate === "view_state" &&
      rule.id.startsWith("web.fact.view-state-sorted-url-")
    ) {
      assert.equal(rule.stratum, 0, `${rule.id} must remain at stratum 0`);
      for (const clause of rule.when) {
        assert.notEqual(clause.expectedTruth, "false", `${rule.id} must not use expectedTruth "false"`);
      }
    }
  }

  const { core, pack } = await loadKb();
  const verification = core.verifyKnowledgeBase([core.FLUXIQ_GLOBAL_MODEL_V1, pack], webEnvironment, {
    rejectShadowedRules: true
  });
  assert.equal(verification.ok, true, `Expected 0 verification errors, got: ${JSON.stringify(verification.issues)}`);
  assert.equal(verification.issues.filter((issue) => issue.severity === "error").length, 0);
});

test("iter34 Staples-shaped page reads only dominant list and immediately advances next_page without touching 4 secondary lists", async () => {
  const { core, kb } = await loadKb();
  let page = 1;
  const events: string[] = [];

  const currentView = () =>
    view([
      node("0:532", { kind: "list", zone: "main", listRole: "secondary" }, ["read_list"], [
        node("sec-1a", { kind: "li", text: "Promo 1" })
      ]),
      node("0:517", { kind: "list", zone: "main", listRole: "secondary" }, ["read_list"], [
        node("sec-2a", { kind: "li", text: "Promo 2" })
      ]),
      node("0:484", { kind: "list", zone: "main", listRole: "secondary" }, ["read_list"], [
        node("sec-3a", { kind: "li", text: "Promo 3" })
      ]),
      node("0:498", { kind: "list", zone: "main", listRole: "secondary" }, ["read_list"], [
        node("sec-4a", { kind: "li", text: "Promo 4" })
      ]),
      node(
        "0:661",
        { kind: "list", zone: "main", listRole: "dominant", text: `Chairs Page ${String(page)}` },
        page === 1 ? ["read_list", "next_page"] : ["read_list"],
        [
          node(`chair-a-${String(page)}`, { kind: "li", text: `Mesh Chair ${String(page)}A` }),
          node(`chair-b-${String(page)}`, { kind: "li", text: `Mesh Chair ${String(page)}B` })
        ]
      )
    ]);

  const out = await core.runSymbolicFluxNode({
    environment: webEnvironment,
    kb,
    goal: { id: "g.iter34-staples-dominant-exclusivity", kind: "extract_data", fields: ["title"], extraction: { batchLimit: 2 } },
    options: SYMBOLIC_OPTS,
    getView: currentView,
    dispatch: async (req) => {
      events.push(`${req.action}:${req.targetRef ?? ""}`);
      if (req.action === "read_list" && req.targetRef === "0:661") {
        return {
          ok: true,
          view: currentView(),
          data: { rows: [{ title: `Mesh Chair ${String(page)}A` }], coverage: { more: page === 1 } }
        };
      }
      if (req.action === "next_page" && req.targetRef === "0:661") {
        page = 2;
        return { ok: true, view: currentView() };
      }
      return { ok: false, error: `Unexpected ${req.action}:${req.targetRef ?? ""}` };
    },
    verifyOffline
  });

  assert.equal(out.status, "achieved");
  assert.deepEqual(events, ["read_list:0:661", "next_page:0:661", "read_list:0:661"]);
  assert.equal(out.proofTrees[0]?.winner?.ruleId, "web.trans.read-list-extract-dominant");
  assert.equal(out.proofTrees[1]?.winner?.ruleId, "web.trans.next-page-action-after-read-dominant");
  for (const secRef of ["0:532", "0:517", "0:484", "0:498"]) {
    assert.equal(events.includes(`read_list:${secRef}`), false, `Must never read secondary list ${secRef}`);
  }
});

test("iter34 fallback reads non-chrome secondary list when no dominant non-chrome list exists", async () => {
  const { core, kb } = await loadKb();
  const events: string[] = [];

  const currentView = () =>
    view([
      node("header-mislabeled", { kind: "list", zone: "header", listRole: "dominant" }, ["read_list"]),
      node("sidebar-carousel", { kind: "list", zone: "main", listRole: "carousel" }, ["read_list"]),
      node("secondary-main", { kind: "list", zone: "main", listRole: "secondary" }, ["read_list"], [
        node("item-1", { kind: "li", text: "Result A" })
      ])
    ]);

  const out = await core.runSymbolicFluxNode({
    environment: webEnvironment,
    kb,
    goal: { id: "g.iter34-secondary-fallback", kind: "extract_data", fields: ["title"] },
    options: SYMBOLIC_OPTS,
    getView: currentView,
    dispatch: async (req) => {
      events.push(`${req.action}:${req.targetRef ?? ""}`);
      if (req.action === "read_list" && req.targetRef === "secondary-main") {
        return {
          ok: true,
          view: currentView(),
          data: { rows: [{ title: "Result A" }], coverage: { more: false } }
        };
      }
      return { ok: false, error: `Unexpected ${req.action}:${req.targetRef ?? ""}` };
    },
    verifyOffline
  });

  assert.equal(out.status, "achieved");
  assert.deepEqual(events, ["read_list:secondary-main"]);
  assert.equal(out.proofTrees[0]?.winner?.ruleId, "web.trans.read-list-extract-non-chrome");
});

test("iter34 dotted URL sort params derive sorted_results and skip reopening Sort by", async () => {
  const { core, kb } = await loadKb();

  const positiveCases: readonly {
    readonly name: string;
    readonly url: string;
    readonly sortOption: string;
    readonly sortDirection?: "asc" | "desc";
  }[] = [
    {
      name: "LEGO unredacted sort.key=PRICE&sort.direction=ASC with sortDirection",
      url: "https://www.lego.com/en-us/search?q=Technic&sort.key=PRICE&sort.direction=ASC",
      sortOption: "Price: Low to High",
      sortDirection: "asc"
    },
    {
      name: "LEGO unredacted sort.key=PRICE&sort.direction=ASC without sortDirection",
      url: "https://www.lego.com/en-us/search?q=Technic&sort.key=PRICE&sort.direction=ASC",
      sortOption: "Price: Low to High"
    },
    {
      name: "LEGO live-redacted sort.key=(withheld)&sort.direction=ASC with sortDirection",
      url: "https://www.lego.com/en-us/search?q=Technic&sort.key=(withheld)&sort.direction=ASC",
      sortOption: "Price: Low to High",
      sortDirection: "asc"
    },
    {
      name: "dotted sort.order matching sortOption",
      url: "https://shop.example/search?q=sets&sort.order=newest",
      sortOption: "Newest"
    },
    {
      name: "dotted sort.by matching sortOption",
      url: "https://shop.example/search?q=sets&sort.by=rating",
      sortOption: "Rating"
    }
  ];

  for (const tc of positiveCases) {
    const events: string[] = [];
    const pageView = view(
      [
        node("0:558", { kind: "button", text: "Sort by", zone: "main" }, ["click"]),
        node("0:959", { kind: "list", zone: "main", listRole: "dominant" }, ["read_list"], [
          node("set-1", { kind: "li", text: "Technic Crane" })
        ])
      ],
      { url: tc.url, title: "Search Results" }
    );

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: sortAndExtractGoal(`g.iter34-dotted-${tc.name.replace(/[^a-z0-9]+/giu, "-")}`, tc.sortOption, tc.sortDirection),
      options: SYMBOLIC_OPTS,
      getView: () => pageView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.action === "read_list" && req.targetRef === "0:959") {
          return {
            ok: true,
            view: pageView,
            data: { rows: [{ title: "Technic Crane" }], coverage: { more: false } }
          };
        }
        return { ok: false, error: `Unexpected ${req.action}:${req.targetRef ?? ""} for ${tc.name}` };
      },
      verifyOffline
    });

    assert.equal(out.status, "achieved", `Failed case: ${tc.name}`);
    assert.deepEqual(events, ["read_list:0:959"], `Unexpected events for ${tc.name}: ${JSON.stringify(events)}`);
  }

  // Wrong direction MUST NOT falsely latch sorted_results.
  for (const sortDirection of ["asc", undefined] as const) {
    const events: string[] = [];
    const wrongDirView = view(
      [
        node("0:558", { kind: "button", text: "Sort by", zone: "main" }, ["click"]),
        node("0:959", { kind: "list", zone: "main", listRole: "dominant" }, ["read_list"])
      ],
      { url: "https://www.lego.com/en-us/search?q=Technic&sort.key=PRICE&sort.direction=DESC", title: "Search Results" }
    );

    await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: sortAndExtractGoal(`g.iter34-dotted-wrong-dir-${String(sortDirection)}`, "Price: Low to High", sortDirection),
      options: SYMBOLIC_OPTS,
      getView: () => wrongDirView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        return { ok: false, error: "stop after verifying sort trigger click" };
      },
      verifyOffline
    });

    assert.equal(events[0], "click:0:558", `Wrong direction must still open Sort by, got ${JSON.stringify(events)}`);
  }
});

test("iter34 short s= URL sort params derive sorted_results only on matching sortOption or direction", async () => {
  const { core, kb } = await loadKb();

  const positiveCases: readonly {
    readonly name: string;
    readonly url: string;
    readonly sortOption: string;
    readonly sortDirection?: "asc" | "desc";
  }[] = [
    {
      name: "SimplyHired &s=d with Date",
      url: "https://www.simplyhired.com/discover?q=frontend%20developer%20React&l=Vancouver%2C%20BC&source=homepage&s=d",
      sortOption: "Date"
    },
    {
      name: "short ?s=date with Date",
      url: "https://jobs.example/search?s=date&q=react",
      sortOption: "Date"
    },
    {
      name: "short &s=p with Price",
      url: "https://shop.example/search?q=boots&s=p",
      sortOption: "Price"
    },
    {
      name: "short &s=price with Price",
      url: "https://shop.example/search?q=boots&s=price",
      sortOption: "Price"
    },
    {
      name: "Jenson ?s=price-asc with Price: Low to High",
      url: "https://www.jensonusa.com/search?s=price-asc&q=tubeless%20mountain%20bike%20tire",
      sortOption: "Price: Low to High",
      sortDirection: "asc"
    },
    {
      name: "short &s=r with Relevance",
      url: "https://shop.example/search?q=boots&s=r",
      sortOption: "Relevance"
    },
    {
      name: "short &s=rel with Best Match",
      url: "https://shop.example/search?q=boots&s=rel",
      sortOption: "Best Match"
    },
    {
      name: "short &s=n with Newest",
      url: "https://shop.example/search?q=boots&s=n",
      sortOption: "Newest"
    },
    {
      name: "short &s=new with Newest",
      url: "https://shop.example/search?q=boots&s=new",
      sortOption: "Newest"
    }
  ];

  for (const tc of positiveCases) {
    const events: string[] = [];
    const pageView = view(
      [
        node("0:96", { kind: "clickable", accessibleName: tc.sortOption, zone: "main" }, ["click"]),
        node("results", { kind: "list", zone: "main", listRole: "dominant" }, ["read_list"], [
          node("r1", { kind: "li", text: "Result 1" })
        ])
      ],
      { url: tc.url, title: "Results" }
    );

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: sortAndExtractGoal(`g.iter34-short-${tc.name.replace(/[^a-z0-9]+/giu, "-")}`, tc.sortOption, tc.sortDirection),
      options: SYMBOLIC_OPTS,
      getView: () => pageView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.action === "read_list" && req.targetRef === "results") {
          return {
            ok: true,
            view: pageView,
            data: { rows: [{ title: "Result 1" }], coverage: { more: false } }
          };
        }
        return { ok: false, error: `Unexpected ${req.action}:${req.targetRef ?? ""} for ${tc.name}` };
      },
      verifyOffline
    });

    assert.equal(out.status, "achieved", `Failed case: ${tc.name}`);
    assert.deepEqual(events, ["read_list:results"], `Unexpected events for ${tc.name}: ${JSON.stringify(events)}`);
  }

  // Negative cases: unrelated param prefixes, prefix-colliding values, and opposite price direction must NOT falsely latch.
  const negativeCases: readonly {
    readonly name: string;
    readonly url: string;
    readonly sortOption: string;
    readonly sortDirection?: "asc" | "desc";
  }[] = [
    { name: "s=desc must not match Date", url: "https://shop.example/search?q=boots&s=desc", sortOption: "Date" },
    { name: "results=date must not match s=date", url: "https://shop.example/search?results=date", sortOption: "Date" },
    { name: "s=price-desc must not match Price: Low to High", url: "https://shop.example/search?s=price-desc&q=tire", sortOption: "Price: Low to High", sortDirection: "asc" },
    { name: "s=d must not match Price", url: "https://shop.example/search?q=boots&s=d", sortOption: "Price" }
  ];

  for (const tc of negativeCases) {
    const events: string[] = [];
    const pageView = view(
      [
        node("0:96", { kind: "clickable", accessibleName: tc.sortOption, zone: "main" }, ["click"]),
        node("results", { kind: "list", zone: "main", listRole: "dominant" }, ["read_list"])
      ],
      { url: tc.url, title: "Results" }
    );

    await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: sortAndExtractGoal(`g.iter34-short-neg-${tc.name.replace(/[^a-z0-9]+/giu, "-")}`, tc.sortOption, tc.sortDirection),
      options: SYMBOLIC_OPTS,
      getView: () => pageView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        return { ok: false, error: "stop after verifying sort click" };
      },
      verifyOffline
    });

    assert.equal(events[0], "click:0:96", `Expected sort click for negative case '${tc.name}', got ${JSON.stringify(events)}`);
  }
});

test("iter34 Dice /jobs?q= and SimplyHired /discover?q= derive search_results without re-typing", async () => {
  const { core, kb } = await loadKb();

  const cases = [
    {
      name: "Dice /jobs?q=cloud%20architect%20AWS",
      url: "https://www.dice.com/jobs?q=cloud%20architect%20AWS&radius=30&radiusUnit=mi",
      query: "cloud architect AWS"
    },
    {
      name: "SimplyHired /discover?q=frontend%20developer%20React",
      url: "https://www.simplyhired.com/discover?q=frontend%20developer%20React&l=Vancouver%2C%20BC&source=homepage",
      query: "frontend developer React"
    }
  ] as const;

  for (const tc of cases) {
    const events: string[] = [];
    const pageView = view(
      [
        node("search-box", { kind: "field[search]", placeholder: "Job title or keyword", value: "" }, ["click", "type"]),
        node("jobs-list", { kind: "list", zone: "main", listRole: "dominant" }, ["read_list"], [
          node("job-1", { kind: "li", text: "Senior Role" })
        ])
      ],
      { url: tc.url, title: "Jobs" }
    );

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: searchAndExtractGoal(`g.iter34-search-${tc.name.replace(/[^a-z0-9]+/giu, "-")}`, tc.query),
      options: SYMBOLIC_OPTS,
      getView: () => pageView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.action === "read_list" && req.targetRef === "jobs-list") {
          return {
            ok: true,
            view: pageView,
            data: { rows: [{ title: "Senior Role" }], coverage: { more: false } }
          };
        }
        return { ok: false, error: `Unexpected ${req.action}:${req.targetRef ?? ""} for ${tc.name}` };
      },
      verifyOffline
    });

    assert.equal(out.status, "achieved", `Failed case: ${tc.name}`);
    assert.deepEqual(events, ["read_list:jobs-list"], `Unexpected events for ${tc.name}: ${JSON.stringify(events)}`);
  }
});
