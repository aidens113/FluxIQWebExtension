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

function sortOnlyGoal(id: string, sortOption: string): GoalSpec {
  return {
    id,
    kind: "achieve_facts",
    inputBindings: { sortOption },
    facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: "sorted_results" }] } }]
  };
}

test("choose-link-sort-option and choose-clickable-sort-option register cleanly and pass strict KB verifier", async () => {
  const { core, kb } = await loadKb();
  assert.ok(kb.transitionRules.length > 0);

  const ids = WEB_L2_RULES.map((rule) => rule.id);
  assert.equal(new Set(ids).size, ids.length, "WEB_L2_RULES must not contain duplicate rule IDs");

  for (const ruleId of ["web.trans.choose-link-sort-option", "web.trans.choose-clickable-sort-option"]) {
    const rule = WEB_L2_RULES.find((r) => r.kind === "transition" && r.id === ruleId);
    assert.ok(rule !== undefined, `Missing TransitionRule '${ruleId}'`);
    assert.equal(rule.provenance.supportCount, 19);
    assert.equal(rule.provenance.specificity, 9);
  }

  for (const stateAttr of ["selected", "current", "pressed"] as const) {
    const ruleId = `web.fact.view-state-sorted-clickable-${stateAttr}`;
    const rule = WEB_L2_RULES.find((r) => r.kind === "fact" && r.id === ruleId);
    assert.ok(rule !== undefined, `Missing FactRule '${ruleId}'`);
    assert.equal(rule.stratum, 0);
  }

  const verification = core.verifyKnowledgeBase([core.FLUXIQ_GLOBAL_MODEL_V1, FLUXIQ_WEB_L2_PACK], webEnvironment, {
    rejectShadowedRules: true
  });
  assert.equal(verification.ok, true, `Expected 0 verification errors, got: ${JSON.stringify(verification.issues)}`);
  assert.equal(verification.issues.filter((i) => i.severity === "error").length, 0);
});

test("Custom sort popover with kind 'link' items clicks matching sortOption and extracts list", async () => {
  const { core, kb } = await loadKb();
  let sorted = false;
  const events: string[] = [];

  const currentView = () =>
    view(
      [
        node("sort-trigger", { kind: "button", text: sorted ? "Lowest price" : "Relevance", open: !sorted, closed: sorted }, ["click"]),
        ...(!sorted
          ? [
              node("sort-popover", { kind: "div" }, [], [
                node("opt-rel", { kind: "link", text: "Relevance", current: true }, ["click"]),
                node("opt-low", { kind: "link", text: "Lowest price" }, ["click"]),
                node("opt-high", { kind: "link", text: "Highest price" }, ["click"])
              ])
            ]
          : []),
        node("catalog", { kind: "list", text: "Catalog" }, ["read_list"])
      ],
      { url: sorted ? "/items?sort=Lowest+price" : "/items" }
    );

  const outcome = await core.runSymbolicFluxNode({
    environment: webEnvironment,
    kb,
    goal: sortAndExtractGoal("goal.sort-link-popover", "Lowest price"),
    options: SYMBOLIC_OPTS,
    getView: currentView,
    dispatch: async (req) => {
      events.push(`${req.action}:${req.targetRef ?? ""}`);
      if (req.targetRef === "opt-low") sorted = true;
      if (req.action === "read_list") {
        return { ok: true, view: currentView(), data: { rows: [{ title: "Item A" }], coverage: { more: false } } };
      }
      return { ok: true, view: currentView() };
    },
    verifyOffline
  });

  assert.equal(outcome.status, "achieved");
  assert.deepEqual(events, ["click:opt-low", "read_list:catalog"]);
});

test("Custom sort popover with kind 'clickable' items clicks matching sortOption and extracts list", async () => {
  const { core, kb } = await loadKb();
  let sorted = false;
  const events: string[] = [];

  const currentView = () =>
    view(
      [
        node("sort-trigger", { kind: "button", text: sorted ? "Newest" : "Featured", open: !sorted, closed: sorted }, ["click"]),
        ...(!sorted
          ? [
              node("sort-popover", { kind: "div" }, [], [
                node("opt-featured", { kind: "clickable", text: "Featured", selected: true }, ["click"]),
                node("opt-newest", { kind: "clickable", text: "Newest" }, ["click"]),
                node("opt-rating", { kind: "clickable", text: "Top rated" }, ["click"])
              ])
            ]
          : []),
        node("catalog", { kind: "list", text: "Catalog" }, ["read_list"])
      ],
      { url: sorted ? "/items?sort=Newest" : "/items" }
    );

  const outcome = await core.runSymbolicFluxNode({
    environment: webEnvironment,
    kb,
    goal: sortAndExtractGoal("goal.sort-clickable-popover", "Newest"),
    options: SYMBOLIC_OPTS,
    getView: currentView,
    dispatch: async (req) => {
      events.push(`${req.action}:${req.targetRef ?? ""}`);
      if (req.targetRef === "opt-newest") sorted = true;
      if (req.action === "read_list") {
        return { ok: true, view: currentView(), data: { rows: [{ title: "Item B" }], coverage: { more: false } } };
      }
      return { ok: true, view: currentView() };
    },
    verifyOffline
  });

  assert.equal(outcome.status, "achieved");
  assert.deepEqual(events, ["click:opt-newest", "read_list:catalog"]);
});

test("clickable sort option derives sorted_results via selected/current/pressed without URL sort param", async () => {
  const { core, kb } = await loadKb();

  for (const stateAttr of ["selected", "current", "pressed"] as const) {
    let sorted = false;
    const events: string[] = [];

    const currentView = () =>
      view([
        node("sort-popover", { kind: "div" }, [], [
          node("opt-default", { kind: "clickable", text: "Featured", ...(!sorted ? { [stateAttr]: true } : {}) }, ["click"]),
          node("opt-newest", { kind: "clickable", text: "Newest", ...(sorted ? { [stateAttr]: true } : {}) }, ["click"])
        ]),
        node("catalog", { kind: "list", text: "Catalog" }, ["read_list"])
      ]);

    const outcome = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: sortAndExtractGoal(`goal.clickable-view-state-${stateAttr}`, "Newest"),
      options: SYMBOLIC_OPTS,
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.targetRef === "opt-newest") sorted = true;
        if (req.action === "read_list") {
          return { ok: true, view: currentView(), data: { rows: [{ title: "Item C" }], coverage: { more: false } } };
        }
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });

    assert.equal(outcome.status, "achieved");
    assert.deepEqual(events, ["click:opt-newest", "read_list:catalog"]);
  }
});

test("choose-link-sort-option and choose-clickable-sort-option do NOT fire when selected or current is true", async () => {
  const { core, kb } = await loadKb();

  const cases: readonly {
    readonly name: string;
    readonly kind: "link" | "clickable";
    readonly stateAttr: "selected" | "current";
  }[] = [
    { name: "link-selected", kind: "link", stateAttr: "selected" },
    { name: "link-current", kind: "link", stateAttr: "current" },
    { name: "clickable-selected", kind: "clickable", stateAttr: "selected" },
    { name: "clickable-current", kind: "clickable", stateAttr: "current" }
  ];

  for (const tc of cases) {
    const events: string[] = [];
    const currentView = () =>
      view([
        node("sort-popover", { kind: "div" }, [], [
          node("opt-match", { kind: tc.kind, text: "Lowest price", [tc.stateAttr]: true }, ["click"]),
          node("opt-other", { kind: tc.kind, text: "Highest price" }, ["click"])
        ]),
        node("catalog", { kind: "list", text: "Catalog" }, ["read_list"])
      ]);

    await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: sortOnlyGoal(`goal.guard-${tc.name}`, "Lowest price"),
      options: SYMBOLIC_OPTS,
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });

    const clicks = events.filter((e) => e.startsWith("click:"));
    assert.deepEqual(
      clicks,
      [],
      `Expected no click when ${tc.kind} sort option has ${tc.stateAttr}=true, got ${JSON.stringify(clicks)}`
    );
  }
});

test("choose-link-sort-option and choose-clickable-sort-option do NOT fire on items inside an extractable record", async () => {
  const { core, kb } = await loadKb();

  for (const kind of ["link", "clickable"] as const) {
    const events: string[] = [];
    const currentView = () =>
      view([
        node("catalog", { kind: "list", text: "Catalog" }, ["read_list"], [
          node("row-1", { kind: "listitem" }, [], [
            node("row-1-match", { kind, text: "Lowest price" }, ["click"]),
            node("row-1-meta", { kind: "span", text: "$10" })
          ]),
          node("row-2", { kind: "listitem" }, [], [
            node("row-2-link", { kind, text: "Standard tier" }, ["click"]),
            node("row-2-meta", { kind: "span", text: "$20" })
          ]),
          node("row-3", { kind: "listitem" }, [], [
            node("row-3-link", { kind, text: "Premium tier" }, ["click"]),
            node("row-3-meta", { kind: "span", text: "$30" })
          ])
        ])
      ]);

    await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: sortOnlyGoal(`goal.record-guard-${kind}`, "Lowest price"),
      options: SYMBOLIC_OPTS,
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });

    const clicks = events.filter((e) => e.startsWith("click:"));
    assert.deepEqual(
      clicks,
      [],
      `Expected ${kind} inside extractable record not to be clicked as a sort option, got ${JSON.stringify(clicks)}`
    );
  }
});
