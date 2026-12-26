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
import { WEB_L2_OVERLAY_TRANSITION_RULES, WEB_L2_TRANSITION_RULES } from "../rules";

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

test("iter29 overlay split keeps unique IDs, observability gate clean, strict K3 clauses, and strict KB verifier green", async () => {
  assert.equal(WEB_L2_OVERLAY_TRANSITION_RULES.length, 12);
  const overlayIds = new Set(WEB_L2_OVERLAY_TRANSITION_RULES.map((rule) => rule.id));
  const coreTransitionIds = new Set(WEB_L2_TRANSITION_RULES.map((rule) => rule.id));
  for (const id of overlayIds) {
    assert.equal(coreTransitionIds.has(id), false, `Extracted rule '${id}' must not remain in transition-rules.ts`);
  }

  const gate = filterRulesByObservabilityGate(WEB_L2_RULES, webEnvironment);
  assert.equal(
    gate.report.rejectedRuleCount,
    0,
    `Expected 0 observability rejections, got: ${JSON.stringify(gate.report.rejections)}`
  );
  assert.equal(gate.acceptedRules.length, WEB_L2_RULES.length);

  const ids = WEB_L2_RULES.map((rule) => rule.id);
  assert.equal(new Set(ids).size, ids.length, "WEB_L2_RULES must not contain duplicate rule IDs");

  const k3CheckedRules = [
    ...WEB_L2_OVERLAY_TRANSITION_RULES,
    ...WEB_L2_RULES.filter(
      (rule) => rule.id === "web.trans.type-search-query" || rule.id === "web.trans.submit-search-enter-fallback"
    )
  ];
  assert.equal(k3CheckedRules.length, 14);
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

test("iter29 uncovered field[search] fires type-search-query on step 1 beside non-modal alertdialog/layer (covers: 1..4)", async () => {
  const { core, kb } = await loadKb();
  const inferApi = core as unknown as InferApi;

  const searchGoal: GoalSpec = {
    id: "g.iter29-search",
    kind: "achieve_facts",
    inputBindings: { searchQuery: "wireless noise cancelling headphones" },
    facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: "search_results" }] } }]
  };

  // Case A: Floating non-modal alertdialog/layer covering 4 decorative nodes with NO dismiss button
  {
    let searched = false;
    let query = "";
    const events: string[] = [];
    const buildView = () =>
      view(
        [
          node("0:6", { kind: "field[search]", role: "searchbox", zone: "header", text: "Search store", value: query }, [
            "click",
            "type",
            "clear",
            "keypress"
          ]),
          node("0:389", { kind: "layer", layer: "layer", covers: 4 }, [], [
            node("0:201", { kind: "alertdialog", role: "alertdialog", layer: "dialog", zone: "overlay", name: "International Shopping Transition Alert" }, [], [
              node("0:196", { kind: "p", text: "Showing items that ship internationally." }),
              node("0:200", { kind: "clickable", zone: "overlay", text: "Change Address" }, ["click"])
            ])
          ]),
          node("0:390", { kind: "layer", layer: "layer", covers: 1 }, [], [
            node("0:57", { kind: "region", role: "region", zone: "overlay", text: "Video Player" }, [], [
              node("0:56", { kind: "button", zone: "overlay", text: "Pause video" }, ["click"])
            ])
          ])
        ],
        searched ? { url: "https://shop.example/s?k=wireless+noise+cancelling+headphones" } : { url: "https://shop.example/" }
      );

    const wm = inferApi.ingestEnvironmentView({
      environment: webEnvironment,
      view: buildView(),
      lexicon: kb.lexicon,
      groundText: inferApi.groundAttributeText
    });
    const inferred = inferApi.runStratifiedInference({ kb, workingMemory: wm });
    assert.equal(
      inferred.derivedFacts.some((fact) => fact.predicate === "view_overlay_active"),
      false,
      "Non-modal alertdialog/layer without dismiss or consent controls must not activate view_overlay_active"
    );

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: searchGoal,
      options: SYMBOLIC_OPTS,
      getView: buildView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.action === "type" && req.targetRef === "0:6") {
          query = String(req.params.text ?? "");
          searched = true;
        }
        return { ok: true, view: buildView() };
      },
      verifyOffline
    });

    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["type:0:6"]);
    assert.equal(out.proofTrees[0]?.winner?.ruleId, "web.trans.type-search-query");
  }

  // Case B: Floating non-modal alertdialog/layer (covers: 4) WITH a clickable Dismiss span (live homepage pattern)
  // -> type-search-query STILL fires on step 1 for search goals, while dismiss_overlay goals still click Dismiss
  {
    let searched = false;
    let query = "";
    const events: string[] = [];
    const buildView = () =>
      view(
        [
          node("0:6", { kind: "field[search]", role: "searchbox", zone: "header", text: "Search store", value: query }, [
            "click",
            "type",
            "clear",
            "keypress"
          ]),
          node("0:389", { kind: "layer", layer: "layer", covers: 4 }, [], [
            node("0:201", { kind: "alertdialog", role: "alertdialog", layer: "dialog", zone: "overlay", name: "International Shopping Transition Alert" }, [], [
              node("0:196", { kind: "p", text: "Showing items that ship internationally." }),
              node("0:198", { kind: "clickable", zone: "overlay", text: "Dismiss" }, ["click"]),
              node("0:200", { kind: "clickable", zone: "overlay", text: "Change Address" }, ["click"])
            ])
          ])
        ],
        searched ? { url: "https://shop.example/s?k=wireless+noise+cancelling+headphones" } : { url: "https://shop.example/" }
      );

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: searchGoal,
      options: SYMBOLIC_OPTS,
      getView: buildView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.action === "type" && req.targetRef === "0:6") {
          query = String(req.params.text ?? "");
          searched = true;
        }
        return { ok: true, view: buildView() };
      },
      verifyOffline
    });

    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["type:0:6"]);
    assert.equal(out.proofTrees[0]?.winner?.ruleId, "web.trans.type-search-query");

    // Non-search dismiss_overlay goal still dismisses the alertdialog via click:0:198
    let alertOpen = true;
    const dismissEvents: string[] = [];
    const buildDismissView = () =>
      view([
        node("0:6", { kind: "field[search]", role: "searchbox", zone: "header", text: "Search store", value: "" }, [
          "click",
          "type",
          "clear",
          "keypress"
        ]),
        ...(alertOpen
          ? [
              node("0:389", { kind: "layer", layer: "layer", covers: 4 }, [], [
                node("0:201", { kind: "alertdialog", role: "alertdialog", layer: "dialog", zone: "overlay", name: "International Shopping Transition Alert" }, [], [
                  node("0:198", { kind: "clickable", zone: "overlay", text: "Dismiss" }, ["click"])
                ])
              ])
            ]
          : [])
      ]);

    const dismissOut = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: {
        id: "g.iter29-dismiss-alert",
        kind: "achieve_facts",
        facts: [{ atom: { predicate: "overlay_dismissed", args: [{ kind: "literal", value: true }] } }]
      },
      options: { ...SYMBOLIC_OPTS, maxSteps: 1 },
      getView: buildDismissView,
      dispatch: async (req) => {
        dismissEvents.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.targetRef === "0:198") alertOpen = false;
        return { ok: true, view: buildDismissView() };
      },
      verifyOffline
    });
    assert.equal(dismissEvents[0], "click:0:198");
    assert.equal(dismissOut.proofTrees[0]?.winner?.ruleId, "web.trans.dismiss-modal-close");
    assert.equal(
      dismissEvents.some((event) => event.startsWith("type:") || event.startsWith("keypress:")),
      false,
      `Expected dismiss_overlay goal to avoid typing or keypresses, got ${JSON.stringify(dismissEvents)}`
    );
  }

  // Case C: SPA where type succeeds without navigating -> Enter fallback fires on step 2 beside non-modal alertdialog
  {
    let entered = false;
    let searched = false;
    const events: string[] = [];
    const buildView = () =>
      view(
        [
          node(
            "0:6",
            {
              kind: "field[search]",
              role: "searchbox",
              zone: "header",
              text: "Search store",
              value: entered ? "wireless noise cancelling headphones" : ""
            },
            ["click", "type", "clear", "keypress"]
          ),
          node("0:389", { kind: "layer", layer: "layer", covers: 4 }, [], [
            node("0:201", { kind: "alertdialog", role: "alertdialog", layer: "dialog", zone: "overlay", name: "Shipping Notice" }, [], [
              node("0:198", { kind: "clickable", zone: "overlay", text: "Dismiss" }, ["click"])
            ])
          ])
        ],
        searched ? { url: "https://shop.example/s?k=wireless+noise+cancelling+headphones" } : { url: "https://shop.example/" }
      );

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: searchGoal,
      options: SYMBOLIC_OPTS,
      getView: buildView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.action === "type" && req.targetRef === "0:6") entered = true;
        if (req.action === "keypress" && req.targetRef === "0:6" && req.params.key === "Enter") searched = true;
        return { ok: true, view: buildView() };
      },
      verifyOffline
    });

    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["type:0:6", "keypress:0:6"]);
    assert.equal(out.proofTrees[1]?.winner?.ruleId, "web.trans.submit-search-enter-fallback");
  }
});

test("iter29 blocking modal, covered/coveredBy search field, and cookie banner STILL dismiss BEFORE type-search-query", async () => {
  const { core, kb } = await loadKb();

  const searchGoal: GoalSpec = {
    id: "g.iter29-blocked-search",
    kind: "achieve_facts",
    inputBindings: { searchQuery: "noise cancelling headphones" },
    facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: "search_results" }] } }]
  };

  const cases = [
    {
      name: "covered: true with non-modal dialog",
      overlayNode: node("ov-dlg", { kind: "dialog", layer: "dialog", zone: "overlay" }, [], [
        node("close-btn", { kind: "button", text: "Close modal", zone: "overlay" }, ["click"])
      ]),
      searchAttrs: { covered: true, coveredBy: "ov-dlg" },
      dismissRef: "close-btn"
    },
    {
      name: "coveredBy only (without covered: true) with covering layer",
      overlayNode: node("ov-layer", { kind: "layer", layer: "layer", covers: 12 }, [], [
        node("close-btn", { kind: "button", text: "Close modal", zone: "overlay" }, ["click"])
      ]),
      searchAttrs: { coveredBy: "ov-layer" },
      dismissRef: "close-btn"
    },
    {
      name: "modal: true dialog even when search field omits covered/coveredBy",
      overlayNode: node("ov-modal", { kind: "dialog", modal: true, layer: "dialog", zone: "overlay" }, [], [
        node("close-btn", { kind: "button", text: "Close modal", zone: "overlay" }, ["click"])
      ]),
      searchAttrs: {},
      dismissRef: "close-btn"
    },
    {
      name: "cookie consent banner even when search field omits covered/coveredBy",
      overlayNode: node("ov-cookie", { kind: "layer", layer: "consent", covers: 20 }, [], [
        node("cookie-copy", { kind: "p", text: "We use cookies to improve your experience." }),
        node("reject-btn", { kind: "button", text: "Reject all", zone: "overlay" }, ["click"])
      ]),
      searchAttrs: {},
      dismissRef: "reject-btn"
    }
  ] as const;

  for (const testCase of cases) {
    let open = true;
    let searched = false;
    const events: string[] = [];
    const buildView = () =>
      view(
        [
          ...(open ? [testCase.overlayNode] : []),
          node(
            "search-box",
            {
              kind: "field[search]",
              role: "searchbox",
              zone: "header",
              text: "Search",
              value: searched ? "noise cancelling headphones" : "",
              ...(open ? testCase.searchAttrs : {})
            },
            ["click", "type", "clear", "keypress"]
          )
        ],
        searched ? { url: "https://shop.example/s?k=noise+cancelling+headphones" } : { url: "https://shop.example/" }
      );

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: searchGoal,
      options: SYMBOLIC_OPTS,
      getView: buildView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.targetRef === testCase.dismissRef) open = false;
        if (req.action === "type" && req.targetRef === "search-box") searched = true;
        return { ok: true, view: buildView() };
      },
      verifyOffline
    });

    assert.equal(out.status, "achieved", `Case failed: ${testCase.name}`);
    assert.deepEqual(
      events,
      [`click:${testCase.dismissRef}`, "type:search-box"],
      `Expected dismissal before type-search-query for ${testCase.name}, got ${JSON.stringify(events)}`
    );
  }
});
