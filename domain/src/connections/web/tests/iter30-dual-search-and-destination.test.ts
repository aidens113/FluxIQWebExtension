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
import { WEB_L2_SEARCH_FIELD_LEXICON } from "../lexicon-search-fields";
import {
  WEB_L2_SEARCH_FIELD_FACT_RULES,
  WEB_L2_SEARCH_TRANSITION_RULES,
  WEB_L2_SORT_FILTER_RULES
} from "../rules";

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
  }) => {
    derivedFacts: readonly {
      predicate: string;
      args: readonly { kind: string; nodeId?: string; value?: unknown }[];
    }[];
  };
};

function deriveRefs(inferApi: InferApi, kb: unknown, currentView: EnvironmentView, predicate: string): string[] {
  const wm = inferApi.ingestEnvironmentView({
    environment: webEnvironment,
    view: currentView,
    lexicon: (kb as { lexicon: readonly unknown[] }).lexicon,
    groundText: inferApi.groundAttributeText
  });
  const inferred = inferApi.runStratifiedInference({ kb, workingMemory: wm });
  return inferred.derivedFacts
    .filter((fact) => fact.predicate === predicate)
    .map((fact) => wm.resolveRef(String(fact.args[0]?.nodeId ?? fact.args[0]?.value ?? "")) ?? "")
    .filter((ref) => ref.length > 0)
    .sort();
}

function searchGoal(id: string, query: string): GoalSpec {
  return {
    id,
    kind: "achieve_facts",
    inputBindings: { searchQuery: query },
    facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: "search_results" }] } }]
  };
}

test("iter30 splits keep unique IDs, observability gate clean, strict K3 clauses, and strict KB verifier green", async () => {
  assert.ok(WEB_L2_SORT_FILTER_RULES.length > 0);
  assert.ok(WEB_L2_SEARCH_TRANSITION_RULES.length > 0);
  assert.ok(WEB_L2_SEARCH_FIELD_FACT_RULES.length > 0);

  const searchIds = new Set(WEB_L2_SEARCH_TRANSITION_RULES.map((rule) => rule.id));
  const sortFilterIds = new Set(WEB_L2_SORT_FILTER_RULES.map((rule) => rule.id));
  for (const id of sortFilterIds) {
    assert.equal(searchIds.has(id), false, `Moved sort/filter rule '${id}' must not remain in search-transition-rules.ts`);
  }

  const lexIds = new Set(WEB_L2_LEXICON.map((entry) => entry.id));
  assert.equal(lexIds.size, WEB_L2_LEXICON.length, "WEB_L2_LEXICON must not contain duplicate IDs");
  for (const entry of WEB_L2_SEARCH_FIELD_LEXICON) {
    assert.equal(lexIds.has(entry.id), true, `WEB_L2_LEXICON must include split entry '${entry.id}'`);
  }
  assert.equal(lexIds.has("web.lex.location-field"), true);
  assert.equal(lexIds.has("web.lex.destination-query-field"), true);

  const gate = filterRulesByObservabilityGate(WEB_L2_RULES, webEnvironment);
  assert.equal(
    gate.report.rejectedRuleCount,
    0,
    `Expected 0 observability rejections, got: ${JSON.stringify(gate.report.rejections)}`
  );
  assert.equal(gate.acceptedRules.length, WEB_L2_RULES.length);

  const ruleIds = WEB_L2_RULES.map((rule) => rule.id);
  assert.equal(new Set(ruleIds).size, ruleIds.length, "WEB_L2_RULES must not contain duplicate rule IDs");

  const k3CheckedRules = [
    ...WEB_L2_SEARCH_FIELD_FACT_RULES,
    ...WEB_L2_SEARCH_TRANSITION_RULES,
    ...WEB_L2_SORT_FILTER_RULES
  ];
  for (const rule of k3CheckedRules) {
    for (const clause of rule.when) {
      assert.notEqual(clause.expectedTruth, "false", `Rule ${rule.id} must use K3 expectedTruth "unknown"`);
    }
  }

  const { core, pack } = await loadKb();
  const verification = core.verifyKnowledgeBase([core.FLUXIQ_GLOBAL_MODEL_V1, pack], webEnvironment, {
    rejectShadowedRules: true
  });
  assert.equal(verification.ok, true, `Expected 0 verification errors, got: ${JSON.stringify(verification.issues)}`);
  assert.equal(verification.issues.filter((issue) => issue.severity === "error").length, 0);
});

test("iter30 classifies location_field vs destination_query_field without false location matches", async () => {
  const { core, kb } = await loadKb();
  const inferApi = core as unknown as InferApi;

  const testView = view([
    node("loc-1", { kind: "field[search]", name: "Location" }, ["type"]),
    node("loc-2", { kind: "field[search]", name: "Google Location Search" }, ["type"]),
    node("loc-3", { kind: "field[search]", placeholder: "City, state" }, ["type"]),
    node("loc-4", { kind: "field[search]", placeholder: "ZIP code" }, ["type"]),
    node("loc-5", { kind: "field[search]", placeholder: "Postal code" }, ["type"]),
    node("loc-6", { kind: "field[search]", placeholder: "Near me" }, ["type"]),
    node("loc-7", { kind: "field[search]", placeholder: "Enter city" }, ["type"]),
    node("loc-8", { kind: "field[search]", placeholder: "City, state, or zip" }, ["type"]),
    node("q-1", { kind: "field[search]", name: "Search Term Input" }, ["type"]),
    node("q-2", { kind: "field[search]", placeholder: "Job title" }, ["type"]),
    node("q-3", { kind: "field[search]", placeholder: "Keyword" }, ["type"]),
    node("q-4", { kind: "field[search]", placeholder: "Search for properties" }, ["type"]),
    node("q-5", { kind: "field[search]", placeholder: "Search by location or property" }, ["type"]),
    node("q-6", { kind: "field[search]", placeholder: "Destination" }, ["type"]),
    node("q-7", { kind: "field[search]", placeholder: "City, neighborhood, or zip" }, ["type"]),
    node("dest-1", { kind: "field", name: "Enter destination" }, ["type"]),
    node("dest-2", { kind: "field", placeholder: "Where are you going?" }, ["type"]),
    node("dest-3", { kind: "combobox", placeholder: "What are you looking for?" }, ["type"]),
    node("dest-4", { kind: "combobox", placeholder: "Search by location or property" }, ["type"]),
    node("dest-5", { kind: "field", placeholder: "City, neighborhood, or zip" }, ["type"]),
    node("dest-6", { kind: "field", placeholder: "Job title, keywords, or company" }, ["type"])
  ]);

  assert.deepEqual(
    deriveRefs(inferApi, kb, testView, "web_location_search_field"),
    ["loc-1", "loc-2", "loc-3", "loc-4", "loc-5", "loc-6", "loc-7", "loc-8"]
  );
  assert.deepEqual(
    deriveRefs(inferApi, kb, testView, "web_destination_query_field"),
    ["dest-1", "dest-2", "dest-3", "dest-4", "dest-5", "dest-6"]
  );
  assert.deepEqual(
    deriveRefs(inferApi, kb, testView, "web_non_location_search_field"),
    ["q-1", "q-2", "q-3", "q-4", "q-5", "q-6", "q-7"]
  );
});

test("iter30 dual search boxes prefer non-location Search Term Input over Google Location Search in either DOM order", async () => {
  const { core, kb } = await loadKb();

  for (const locationFirst of [false, true] as const) {
    let queryVal = "";
    let locVal = "";
    let searched = false;
    const events: string[] = [];

    const buildView = () => {
      const termNode = node(
        "search-term",
        { kind: "field[search]", name: "Search Term Input", placeholder: "Job title, skills, or company", value: queryVal },
        ["click", "type", "clear", "keypress"]
      );
      const locNode = node(
        "google-loc",
        { kind: "field[search]", name: "Google Location Search", placeholder: "Location", value: locVal },
        ["click", "type", "clear", "keypress"]
      );
      return view(
        [
          ...(locationFirst ? [locNode, termNode] : [termNode, locNode]),
          node("search-btn", { kind: "button", text: "Search" }, ["click"])
        ],
        searched ? { url: "https://jobs.example/search?q=TypeScript" } : { url: "https://jobs.example/" }
      );
    };

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: searchGoal(`g.iter30-dual-${String(locationFirst)}`, "TypeScript"),
      options: SYMBOLIC_OPTS,
      getView: buildView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.action === "type" && req.targetRef === "search-term") {
          queryVal = String(req.params.text ?? "");
          searched = true;
        }
        if (req.action === "type" && req.targetRef === "google-loc") {
          locVal = String(req.params.text ?? "");
        }
        return { ok: true, view: buildView() };
      },
      verifyOffline
    });

    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["type:search-term"]);
    assert.equal(out.proofTrees[0]?.winner?.ruleId, "web.trans.type-search-query");
  }

  // SPA step 2: when typing does not submit immediately, clicks Search submit button instead of overwriting location box
  {
    let queryVal = "";
    let searched = false;
    const events: string[] = [];
    const buildView = () =>
      view(
        [
          node("google-loc", { kind: "field[search]", name: "Google Location Search", value: "" }, ["click", "type", "keypress"]),
          node("search-term", { kind: "field[search]", name: "Search Term Input", value: queryVal }, ["click", "type", "keypress"]),
          node("search-btn", { kind: "button", text: "Search" }, ["click"])
        ],
        searched ? { url: "https://jobs.example/search?q=staff+engineer" } : { url: "https://jobs.example/" }
      );

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: searchGoal("g.iter30-dual-spa-submit", "staff engineer"),
      options: SYMBOLIC_OPTS,
      getView: buildView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.action === "type" && req.targetRef === "search-term") queryVal = String(req.params.text ?? "");
        if (req.action === "click" && req.targetRef === "search-btn") searched = true;
        return { ok: true, view: buildView() };
      },
      verifyOffline
    });

    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["type:search-term", "click:search-btn"]);
  }

  // Mixed box kinds: plain field "Job title" + field[search] "City, state" prefers "Job title"
  {
    let jobVal = "";
    let searched = false;
    const events: string[] = [];
    const buildView = () =>
      view(
        [
          node("loc-box", { kind: "field[search]", placeholder: "City, state", value: "" }, ["click", "type", "keypress"]),
          node("job-box", { kind: "field", placeholder: "Job title", value: jobVal }, ["click", "type", "keypress"]),
          node("search-btn", { kind: "button", text: "Search" }, ["click"])
        ],
        searched ? { url: "https://jobs.example/search?q=designer" } : { url: "https://jobs.example/" }
      );

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: searchGoal("g.iter30-mixed-dual", "designer"),
      options: SYMBOLIC_OPTS,
      getView: buildView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.action === "type" && req.targetRef === "job-box") {
          jobVal = String(req.params.text ?? "");
          searched = true;
        }
        return { ok: true, view: buildView() };
      },
      verifyOffline
    });

    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["type:job-box"]);
    assert.equal(out.proofTrees[0]?.winner?.ruleId, "web.trans.type-destination-query-field");
  }
});

test("iter30 destination-shaped homepage types into Enter destination instead of clicking Search", async () => {
  const { core, kb } = await loadKb();

  // Case A: kind="field" label="Enter destination" + button "Search"
  {
    let destVal = "";
    let searched = false;
    const events: string[] = [];
    const buildView = () =>
      view(
        [
          node("dest-input", { kind: "field", name: "Enter destination", placeholder: "Where are you going?", value: destVal }, [
            "click",
            "type",
            "clear",
            "keypress"
          ]),
          node("search-btn", { kind: "button", text: "Search" }, ["click"])
        ],
        searched ? { url: "https://stays.example/search?q=Amsterdam" } : { url: "https://stays.example/" }
      );

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: searchGoal("g.iter30-dest-field", "Amsterdam"),
      options: SYMBOLIC_OPTS,
      getView: buildView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.action === "type" && req.targetRef === "dest-input") destVal = String(req.params.text ?? "");
        if (req.action === "click" && req.targetRef === "search-btn") searched = true;
        return { ok: true, view: buildView() };
      },
      verifyOffline
    });

    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["type:dest-input", "click:search-btn"]);
    assert.equal(out.proofTrees[0]?.winner?.ruleId, "web.trans.type-destination-query-field");
    assert.equal(out.proofTrees[1]?.winner?.ruleId, "web.trans.click-search-submit-after-entry");
  }

  // Case B: kind="combobox" name="Enter destination" beside secondary combobox "Guests" + button "Search"
  {
    let destVal = "";
    let searched = false;
    const events: string[] = [];
    const buildView = () =>
      view(
        [
          node("guests-cb", { kind: "combobox", name: "Guests", value: "2 adults" }, ["click", "type", "keypress"]),
          node("dest-cb", { kind: "combobox", name: "Enter destination", value: destVal }, ["click", "type", "keypress"]),
          node("search-btn", { kind: "button", text: "Search" }, ["click"])
        ],
        searched ? { url: "https://stays.example/search?q=Lisbon" } : { url: "https://stays.example/" }
      );

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: searchGoal("g.iter30-dest-combobox", "Lisbon"),
      options: SYMBOLIC_OPTS,
      getView: buildView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.action === "type" && req.targetRef === "dest-cb") destVal = String(req.params.text ?? "");
        if (req.action === "click" && req.targetRef === "search-btn") searched = true;
        return { ok: true, view: buildView() };
      },
      verifyOffline
    });

    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["type:dest-cb", "click:search-btn"]);
    assert.equal(out.proofTrees[0]?.winner?.ruleId, "web.trans.type-destination-query-combobox");
  }

  // Case C: No search field and no destination field -> open-search-trigger-button STILL fires
  {
    let modalOpen = false;
    let queryVal = "";
    let searched = false;
    const events: string[] = [];
    const buildView = () =>
      view(
        modalOpen
          ? [
              node("modal-search", { kind: "field[search]", name: "Search", value: queryVal }, ["click", "type", "keypress"])
            ]
          : [node("open-btn", { kind: "button", text: "Search" }, ["click"])],
        searched ? { url: "https://docs.example/search?q=hooks" } : { url: "https://docs.example/" }
      );

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: searchGoal("g.iter30-trigger-preserved", "hooks"),
      options: SYMBOLIC_OPTS,
      getView: buildView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.action === "click" && req.targetRef === "open-btn") modalOpen = true;
        if (req.action === "type" && req.targetRef === "modal-search") {
          queryVal = String(req.params.text ?? "");
          searched = true;
        }
        return { ok: true, view: buildView() };
      },
      verifyOffline
    });

    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["click:open-btn", "type:modal-search"]);
    assert.equal(out.proofTrees[0]?.winner?.ruleId, "web.trans.open-search-trigger-button");
  }
});

test("iter30 single-box location search and combined location/property search still type cleanly", async () => {
  const { core, kb } = await loadKb();

  // Single-box location search site -> fallback rule types into the only search input
  {
    let val = "";
    let searched = false;
    const events: string[] = [];
    const buildView = () =>
      view(
        [
          node("only-loc", { kind: "field[search]", placeholder: "Enter city, state, or zip", value: val }, [
            "click",
            "type",
            "clear",
            "keypress"
          ]),
          node("search-btn", { kind: "button", text: "Search" }, ["click"])
        ],
        searched ? { url: "https://local.example/search?q=Austin" } : { url: "https://local.example/" }
      );

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: searchGoal("g.iter30-single-location", "Austin"),
      options: SYMBOLIC_OPTS,
      getView: buildView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.action === "type" && req.targetRef === "only-loc") {
          val = String(req.params.text ?? "");
          searched = true;
        }
        return { ok: true, view: buildView() };
      },
      verifyOffline
    });

    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["type:only-loc"]);
    assert.equal(out.proofTrees[0]?.winner?.ruleId, "web.trans.type-search-query-location-fallback");
  }

  // Combined "Search by location or property" -> primary type-search-query (NOT location fallback)
  {
    let val = "";
    let searched = false;
    const events: string[] = [];
    const buildView = () =>
      view(
        [
          node("combo-search", { kind: "field[search]", placeholder: "Search by location or property", value: val }, [
            "click",
            "type",
            "clear",
            "keypress"
          ]),
          node("search-btn", { kind: "button", text: "Search" }, ["click"])
        ],
        searched ? { url: "https://stays.example/search?q=Kyoto" } : { url: "https://stays.example/" }
      );

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: searchGoal("g.iter30-combined-location-property", "Kyoto"),
      options: SYMBOLIC_OPTS,
      getView: buildView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.action === "type" && req.targetRef === "combo-search") {
          val = String(req.params.text ?? "");
          searched = true;
        }
        return { ok: true, view: buildView() };
      },
      verifyOffline
    });

    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["type:combo-search"]);
    assert.equal(out.proofTrees[0]?.winner?.ruleId, "web.trans.type-search-query");
  }
});
