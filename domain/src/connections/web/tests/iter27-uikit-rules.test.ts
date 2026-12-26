import assert from "node:assert/strict";
import { test } from "node:test";
import type { GoalSpec, KnowledgePack } from "@fluxiq/contracts/connections";
import type { EnvironmentNode, EnvironmentView } from "@fluxiq/contracts/environment-nodes";
import { webEnvironment } from "../../../environment";
import { buildWebL2Pack, filterRulesByObservabilityGate, loadCoreConnectionsRuntime, WEB_L2_RULES } from "../../index";
import { WEB_L2_UIKIT_PRIOR_RULES } from "../rules";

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

function buildCombinedPack(): KnowledgePack {
  return buildWebL2Pack();
}

async function loadKb() {
  const core = await loadCoreConnectionsRuntime();
  const combinedPack = buildCombinedPack();
  const kb = core.compileKnowledgeBase([core.FLUXIQ_GLOBAL_MODEL_V1, combinedPack], webEnvironment);
  return { core, kb, combinedPack };
}

function verifyOffline(recordings: readonly unknown[]) {
  return Promise.resolve({
    ok: recordings.length > 0,
    checkedSteps: recordings.length,
    summary: `Offline verified ${String(recordings.length)} step(s).`
  });
}

test("iter27 uikit-prior rules pass observability gate, avoid duplicates, use strict K3, and pass strict KB verifier", async () => {
  const gate = filterRulesByObservabilityGate(WEB_L2_UIKIT_PRIOR_RULES, webEnvironment);
  assert.equal(
    gate.report.rejectedRuleCount,
    0,
    `Expected 0 observability rejections, got: ${JSON.stringify(gate.report.rejections)}`
  );
  assert.equal(gate.acceptedRules.length, WEB_L2_UIKIT_PRIOR_RULES.length);

  const combinedIds = WEB_L2_RULES.map((rule) => rule.id);
  const combinedIdSet = new Set(combinedIds);
  assert.equal(combinedIdSet.size, combinedIds.length, "Combined WEB_L2_RULES must not contain duplicate rule IDs");
  for (const rule of WEB_L2_UIKIT_PRIOR_RULES) {
    assert.equal(combinedIdSet.has(rule.id), true, `WEB_L2_RULES must include UI-kit prior rule ${rule.id}`);
  }

  for (const rule of WEB_L2_UIKIT_PRIOR_RULES) {
    for (const clause of rule.when) {
      assert.notEqual(
        clause.expectedTruth,
        "false",
        `Rule ${rule.id} must use K3 expectedTruth "unknown" instead of "false"`
      );
    }
  }

  const { core, combinedPack } = await loadKb();
  const verification = core.verifyKnowledgeBase([core.FLUXIQ_GLOBAL_MODEL_V1, combinedPack], webEnvironment, {
    rejectShadowedRules: true
  });
  assert.equal(verification.ok, true, `Expected 0 verification errors, got: ${JSON.stringify(verification.issues)}`);
  assert.equal(verification.issues.filter((issue) => issue.severity === "error").length, 0);
});

test("iter27 portal listbox sort opens closed trigger above dominant list and selects option inside agent-opened overlay", async () => {
  const { core, kb } = await loadKb();
  let open = false;
  let selected = "";
  const events: string[] = [];

  const currentView = () => view([
    node(
      "sort-btn",
      {
        kind: "button",
        name: "Order",
        text: selected || "Featured",
        aboveList: "catalog",
        ...(open ? { open: true } : { closed: true })
      },
      ["click"]
    ),
    node("catalog", { kind: "list", listRole: "dominant" }, ["read_list"]),
    ...(open
      ? [
          node("portal-lb", { kind: "listbox", zone: "overlay", origin: "agent_opened", name: "Sort options" }, [], [
            node("opt-newest", { kind: "option", text: "Newest", ...(selected === "Newest" ? { selected: true } : {}) }, ["click"]),
            node("opt-low", { kind: "option", text: "Price: low to high", ...(selected === "Price: low to high" ? { selected: true } : {}) }, ["click"])
          ])
        ]
      : [])
  ]);

  const goal: GoalSpec = {
    id: "g.uikit-portal-sort",
    kind: "achieve_facts",
    inputBindings: { sortOption: "Newest" },
    facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: "sorted_results" }] } }]
  };

  const out = await core.runSymbolicFluxNode({
    environment: webEnvironment,
    kb,
    goal,
    options: SYMBOLIC_OPTS,
    getView: currentView,
    dispatch: async (req) => {
      events.push(`${req.action}:${req.targetRef ?? ""}`);
      if (req.targetRef === "sort-btn") {
        open = true;
      }
      if (req.targetRef === "opt-newest") {
        selected = "Newest";
        open = false;
      }
      return { ok: true, view: currentView() };
    },
    verifyOffline
  });

  assert.equal(out.status, "achieved");
  assert.deepEqual(events, ["click:sort-btn", "click:opt-newest"]);
});

test("iter27 filter disclosure expands closed filter button and checks matching checkbox in facet region", async () => {
  const { core, kb } = await loadKb();
  let expanded = false;
  let checked = false;
  const events: string[] = [];

  const currentView = () => view([
    node(
      "filters-btn",
      {
        kind: "button",
        text: "Filters",
        ...(expanded ? { open: true } : { closed: true })
      },
      ["click"]
    ),
    ...(expanded
      ? [
          node("facet-region", { kind: "region", name: "Filters" }, [], [
            node("cb-stock", { kind: "checkbox", text: "In stock", ...(checked ? { checked: true } : { unchecked: true }) }, ["check"]),
            node("cb-sale", { kind: "checkbox", text: "On sale", unchecked: true }, ["check"])
          ])
        ]
      : [])
  ]);

  const goal: GoalSpec = {
    id: "g.uikit-filter-disclosure",
    kind: "achieve_facts",
    inputBindings: { filterOption: "In stock" },
    facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: "filtered_results" }] } }]
  };

  const out = await core.runSymbolicFluxNode({
    environment: webEnvironment,
    kb,
    goal,
    options: SYMBOLIC_OPTS,
    getView: currentView,
    dispatch: async (req) => {
      events.push(`${req.action}:${req.targetRef ?? ""}:${String(req.params.checked ?? "")}`);
      if (req.targetRef === "filters-btn") {
        expanded = true;
      }
      if (req.targetRef === "cb-stock") {
        checked = true;
      }
      return { ok: true, view: currentView() };
    },
    verifyOffline
  });

  assert.equal(out.status, "achieved");
  assert.deepEqual(events, ["click:filters-btn:", "check:cb-stock:true"]);
});

test("iter27 blocking modal close icon dismisses dialog nested at depth 2 before advancing pager", async () => {
  const { core, kb } = await loadKb();
  let modalOpen = true;
  let page = 1;
  const events: string[] = [];

  const currentView = () => view([
    ...(modalOpen
      ? [
          node("promo-modal", { kind: "dialog", modal: true, layer: "dialog" }, [], [
            node("modal-header", { kind: "region", name: "Header" }, [], [
              node("modal-close-btn", { kind: "button", iconMeaning: "close", name: "Dismiss promo" }, ["click"])
            ])
          ])
        ]
      : []),
    node("pager", { kind: "region", regionRole: "pager" }, [], [
      node("pager-next", { kind: "link", iconMeaning: "chevron_next", name: "Next page" }, ["click"])
    ]),
    ...(page === 1
      ? [node("results-list", { kind: "list", listRole: "dominant" }, ["read_list"])]
      : [])
  ]);

  const out = await core.runSymbolicFluxNode({
    environment: webEnvironment,
    kb,
    goal: { id: "g.uikit-modal-and-pager", kind: "extract_data", fields: ["title"] },
    options: SYMBOLIC_OPTS,
    getView: currentView,
    dispatch: async (req) => {
      events.push(`${req.action}:${req.targetRef ?? ""}`);
      if (req.targetRef === "modal-close-btn") {
        modalOpen = false;
      }
      if (req.targetRef === "pager-next") {
        page = 2;
      }
      if (req.action === "read_list") {
        return { ok: true, view: currentView(), data: { rows: [{ title: "Item" }], coverage: { more: false } } };
      }
      return { ok: true, view: currentView() };
    },
    verifyOffline
  });

  assert.equal(out.status, "achieved");
  assert.equal(events[0], "click:modal-close-btn");
  assert.equal(events.includes("read_list:results-list"), true);
});
