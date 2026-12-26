import assert from "node:assert/strict";
import { test } from "node:test";
import type { FactRule, GoalSpec } from "@fluxiq/contracts/connections";
import type { EnvironmentNode, EnvironmentView } from "@fluxiq/contracts/environment-nodes";
import { webEnvironment } from "../../../environment";
import {
  buildWebL2Pack,
  filterRulesByObservabilityGate,
  loadCoreConnectionsRuntime,
  WEB_L2_RULES
} from "../../index";
import { WEB_L2_SORTED_RESULTS_FACT_RULES } from "../rules";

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

interface RawInferenceHelpers {
  readonly groundAttributeText: unknown;
  readonly ingestEnvironmentView: (input: {
    readonly environment: typeof webEnvironment;
    readonly view: EnvironmentView;
    readonly lexicon: readonly unknown[];
    readonly groundText?: unknown;
  }) => unknown;
  readonly runStratifiedInference: (input: {
    readonly kb: unknown;
    readonly workingMemory: unknown;
    readonly inputBindings?: Readonly<Record<string, unknown>>;
  }) => {
    readonly derivedFactsByPredicate: ReadonlyMap<
      string,
      readonly {
        readonly truth: string;
        readonly args: readonly { readonly kind: string; readonly value?: unknown }[];
      }[]
    >;
  };
}

function trueFactCount(
  inf: ReturnType<RawInferenceHelpers["runStratifiedInference"]>,
  predicate: string,
  arg0?: string
): number {
  const facts = inf.derivedFactsByPredicate.get(predicate) ?? [];
  return facts.filter(
    (f) => f.truth === "true" && (arg0 === undefined || (f.args[0]?.kind === "literal" && f.args[0].value === arg0))
  ).length;
}

async function loadKb() {
  const core = await loadCoreConnectionsRuntime();
  const pack = buildWebL2Pack();
  const kb = core.compileKnowledgeBase([core.FLUXIQ_GLOBAL_MODEL_V1, pack], webEnvironment);
  return { core, kb, pack, raw: core as unknown as RawInferenceHelpers };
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

function filterGoal(id: string, filterOption = "In Stock"): GoalSpec {
  return {
    id,
    kind: "achieve_facts",
    inputBindings: { filterOption },
    facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: "filtered_results" }] } }]
  };
}

function hasPendingApplyGuard(rule: FactRule): boolean {
  return rule.when.some(
    (clause) =>
      clause.atom.predicate === "web_in_pending_apply_overlay" &&
      clause.expectedTruth === "unknown"
  );
}

test("iter35 rules pass observability gate, unique IDs, strict K3, strata, and strict KB verifier", async () => {
  const gate = filterRulesByObservabilityGate(WEB_L2_RULES, webEnvironment);
  assert.equal(
    gate.report.rejectedRuleCount,
    0,
    `Expected 0 observability rejections, got: ${JSON.stringify(gate.report.rejections)}`
  );
  assert.equal(gate.acceptedRules.length, WEB_L2_RULES.length);

  const ids = WEB_L2_RULES.map((rule) => rule.id);
  assert.equal(new Set(ids).size, ids.length, "WEB_L2_RULES must not contain duplicate rule IDs");

  assert.ok(WEB_L2_SORTED_RESULTS_FACT_RULES.length > 0, "WEB_L2_SORTED_RESULTS_FACT_RULES must be re-exported");

  const expectedGuardedS3 = [
    "web.fact.view-state-filtered-checkbox-checked",
    "web.fact.view-state-filtered-radio-checked",
    "web.fact.view-state-filtered-option-selected",
    "web.fact.view-state-filtered-menuitem-selected",
    "web.fact.view-state-filtered-button-pressed",
    "web.fact.view-state-filtered-button-selected",
    "web.fact.view-state-sorted-option-selected",
    "web.fact.view-state-sorted-menuitem-selected",
    "web.fact.view-state-sorted-button-selected"
  ] as const;
  for (const ruleId of expectedGuardedS3) {
    const rule = WEB_L2_RULES.find((r): r is FactRule => r.kind === "fact" && r.id === ruleId);
    assert.ok(rule !== undefined, `Missing expected FactRule '${ruleId}'`);
    assert.equal(rule.stratum, 3, `${ruleId} must sit at stratum 3`);
    assert.equal(hasPendingApplyGuard(rule), true, `${ruleId} must guard against web_in_pending_apply_overlay`);
  }

  for (const ruleId of [
    "web.fact.overlay-has-apply-button-apply-filter",
    "web.fact.overlay-has-apply-button-view-results",
    "web.fact.overlay-has-apply-button-done",
    "web.fact.overlay-has-apply-button-update"
  ] as const) {
    const rule = WEB_L2_RULES.find((r): r is FactRule => r.kind === "fact" && r.id === ruleId);
    assert.ok(rule !== undefined, `Missing expected FactRule '${ruleId}'`);
    assert.equal(rule.stratum, 1, `${ruleId} must sit at stratum 1`);
  }

  const pendingRule = WEB_L2_RULES.find((r): r is FactRule => r.kind === "fact" && r.id === "web.fact.in-pending-apply-overlay");
  assert.ok(pendingRule !== undefined, "Missing web.fact.in-pending-apply-overlay");
  assert.equal(pendingRule.stratum, 2);

  const canonicalRule = WEB_L2_RULES.find((r): r is FactRule => r.kind === "fact" && r.id === "web.fact.view-state-sorted-canonical-intent");
  assert.ok(canonicalRule !== undefined, "Missing web.fact.view-state-sorted-canonical-intent");
  assert.equal(canonicalRule.stratum, 2);

  for (const rule of WEB_L2_RULES) {
    if (
      rule.kind === "fact" &&
      (WEB_L2_SORTED_RESULTS_FACT_RULES.includes(rule) ||
        rule.id.startsWith("web.fact.overlay-has-apply-button-") ||
        rule.id === "web.fact.in-pending-apply-overlay")
    ) {
      for (const clause of rule.when) {
        assert.notEqual(clause.expectedTruth, "false", `${rule.id} must use strict K3 expectedTruth "unknown"`);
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

test("iter35 Big Agnes / Shopify ?sort_by=price-ascending + '$ → $$$$' latches sorted_results and advances to read_list", async () => {
  const { core, kb } = await loadKb();

  const positiveCases: readonly {
    readonly name: string;
    readonly url: string;
    readonly selectValue: string;
    readonly sortOption: string;
    readonly sortDirection?: "asc" | "desc";
  }[] = [
    {
      name: "Big Agnes exact live trace state",
      url: "https://www.bigagnes.com/collections/ultralight-tents?sort_by=price-ascending",
      selectValue: "$ → $$$$",
      sortOption: "Price: Low to High",
      sortDirection: "asc"
    },
    {
      name: "Big Agnes URL without sortDirection",
      url: "https://www.bigagnes.com/collections/ultralight-tents?sort_by=price-ascending",
      selectValue: "Featured",
      sortOption: "Price: Low to High"
    },
    {
      name: "Currency arrow '$ → $$$$' alone without URL param",
      url: "https://boutique.example/collections/tents",
      selectValue: "$ → $$$$",
      sortOption: "Price: Low to High"
    },
    {
      name: "ASCII currency arrow '$ -> $$$$' alone",
      url: "https://boutique.example/collections/tents",
      selectValue: "$ -> $$$$",
      sortOption: "Lowest price"
    },
    {
      name: "Compact currency arrow '$-$$$$' alone",
      url: "https://boutique.example/collections/tents",
      selectValue: "$-$$$$",
      sortOption: "Price low to high"
    },
    {
      name: "Descending currency arrow '$$$$ → $'",
      url: "https://boutique.example/collections/tents",
      selectValue: "$$$$ → $",
      sortOption: "Price: High to Low",
      sortDirection: "desc"
    },
    {
      name: "ASCII descending currency arrow '$$$$ -> $'",
      url: "https://boutique.example/collections/tents",
      selectValue: "$$$$ -> $",
      sortOption: "Highest price"
    }
  ];

  for (const tc of positiveCases) {
    const events: string[] = [];
    const pageView = view(
      [
        node(
          "0:37",
          {
            kind: "select",
            accessibleName: "Select Sort-By Dropdown Menu",
            text: "Select Sort-By Dropdown Menu",
            options: ["Featured", "Best Selling", "$ → $$$$", "$$$$ → $", "A → Z", "Z → A"],
            value: tc.selectValue,
            zone: "main"
          },
          ["select"]
        ),
        node("0:99", { kind: "list", zone: "main", listRole: "dominant" }, ["read_list"], [
          node("tent-1", { kind: "li", text: "Copper Spur HV UL2" })
        ])
      ],
      { url: tc.url, title: "Ultralight Tents" }
    );

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: sortAndExtractGoal(
        `g.iter35-shopify-${tc.name.replace(/[^a-z0-9]+/giu, "-")}`,
        tc.sortOption,
        tc.sortDirection
      ),
      options: SYMBOLIC_OPTS,
      getView: () => pageView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.action === "read_list" && req.targetRef === "0:99") {
          return {
            ok: true,
            view: pageView,
            data: { rows: [{ title: "Copper Spur HV UL2" }], coverage: { more: false } }
          };
        }
        return { ok: false, error: `Unexpected ${req.action}:${req.targetRef ?? ""} for ${tc.name}` };
      },
      verifyOffline
    });

    assert.equal(out.status, "achieved", `Failed positive case: ${tc.name}`);
    assert.deepEqual(events, ["read_list:0:99"], `Must advance directly to read_list for ${tc.name}, got ${JSON.stringify(events)}`);
  }

  // Negative checks: wrong direction / wrong sort option must NEVER false-match.
  const negativeCases: readonly {
    readonly name: string;
    readonly url: string;
    readonly selectValue: string;
    readonly sortOption: string;
    readonly sortDirection?: "asc" | "desc";
  }[] = [
    {
      name: "price-ascending + '$ → $$$$' must NOT match Price: High to Low",
      url: "https://www.bigagnes.com/collections/ultralight-tents?sort_by=price-ascending",
      selectValue: "$ → $$$$",
      sortOption: "Price: High to Low",
      sortDirection: "desc"
    },
    {
      name: "price-ascending must NOT match Price: High to Low without sortDirection",
      url: "https://www.bigagnes.com/collections/ultralight-tents?sort_by=price-ascending",
      selectValue: "Featured",
      sortOption: "Price: High to Low"
    },
    {
      name: "price-descending + '$$$$ → $' must NOT match Price: Low to High",
      url: "https://www.bigagnes.com/collections/ultralight-tents?sort_by=price-descending",
      selectValue: "$$$$ → $",
      sortOption: "Price: Low to High",
      sortDirection: "asc"
    },
    {
      name: "price-ascending must NOT match Title: A to Z even with sortDirection asc",
      url: "https://www.bigagnes.com/collections/ultralight-tents?sort_by=price-ascending",
      selectValue: "$ → $$$$",
      sortOption: "Title: A to Z",
      sortDirection: "asc"
    }
  ];

  for (const tc of negativeCases) {
    const events: string[] = [];
    const wrongView = view(
      [
        node(
          "0:37",
          {
            kind: "select",
            name: "Sort by",
            options: ["Featured", "Price: Low to High", "Price: High to Low", "Title: A to Z"],
            value: tc.selectValue,
            zone: "main"
          },
          ["select"]
        ),
        node("0:99", { kind: "list", zone: "main", listRole: "dominant" }, ["read_list"])
      ],
      { url: tc.url, title: "Ultralight Tents" }
    );

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: sortAndExtractGoal(
        `g.iter35-shopify-neg-${tc.name.replace(/[^a-z0-9]+/giu, "-")}`,
        tc.sortOption,
        tc.sortDirection
      ),
      options: SYMBOLIC_OPTS,
      getView: () => wrongView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        return { ok: false, error: "stop after proving sorted_results did not latch" };
      },
      verifyOffline
    });

    assert.notEqual(out.status, "achieved", `Must NOT achieve on negative case: ${tc.name}`);
    assert.equal(events.includes("read_list:0:99"), false, `Must NOT advance to read_list for '${tc.name}', got ${JSON.stringify(events)}`);
  }
});

test("iter35 WooCommerce, Shopify, and Magento canonical URL sort patterns match accurately with negative guards", async () => {
  const { core, kb } = await loadKb();

  const positiveCases: readonly {
    readonly name: string;
    readonly url: string;
    readonly sortOption: string;
    readonly sortDirection?: "asc" | "desc";
  }[] = [
    { name: "WooCommerce ?orderby=price asc", url: "https://woo.example/shop/?orderby=price", sortOption: "Price: Low to High" },
    { name: "WooCommerce ?orderby=price-desc", url: "https://woo.example/shop/?orderby=price-desc", sortOption: "Price: High to Low", sortDirection: "desc" },
    { name: "WooCommerce ?orderby=date", url: "https://woo.example/shop/?orderby=date", sortOption: "Newest" },
    { name: "WooCommerce ?orderby=date with Date", url: "https://woo.example/shop/?orderby=date", sortOption: "Date" },
    { name: "WooCommerce ?orderby=popularity", url: "https://woo.example/shop/?orderby=popularity", sortOption: "Most popular" },
    { name: "Shopify ?sort_by=price-descending", url: "https://shop.example/collections/all?sort_by=price-descending", sortOption: "Price: High to Low" },
    { name: "Shopify ?sort_by=created-descending", url: "https://shop.example/collections/all?sort_by=created-descending", sortOption: "Most recent" },
    { name: "Shopify ?sort_by=newest", url: "https://shop.example/collections/all?sort_by=newest", sortOption: "Newest" },
    { name: "Shopify ?sort_by=best-selling", url: "https://shop.example/collections/all?sort_by=best-selling", sortOption: "Best Selling" },
    { name: "Shopify ?sort_by=title-ascending", url: "https://shop.example/collections/all?sort_by=title-ascending", sortOption: "Alphabetically, A-Z" },
    { name: "Shopify ?sort_by=title-descending", url: "https://shop.example/collections/all?sort_by=title-descending", sortOption: "Title: Z to A" },
    { name: "Underscore ?sort=price_asc", url: "https://shop.example/search?sort=price_asc", sortOption: "Price: Low to High" },
    { name: "Hyphen ?sort=price-asc", url: "https://shop.example/search?sort=price-asc", sortOption: "Price ascending" },
    { name: "Underscore ?sort=price_desc", url: "https://shop.example/search?sort=price_desc", sortOption: "Price: High to Low" },
    { name: "Magento price asc", url: "https://mag.example/gear?product_list_order=price&product_list_dir=asc", sortOption: "Price: Low to High", sortDirection: "asc" },
    { name: "Magento price desc", url: "https://mag.example/gear?product_list_order=price&product_list_dir=desc", sortOption: "Price: High to Low", sortDirection: "desc" }
  ];

  for (const tc of positiveCases) {
    const events: string[] = [];
    const pageView = view(
      [
        node("sort-btn", { kind: "button", text: "Sort by", zone: "main" }, ["click"]),
        node("results", { kind: "list", zone: "main", listRole: "dominant" }, ["read_list"], [
          node("r1", { kind: "li", text: "Item 1" })
        ])
      ],
      { url: tc.url, title: "Catalog" }
    );

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: sortAndExtractGoal(`g.iter35-canon-${tc.name.replace(/[^a-z0-9]+/giu, "-")}`, tc.sortOption, tc.sortDirection),
      options: SYMBOLIC_OPTS,
      getView: () => pageView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.action === "read_list" && req.targetRef === "results") {
          return { ok: true, view: pageView, data: { rows: [{ title: "Item 1" }], coverage: { more: false } } };
        }
        return { ok: false, error: `Unexpected ${req.action}:${req.targetRef ?? ""} for ${tc.name}` };
      },
      verifyOffline
    });

    assert.equal(out.status, "achieved", `Failed case: ${tc.name}`);
    assert.deepEqual(events, ["read_list:results"], `Unexpected events for ${tc.name}: ${JSON.stringify(events)}`);
  }

  const negativeCases: readonly {
    readonly name: string;
    readonly url: string;
    readonly sortOption: string;
    readonly sortDirection?: "asc" | "desc";
  }[] = [
    { name: "orderby=price-desc must NOT match Price: Low to High", url: "https://woo.example/shop/?orderby=price-desc", sortOption: "Price: Low to High", sortDirection: "asc" },
    { name: "orderby=price_desc must NOT match Price: Low to High", url: "https://woo.example/shop/?orderby=price_desc", sortOption: "Price: Low to High" },
    { name: "orderby=price must NOT match Price: High to Low", url: "https://woo.example/shop/?orderby=price", sortOption: "Price: High to Low", sortDirection: "desc" },
    { name: "orderby=date must NOT match Price: High to Low", url: "https://woo.example/shop/?orderby=date", sortOption: "Price: High to Low", sortDirection: "desc" },
    { name: "orderby=date must NOT match Best Selling", url: "https://woo.example/shop/?orderby=date", sortOption: "Best Selling" },
    { name: "title-descending must NOT match Title: A to Z", url: "https://shop.example/collections/all?sort_by=title-descending", sortOption: "Title: A to Z", sortDirection: "asc" },
    { name: "query mentioning price-asc must NOT latch", url: "https://shop.example/search?q=price-asc-guide", sortOption: "Price: Low to High", sortDirection: "asc" }
  ];

  for (const tc of negativeCases) {
    const events: string[] = [];
    const pageView = view(
      [
        node("sort-btn", { kind: "button", text: "Sort by", zone: "main" }, ["click"]),
        node("results", { kind: "list", zone: "main", listRole: "dominant" }, ["read_list"])
      ],
      { url: tc.url, title: "Catalog" }
    );

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: sortAndExtractGoal(`g.iter35-canon-neg-${tc.name.replace(/[^a-z0-9]+/giu, "-")}`, tc.sortOption, tc.sortDirection),
      options: SYMBOLIC_OPTS,
      getView: () => pageView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        return { ok: false, error: "stop after proving sorted_results did not latch" };
      },
      verifyOffline
    });

    assert.notEqual(out.status, "achieved", `Must NOT achieve on negative case: ${tc.name}`);
    assert.equal(events.includes("read_list:results"), false, `Must NOT read_list for '${tc.name}', got ${JSON.stringify(events)}`);
  }
});

test("iter35 pending-apply Filters drawer defers filtered_results until Apply/Show Results closes drawer", async () => {
  const { core, kb, raw } = await loadKb();

  for (const applyLabel of ["Apply filters", "Show Results"] as const) {
    let checked = false;
    let drawerOpen = true;
    let applied = false;
    const events: string[] = [];

    const currentView = () =>
      view(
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
                  node("btn-apply", { kind: "button", text: applyLabel, zone: "overlay" }, ["click"])
                ])
              ]
            : []),
          node("catalog", { kind: "list", listRole: "dominant" }, ["read_list"])
        ],
        applied ? { url: "/catalog?filter=in-stock" } : undefined
      );

    // Direct inference check: checked checkbox inside open pending-apply drawer must NOT derive view_state("filtered_results").
    checked = true;
    const wmOpen = raw.ingestEnvironmentView({
      environment: webEnvironment,
      view: currentView(),
      lexicon: kb.lexicon,
      groundText: raw.groundAttributeText
    });
    const resOpen = raw.runStratifiedInference({ kb, workingMemory: wmOpen, inputBindings: { filterOption: "In Stock" } });
    assert.equal(trueFactCount(resOpen, "web_overlay_has_apply_button"), 1, `Expected web_overlay_has_apply_button for '${applyLabel}'`);
    assert.equal(trueFactCount(resOpen, "web_in_pending_apply_overlay"), 3, `Expected 3 descendants inside pending-apply '${applyLabel}' drawer`);
    assert.equal(
      trueFactCount(resOpen, "view_state", "filtered_results"),
      0,
      `filtered_results must stay deferred while '${applyLabel}' drawer is still open`
    );

    // Full loop from unchecked state: step 1 checks box, step 2 clicks Apply/Show Results, then latches after close.
    checked = false;
    drawerOpen = true;
    applied = false;
    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: filterGoal(`g.iter35-pending-apply-${applyLabel.replace(/\s+/gu, "-")}`),
      options: { ...SYMBOLIC_OPTS, maxSteps: 3 },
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

    assert.equal(out.status, "achieved", `Expected achieved for '${applyLabel}' drawer`);
    assert.deepEqual(events, ["check:cb-in-stock", "click:btn-apply"]);
    assert.equal(events.includes("click:filter-close"), false, "Must never click Close instead of Apply");
  }
});

test("iter35 instant-apply drawer WITHOUT an Apply button (or with covered Apply button) latches filtered_results immediately", async () => {
  const { core, kb } = await loadKb();

  // Case A: instant-apply checkbox drawer without any Apply button
  {
    let checked = false;
    const events: string[] = [];
    const currentView = () =>
      view([
        node("filter-drawer", { kind: "dialog", layer: "dialog", modal: true, dialogName: "Filters", zone: "overlay" }, [], [
          node("filter-close", { kind: "button", text: "Close", dialogName: "Filters", wayOut: true, zone: "overlay" }, ["click"]),
          node(
            "cb-in-stock",
            { kind: "checkbox", text: "In Stock", ...(checked ? { checked: true } : { unchecked: true }), zone: "overlay" },
            ["click", "check"]
          )
        ]),
        node("catalog", { kind: "list", listRole: "dominant" }, ["read_list"])
      ]);

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: filterGoal("g.iter35-instant-apply-no-btn"),
      options: { ...SYMBOLIC_OPTS, maxSteps: 2 },
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.targetRef === "cb-in-stock") checked = true;
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });

    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["check:cb-in-stock"]);
  }

  // Case B: drawer whose Apply button is covered by another node does NOT deadlock deferral
  {
    let checked = false;
    const events: string[] = [];
    const currentView = () =>
      view([
        node("banner", { kind: "div" }),
        node("filter-drawer", { kind: "dialog", layer: "dialog", modal: true, dialogName: "Filters", zone: "overlay" }, [], [
          node(
            "cb-in-stock",
            { kind: "checkbox", text: "In Stock", ...(checked ? { checked: true } : { unchecked: true }), zone: "overlay" },
            ["click", "check"]
          ),
          node("btn-apply", { kind: "button", text: "Apply filters", coveredBy: "banner", zone: "overlay" }, ["click"])
        ]),
        node("catalog", { kind: "list", listRole: "dominant" }, ["read_list"])
      ]);

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: filterGoal("g.iter35-covered-apply-btn"),
      options: { ...SYMBOLIC_OPTS, maxSteps: 2 },
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.targetRef === "cb-in-stock") checked = true;
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });

    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["check:cb-in-stock"]);
  }
});

test("iter35 pending-apply Sort drawer defers sorted_results for selected option/menuitem/button until Apply", async () => {
  const { kb, raw } = await loadKb();

  for (const kind of ["option", "menuitem", "button"] as const) {
    const sortView = view([
      node("sort-drawer", { kind: "dialog", layer: "dialog", modal: true, dialogName: "Sort by", zone: "overlay" }, [], [
        node("opt-asc", { kind, text: "Price: Low to High", selected: true, zone: "overlay" }, ["click"]),
        node("btn-apply", { kind: "button", text: "Apply", zone: "overlay" }, ["click"])
      ])
    ]);

    const wm = raw.ingestEnvironmentView({
      environment: webEnvironment,
      view: sortView,
      lexicon: kb.lexicon,
      groundText: raw.groundAttributeText
    });
    const res = raw.runStratifiedInference({ kb, workingMemory: wm, inputBindings: { sortOption: "Price: Low to High" } });
    assert.equal(trueFactCount(res, "web_in_pending_apply_overlay"), 2, `Expected pending-apply overlay descendants for ${kind}`);
    assert.equal(
      trueFactCount(res, "view_state", "sorted_results"),
      0,
      `sorted_results must stay deferred for selected ${kind} inside open Apply drawer`
    );
  }
});
