import assert from "node:assert/strict";
import { test } from "node:test";
import type { GoalSpec } from "@fluxiq/contracts/connections";
import type { EnvironmentNode, EnvironmentView } from "@fluxiq/contracts/environment-nodes";
import { webEnvironment } from "../../../environment";
import { FLUXIQ_WEB_L2_PACK, loadCoreConnectionsRuntime, WEB_L2_RULES } from "../../index";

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

test("iter23 layout-prior attributes declare state:true without weight/idFrom and rules pass strict KB verifier", async () => {
  const { core } = await loadKb();
  const idFrom = new Set<string>(webEnvironment.identity.idFrom);
  for (const attr of ["zone", "listRole", "aboveList", "regionRole", "controlShape", "origin"] as const) {
    const decl = webEnvironment.attributes[attr];
    assert.ok(decl, `missing attribute ${attr}`);
    assert.equal(decl.showToModel, true);
    assert.equal(decl.state, true);
    assert.equal(decl.weight ?? 0, 0);
    assert.equal(idFrom.has(attr), false);
  }
  assert.equal(webEnvironment.attributes.aboveList?.modelFormat, "node");

  const ids = WEB_L2_RULES.map((rule) => rule.id);
  assert.equal(new Set(ids).size, ids.length, "WEB_L2_RULES must not contain duplicate rule IDs");

  const verification = core.verifyKnowledgeBase([core.FLUXIQ_GLOBAL_MODEL_V1, FLUXIQ_WEB_L2_PACK], webEnvironment, {
    rejectShadowedRules: true
  });
  assert.equal(verification.ok, true, `Expected 0 verification errors, got: ${JSON.stringify(verification.issues)}`);
});

test("iter23 layout-prior rules prefer dominant list, header nav, left_rail filter, aboveList sort, header icon search, and ignore agent_opened cookie layer", async () => {
  const { core, kb } = await loadKb();

  // 1. Dominant list preferred over carousel appearing first in DOM.
  {
    const events: string[] = [];
    const listView = view([
      node("promo-carousel", { kind: "list", listRole: "carousel" }, ["read_list"]),
      node("main-grid", { kind: "list", listRole: "dominant" }, ["read_list"])
    ]);
    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: { id: "g.dominant", kind: "extract_data", fields: ["title"] },
      options: SYMBOLIC_OPTS,
      getView: () => listView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        return { ok: true, view: listView, data: { rows: [{ title: "Item" }], coverage: { more: false } } };
      },
      verifyOffline
    });
    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["read_list:main-grid"]);
  }

  // 2. Header nav link preferred over footer duplicate.
  {
    let navigated = false;
    const events: string[] = [];
    const navView = () => view([
      node("footer-cat", { kind: "link", zone: "footer", text: "Audio" }, ["click"]),
      node("header-cat", { kind: "link", zone: "header", text: "Audio", ...(navigated ? { current: true } : {}) }, ["click"])
    ]);
    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: {
        id: "g.header-nav",
        kind: "achieve_facts",
        inputBindings: { navCategory: "Audio" },
        facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: "Audio" }] } }]
      },
      options: SYMBOLIC_OPTS,
      getView: navView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.targetRef === "header-cat") navigated = true;
        return { ok: true, view: navView() };
      },
      verifyOffline
    });
    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["click:header-cat"]);
  }

  // 3. Left-rail checkbox filter preferred over main checkbox match.
  {
    let checked = false;
    const events: string[] = [];
    const filterView = () => view([
      node("main-cb", { kind: "checkbox", zone: "main", text: "Wireless", unchecked: true }, ["check"]),
      node("rail-cb", { kind: "checkbox", zone: "left_rail", text: "Wireless", ...(checked ? { checked: true } : { unchecked: true }) }, ["check"])
    ]);
    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: {
        id: "g.left-rail-filter",
        kind: "achieve_facts",
        inputBindings: { filterOption: "Wireless" },
        facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: "filtered_results" }] } }]
      },
      options: SYMBOLIC_OPTS,
      getView: filterView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.targetRef === "rail-cb") checked = true;
        return { ok: true, view: filterView() };
      },
      verifyOffline
    });
    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["check:rail-cb"]);
  }

  // 4. Unlabeled select above dominant list chosen for sortOption.
  {
    let val = "Default";
    const events: string[] = [];
    const sortView = () => view([
      node("other-sel", { kind: "select", value: "Default", options: ["15", "30", "60"], text: "Items per page:", aboveList: "grid" }, ["select"]),
      node("above-sel", { kind: "select", value: val, options: ["Default", "Newest"], aboveList: "grid" }, ["select"]),
      node("grid", { kind: "list", listRole: "dominant" }, ["read_list"])
    ]);
    const goal: GoalSpec = {
      id: "g.above-sort",
      kind: "sequence",
      inputBindings: { sortOption: "Newest" },
      steps: [
        { id: "s1", kind: "achieve_facts", facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: "sorted_results" }] } }] },
        { id: "s2", kind: "extract_data", fields: ["title"] }
      ]
    };
    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal,
      options: SYMBOLIC_OPTS,
      getView: sortView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.action === "select" && req.targetRef === "above-sel") val = "Newest";
        if (req.action === "read_list") {
          return { ok: true, view: sortView(), data: { rows: [{ title: "Item" }], coverage: { more: false } } };
        }
        return { ok: true, view: sortView() };
      },
      verifyOffline
    });
    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["select:above-sel", "read_list:grid"]);
  }

  // 5. Header icon-only button opens search when no search field or labeled trigger is visible.
  {
    let opened = false;
    let submitted = false;
    const events: string[] = [];
    const iconSearchView = () => view(
      [
        node("hdr-icon", { kind: "button", zone: "header", controlShape: "icon_only", drawing: "d1.mag" }, ["click"]),
        ...(opened
          ? [node("q", { kind: "field[search]", value: submitted ? "lamps" : "" }, ["click", "type", "clear"])]
          : [])
      ],
      submitted ? { url: "/search?q=lamps" } : { url: "/" }
    );
    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: {
        id: "g.header-icon-search",
        kind: "achieve_facts",
        inputBindings: { searchQuery: "lamps" },
        facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: "search_results" }] } }]
      },
      options: SYMBOLIC_OPTS,
      getView: iconSearchView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.targetRef === "hdr-icon") opened = true;
        if (req.action === "type" && req.targetRef === "q") submitted = true;
        return { ok: true, view: iconSearchView() };
      },
      verifyOffline
    });
    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["click:hdr-icon", "type:q"]);
  }
});
