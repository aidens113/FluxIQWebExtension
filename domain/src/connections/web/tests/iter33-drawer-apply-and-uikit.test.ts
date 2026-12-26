import assert from "node:assert/strict";
import { test } from "node:test";
import type { FactRule, GoalSpec, TransitionRule } from "@fluxiq/contracts/connections";
import type { EnvironmentNode, EnvironmentView } from "@fluxiq/contracts/environment-nodes";
import { webEnvironment } from "../../../environment";
import {
  buildWebL2Pack,
  filterRulesByObservabilityGate,
  loadCoreConnectionsRuntime,
  WEB_L2_RULES
} from "../../index";
import { WEB_L2_SORT_FILTER_RULES, WEB_L2_UIKIT_PRIOR_RULES } from "../rules";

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
  readonly ingestEnvironmentView: (input: {
    readonly environment: typeof webEnvironment;
    readonly view: EnvironmentView;
    readonly lexicon: readonly unknown[];
  }) => unknown;
  readonly runStratifiedInference: (input: {
    readonly kb: unknown;
    readonly workingMemory: unknown;
    readonly inputBindings?: Readonly<Record<string, unknown>>;
  }) => {
    readonly derivedFactsByPredicate: ReadonlyMap<
      string,
      readonly { readonly truth: string; readonly atom: { readonly predicate: string; readonly args: readonly { readonly kind: string; readonly value?: unknown }[] } }[]
    >;
  };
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

function trueFactCount(
  inf: ReturnType<RawInferenceHelpers["runStratifiedInference"]>,
  predicate: string,
  arg0?: string
): number {
  const facts = inf.derivedFactsByPredicate.get(predicate) ?? [];
  return facts.filter(
    (f) => f.truth === "true" && (arg0 === undefined || (f.atom.args[0]?.kind === "literal" && f.atom.args[0].value === arg0))
  ).length;
}

test("iter33 rules pass observability gate, unique IDs, strict K3, strata checks, and strict KB verifier", async () => {
  const gate = filterRulesByObservabilityGate(WEB_L2_RULES, webEnvironment);
  assert.equal(
    gate.report.rejectedRuleCount,
    0,
    `Expected 0 observability rejections, got: ${JSON.stringify(gate.report.rejections)}`
  );
  assert.equal(gate.acceptedRules.length, WEB_L2_RULES.length);

  const ids = WEB_L2_RULES.map((rule) => rule.id);
  assert.equal(new Set(ids).size, ids.length, "WEB_L2_RULES must not contain duplicate rule IDs");

  const expectedStrata: readonly (readonly [string, number])[] = [
    ["web.uikit.fact.modal-dialog-root", 2],
    ["web.uikit.fact.modal-descendant-d1", 3],
    ["web.uikit.fact.modal-descendant-d2", 4],
    ["web.uikit.fact.modal-close-icon-button", 5],
    ["web.fact.view-state-filtered-checkbox-checked", 3],
    ["web.fact.view-state-sorted-button-in-sort-control", 0],
    ["web.fact.view-state-sorted-clickable-in-sort-control", 0],
    ["web.fact.view-state-sorted-link-in-sort-control", 0]
  ];
  for (const [id, stratum] of expectedStrata) {
    const rule = WEB_L2_RULES.find((r): r is FactRule => r.kind === "fact" && r.id === id);
    assert.ok(rule, `Missing expected FactRule '${id}'`);
    assert.equal(rule.stratum, stratum, `Expected ${id} at stratum ${String(stratum)}, got ${String(rule.stratum)}`);
  }

  for (const id of [
    "web.trans.apply-sort-overlay-radio-apply-filter",
    "web.trans.apply-sort-overlay-radio-view-results",
    "web.trans.apply-sort-overlay-radio-done",
    "web.trans.apply-sort-overlay-radio-update",
    "web.trans.apply-sort-overlay-option-apply-filter",
    "web.trans.apply-sort-overlay-menuitem-apply-filter",
    "web.trans.apply-sort-overlay-button-apply-filter",
    "web.trans.apply-filter-overlay-checkbox-apply-filter",
    "web.trans.apply-filter-overlay-radio-apply-filter",
    "web.trans.apply-filter-overlay-option-apply-filter",
    "web.trans.apply-filter-overlay-button-selected-apply-filter",
    "web.trans.apply-filter-overlay-button-pressed-apply-filter"
  ]) {
    const rule = WEB_L2_RULES.find((r): r is TransitionRule => r.kind === "transition" && r.id === id);
    assert.ok(rule, `Missing expected TransitionRule '${id}'`);
    assert.equal(rule.provenance.supportCount, 23, `${id} supportCount must be 23`);
    assert.equal(rule.provenance.specificity, 10, `${id} specificity must be 10`);
  }

  for (const rule of [...WEB_L2_SORT_FILTER_RULES, ...WEB_L2_UIKIT_PRIOR_RULES]) {
    for (const clause of rule.when) {
      assert.notEqual(clause.expectedTruth, "false", `Rule ${rule.id} must use strict K3 expectedTruth "unknown"`);
    }
  }

  const { core, pack } = await loadKb();
  const verification = core.verifyKnowledgeBase([core.FLUXIQ_GLOBAL_MODEL_V1, pack], webEnvironment, {
    rejectShadowedRules: true
  });
  assert.equal(verification.ok, true, `Expected 0 verification errors, got: ${JSON.stringify(verification.issues)}`);
  assert.equal(verification.issues.filter((issue) => issue.severity === "error").length, 0);
});

test("iter33 LEGO-shaped Sort drawer checks radio 0:551 then clicks Apply 0:562 (never Close 0:545)", async () => {
  const { core, kb } = await loadKb();

  // Case A: Exact LEGO radio sort drawer with Apply commit button
  {
    let chosen = "Relevance";
    let drawerOpen = true;
    let sorted = false;
    const events: string[] = [];
    const currentView = () => view([
      node(
        "0:35",
        { kind: "button", text: sorted ? "Price: Low to High" : "Sort by", aboveList: "0:433", zone: "main", ...(sorted ? { closed: true } : {}) },
        ["click"]
      ),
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
      goal: sortGoal("g.iter33-lego-sort-apply"),
      options: { ...SYMBOLIC_OPTS, maxSteps: 3 },
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.targetRef === "0:545") drawerOpen = false;
        if (req.targetRef === "0:551") chosen = "Price: Low to High";
        if (req.targetRef === "0:562") {
          drawerOpen = false;
          sorted = true;
        }
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });

    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["check:0:551", "click:0:562"]);
    assert.equal(events.includes("click:0:545"), false, "Sort drawer Close button must never be clicked");
    assert.equal(out.proofTrees[0]?.winner?.ruleId, "web.trans.choose-radio-sort-option");
    assert.equal(out.proofTrees[1]?.winner?.ruleId, "web.trans.apply-sort-overlay-radio-apply-filter");
  }

  // Case B: Radio sort option inside a dialog awaiting Show Results / View Results / Done / Update commits cleanly
  for (const [label, expectedRule] of [
    ["Show Results", "web.trans.apply-sort-overlay-radio-apply-filter"],
    ["View Results", "web.trans.apply-sort-overlay-radio-view-results"],
    ["Done", "web.trans.apply-sort-overlay-radio-done"],
    ["Update", "web.trans.apply-sort-overlay-radio-update"]
  ] as const) {
    let checked = false;
    let drawerOpen = true;
    let sorted = false;
    const events: string[] = [];
    const currentView = () => view([
      ...(drawerOpen
        ? [
            node("sort-dlg", { kind: "dialog", layer: "dialog", modal: true, zone: "overlay" }, [], [
              node("sort-close", { kind: "button", text: "Close", wayOut: true, zone: "overlay" }, ["click"]),
              node("sort-clear", { kind: "button", text: "Clear all", zone: "overlay" }, ["click"]),
              node("r-asc", { kind: "radio", text: "Price: Low to High", ...(checked ? { checked: true } : { unchecked: true }), zone: "overlay" }, ["click", "check"]),
              node("commit-btn", { kind: "button", text: label, zone: "overlay" }, ["click"])
            ])
          ]
        : []),
      ...(sorted ? [node("sorted-chip", { kind: "button", text: "Price: Low to High", selected: true }, ["click"])] : [])
    ]);

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: sortGoal(`g.iter33-sort-commit-${label}`),
      options: { ...SYMBOLIC_OPTS, maxSteps: 3 },
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.targetRef === "r-asc") checked = true;
        if (req.targetRef === "commit-btn") {
          drawerOpen = false;
          sorted = true;
        }
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });

    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["check:r-asc", "click:commit-btn"]);
    assert.equal(events.includes("click:sort-close"), false, "Sort drawer Close must never be clicked");
    assert.equal(events.includes("click:sort-clear"), false, "Sort drawer Clear all must never be clicked");
    assert.equal(out.proofTrees[1]?.winner?.ruleId, expectedRule);
  }

  // Case C: Covered Apply button must never be clicked
  {
    const events: string[] = [];
    let checked = false;
    const currentView = () => view([
      node("banner", { kind: "div" }),
      node("sort-dlg", { kind: "dialog", layer: "dialog", modal: true, zone: "overlay" }, [], [
        node("r-asc", { kind: "radio", text: "Price: Low to High", ...(checked ? { checked: true } : { unchecked: true }), zone: "overlay" }, ["check"]),
        node("btn-apply-covered", { kind: "button", text: "Apply", coveredBy: "banner", zone: "overlay" }, ["click"])
      ])
    ]);

    await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: sortGoal("g.iter33-covered-sort-apply-skipped"),
      options: { ...SYMBOLIC_OPTS, maxSteps: 2 },
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.targetRef === "r-asc") checked = true;
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });

    assert.equal(events[0], "check:r-asc");
    assert.equal(events.includes("click:btn-apply-covered"), false, "Covered Apply button must never be clicked");
  }
});

test("iter33 view-state-sorted-*-in-sort-control ignores direct-child options inside dialog or radiogroup", async () => {
  const { kb, raw } = await loadKb();
  const wm = raw.ingestEnvironmentView({
    environment: webEnvironment,
    lexicon: kb.lexicon,
    view: view([
      node("sort-dlg", { kind: "dialog", layer: "dialog", modal: true, text: "Sort by", zone: "overlay" }, [], [
        node("opt-asc", { kind: "button", text: "Price: Low to High", zone: "overlay" }, ["click"]),
        node("btn-apply", { kind: "button", text: "Apply", zone: "overlay" }, ["click"])
      ])
    ])
  });
  const inf = raw.runStratifiedInference({ kb, workingMemory: wm, inputBindings: { sortOption: "Price: Low to High" } });
  assert.equal(trueFactCount(inf, "view_state", "sorted_results"), 0);
});

test("iter33 apply-filter-overlay-* rules guard drawer commits without applyFilter binding (end-to-end step 2 awaits Core L1 view_state stratum bump)", async () => {
  const { core, kb } = await loadKb();

  // Verify filter drawer Apply rules do not require applyFilter and enforce overlay + safety guards
  for (const id of [
    "web.trans.apply-filter-overlay-checkbox-apply-filter",
    "web.trans.apply-filter-overlay-checkbox-view-results",
    "web.trans.apply-filter-overlay-checkbox-done",
    "web.trans.apply-filter-overlay-checkbox-update",
    "web.trans.apply-filter-overlay-radio-apply-filter",
    "web.trans.apply-filter-overlay-option-apply-filter",
    "web.trans.apply-filter-overlay-menuitem-apply-filter",
    "web.trans.apply-filter-overlay-button-selected-apply-filter",
    "web.trans.apply-filter-overlay-button-pressed-apply-filter"
  ]) {
    const rule = WEB_L2_RULES.find((r): r is TransitionRule => r.kind === "transition" && r.id === id);
    assert.ok(rule, `Missing TransitionRule '${id}'`);
    assert.equal(
      rule.when.some((c) => c.atom.predicate === "input_binding" && c.atom.args[0]?.kind === "literal" && c.atom.args[0].value === "applyFilter"),
      false,
      `${id} must not require applyFilter input binding`
    );
    for (const reqPred of ["web_goal_control_overlay", "ancestor_of"]) {
      assert.ok(rule.when.some((c) => c.atom.predicate === reqPred), `${id} must require ${reqPred}`);
    }
    assert.ok(
      rule.when.some((c) => c.atom.predicate === "phrase_concept" && c.atom.args[1]?.kind === "literal" && c.atom.args[1].value === "dismiss_control" && c.expectedTruth === "unknown"),
      `${id} must exclude dismiss_control`
    );
    assert.ok(
      rule.when.some((c) => c.atom.predicate === "phrase_concept" && c.atom.args[1]?.kind === "literal" && c.atom.args[1].value === "clear_filters" && c.expectedTruth === "unknown"),
      `${id} must exclude clear_filters`
    );
  }

  // Verify covered Apply button is never clicked
  const events: string[] = [];
  let checked = false;
  const currentView = () => view([
    node("banner", { kind: "div" }),
    node("filter-dlg", { kind: "dialog", layer: "dialog", modal: true, zone: "overlay" }, [], [
      node("cb-in-stock", { kind: "checkbox", text: "In Stock", ...(checked ? { checked: true } : { unchecked: true }), zone: "overlay" }, ["check"]),
      node("btn-apply-covered", { kind: "button", text: "Apply", coveredBy: "banner", zone: "overlay" }, ["click"])
    ])
  ]);
  const out = await core.runSymbolicFluxNode({
    environment: webEnvironment,
    kb,
    goal: filterGoal("g.iter33-covered-apply-skipped"),
    options: { ...SYMBOLIC_OPTS, maxSteps: 2 },
    getView: currentView,
    dispatch: async (req) => {
      events.push(`${req.action}:${req.targetRef ?? ""}`);
      if (req.targetRef === "cb-in-stock") checked = true;
      return { ok: true, view: currentView() };
    },
    verifyOffline
  });
  assert.equal(events.includes("click:btn-apply-covered"), false, "Covered Apply button must never be clicked");
  assert.equal(out.status, "achieved");
});

test("iter33 excludes Sort/Filter drawers from web_uikit_modal_root while preserving genuine UI-Kit blocking modals", async () => {
  const { core, kb, raw } = await loadKb();

  // Sort drawer with icon-only close button -> NOT web_uikit_modal_root
  {
    const sortDrawerView = view([
      node("sort-drawer", { kind: "dialog", layer: "dialog", modal: true, zone: "overlay" }, [], [
        node("sort-close-icon", { kind: "button", iconMeaning: "close", name: "Close sort", zone: "overlay" }, ["click"]),
        node("r-asc", { kind: "radio", text: "Price: Low to High", unchecked: true, zone: "overlay" }, ["check"]),
        node("btn-apply", { kind: "button", text: "Apply", zone: "overlay" }, ["click"])
      ])
    ]);
    const wm = raw.ingestEnvironmentView({ environment: webEnvironment, view: sortDrawerView, lexicon: kb.lexicon });
    const inf = raw.runStratifiedInference({ kb, workingMemory: wm, inputBindings: { sortOption: "Price: Low to High" } });
    assert.equal(trueFactCount(inf, "web_goal_control_overlay"), 1);
    assert.equal(trueFactCount(inf, "web_uikit_modal_root"), 0);
    assert.equal(trueFactCount(inf, "web_uikit_modal_close_control"), 0);
  }

  // Filter drawer with icon-only close button -> NOT web_uikit_modal_root
  {
    const filterDrawerView = view([
      node("filter-drawer", { kind: "dialog", layer: "dialog", modal: true, zone: "overlay" }, [], [
        node("filter-close-icon", { kind: "button", iconMeaning: "close", name: "Close filters", zone: "overlay" }, ["click"]),
        node("cb-stock", { kind: "checkbox", text: "In Stock", unchecked: true, zone: "overlay" }, ["check"]),
        node("btn-apply", { kind: "button", text: "Apply", zone: "overlay" }, ["click"])
      ])
    ]);
    const wm = raw.ingestEnvironmentView({ environment: webEnvironment, view: filterDrawerView, lexicon: kb.lexicon });
    const inf = raw.runStratifiedInference({ kb, workingMemory: wm, inputBindings: { filterOption: "In Stock" } });
    assert.equal(trueFactCount(inf, "web_goal_control_overlay"), 1);
    assert.equal(trueFactCount(inf, "web_uikit_modal_root"), 0);
    assert.equal(trueFactCount(inf, "web_uikit_modal_close_control"), 0);
  }

  // Genuine UI-Kit blocking modal -> STILL derives web_uikit_modal_root and dismisses via icon-only close button
  {
    let modalOpen = true;
    const events: string[] = [];
    const currentView = () => view([
      ...(modalOpen
        ? [
            node("promo-modal", { kind: "dialog", modal: true, layer: "dialog" }, [], [
              node("promo-hdr", { kind: "region", name: "Header" }, [], [
                node("promo-close-icon", { kind: "button", iconMeaning: "close", name: "Dismiss promo" }, ["click"])
              ]),
              node("promo-copy", { kind: "p", text: "Subscribe for seasonal announcements." })
            ])
          ]
        : []),
      node("catalog", { kind: "list", listRole: "dominant" }, ["read_list"])
    ]);

    const wm = raw.ingestEnvironmentView({ environment: webEnvironment, view: currentView(), lexicon: kb.lexicon });
    const inf = raw.runStratifiedInference({ kb, workingMemory: wm, inputBindings: { sortOption: "Price: Low to High" } });
    assert.equal(trueFactCount(inf, "web_goal_control_overlay"), 0);
    assert.equal(trueFactCount(inf, "web_uikit_modal_root"), 1);
    assert.equal(trueFactCount(inf, "web_uikit_modal_close_control"), 1);

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: { id: "g.iter33-genuine-uikit-modal", kind: "extract_data", inputBindings: { sortOption: "Price: Low to High" }, fields: ["title"] },
      options: SYMBOLIC_OPTS,
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.targetRef === "promo-close-icon") modalOpen = false;
        if (req.action === "read_list") {
          return { ok: true, view: currentView(), data: { rows: [{ title: "Set A" }], coverage: { more: false } } };
        }
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });

    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["click:promo-close-icon", "read_list:catalog"]);
    assert.equal(out.proofTrees[0]?.winner?.ruleId, "web.trans.dismiss-nested-modal-d2");
  }
});
