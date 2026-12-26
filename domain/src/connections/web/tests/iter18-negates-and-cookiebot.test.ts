import assert from "node:assert/strict";
import { test } from "node:test";
import type { EnvironmentNode, EnvironmentView } from "@fluxiq/contracts/environment-nodes";
import { webEnvironment } from "../../../environment";
import {
  FLUXIQ_WEB_L2_PACK,
  loadCoreConnectionsRuntime,
  WEB_L2_FACTS,
  WEB_L2_LEXICON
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

test("WEB_L2_FACTS emits negates(concept, negated) for every WEB_L2_LEXICON negatesConcepts entry and passes strict KB verifier", async () => {
  const factIds = WEB_L2_FACTS.map((f) => f.id);
  assert.equal(new Set(factIds).size, factIds.length, "WEB_L2_FACTS must not contain duplicate fact IDs");

  const negatesPairs = new Set(
    WEB_L2_FACTS.filter((f) => f.predicate === "negates").map((f) => {
      const left = f.args[0]?.kind === "literal" ? String(f.args[0].value) : "";
      const right = f.args[1]?.kind === "literal" ? String(f.args[1].value) : "";
      return `${left}->${right}`;
    })
  );

  assert.ok(
    negatesPairs.has("not_search_submit->search_submit"),
    "Expected negates(not_search_submit, search_submit) in WEB_L2_FACTS"
  );

  for (const entry of WEB_L2_LEXICON) {
    for (const negated of entry.negatesConcepts ?? []) {
      const pairKey = `${entry.concept}->${negated}`;
      assert.ok(
        negatesPairs.has(pairKey),
        `Missing negates(${entry.concept}, ${negated}) fact for lexicon entry ${entry.id}`
      );
      const expectedSlug = `${entry.concept}.${negated}`.toLowerCase().replace(/[^a-z0-9.]+/gu, "_");
      const matchingFact = WEB_L2_FACTS.find(
        (f) => f.id === `web.fact.negates.${expectedSlug}` && f.predicate === "negates"
      );
      assert.ok(matchingFact, `Expected fact id web.fact.negates.${expectedSlug}`);
    }
  }

  const { core } = await loadKb();
  const verification = core.verifyKnowledgeBase([core.FLUXIQ_GLOBAL_MODEL_V1, FLUXIQ_WEB_L2_PACK], webEnvironment, {
    rejectShadowedRules: true
  });
  assert.equal(verification.ok, true, `Expected 0 verification errors, got: ${JSON.stringify(verification.issues)}`);
  assert.equal(verification.issues.filter((i) => i.severity === "error").length, 0);
});

test("Consent region 'We Value Your Privacy' with nested Deny / Use necessary cookies only / Allow all activates banner and never clicks Terms of Use", async () => {
  const { core, kb } = await loadKb();
  const inferApi = core as unknown as InferApi;

  // Sub-case 1: Labeled consent region with deep (depth 5-6) Deny, Use necessary cookies only, Allow all, and Terms of Use
  {
    let open = true;
    const events: string[] = [];
    const buildView = () =>
      view([
        ...(open
          ? [
              node("consent-region", { kind: "region", name: "We Value Your Privacy" }, [], [
                node("cr-shell", { kind: "div" }, [], [
                  node("cr-body", { kind: "div" }, [], [
                    node("cr-copy", {
                      kind: "p",
                      text: "This website uses cookies to personalize content and analyze traffic."
                    }),
                    node("cr-links", { kind: "div" }, [], [
                      node("cr-terms", { kind: "link", text: "Terms of Use" }, ["click"]),
                      node("cr-privacy", { kind: "link", text: "Privacy Policy" }, ["click"])
                    ])
                  ]),
                  node("cr-footer", { kind: "div" }, [], [
                    node("cr-btn-group", { kind: "div" }, [], [
                      node("cr-btn-row", { kind: "div" }, [], [
                        node("cr-btn-cell", { kind: "div" }, [], [
                          node("cr-deny", { kind: "button", text: "Deny" }, ["click"]),
                          node("cr-necessary", { kind: "button", text: "Use necessary cookies only" }, ["click"]),
                          node("cr-allow", { kind: "button", text: "Allow all" }, ["click"])
                        ])
                      ])
                    ])
                  ])
                ])
              ])
            ]
          : []),
        node("outside-deny", { kind: "button", text: "Deny" }, ["click"]),
        node("outside-terms", { kind: "link", text: "Terms of Use" }, ["click"]),
        node("items", { kind: "list", text: "Catalog" }, ["read_list"])
      ]);

    const wm = inferApi.ingestEnvironmentView({
      environment: webEnvironment,
      view: buildView(),
      lexicon: kb.lexicon,
      groundText: inferApi.groundAttributeText
    });
    const inferred = inferApi.runStratifiedInference({ kb, workingMemory: wm });
    assert.ok(
      inferred.derivedFacts.some((f) => f.predicate === "web_cookie_banner_active" && f.args[0]?.value === true),
      "Expected web_cookie_banner_active(true) for 'We Value Your Privacy' consent region"
    );

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: { id: "goal.consent-region-deny-necessary", kind: "extract_data", fields: ["title"] },
      options: SYMBOLIC_OPTS,
      getView: buildView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.targetRef === "cr-deny" || req.targetRef === "cr-necessary") open = false;
        if (req.action === "read_list") {
          return { ok: true, view: buildView(), data: { rows: [{ title: "Workbench" }], coverage: { more: false } } };
        }
        return { ok: true, view: buildView() };
      },
      verifyOffline
    });

    assert.equal(out.status, "achieved");
    assert.equal(events.length, 2);
    assert.ok(
      events[0] === "click:cr-deny" || events[0] === "click:cr-necessary",
      `Expected reject/deny button inside banner, got ${JSON.stringify(events)}`
    );
    assert.equal(events[1], "read_list:items");
  }

  // Sub-case 2: Consent region with ONLY nested 'Deny', 'Allow all', and 'Terms of Use' selects ONLY banner 'Deny'
  {
    let open = true;
    const events: string[] = [];
    const buildView = () =>
      view([
        ...(open
          ? [
              node("consent-region", { kind: "region", name: "We Value Your Privacy" }, [], [
                node("lvl1", { kind: "div" }, [], [
                  node("lvl2", { kind: "div" }, [], [
                    node("lvl3", { kind: "div" }, [], [
                      node("lvl4", { kind: "div" }, [], [
                        node("lvl5-terms", { kind: "link", text: "Terms of Use" }, ["click"]),
                        node("lvl5-deny", { kind: "button", text: "Deny" }, ["click"]),
                        node("lvl5-allow", { kind: "button", text: "Allow all" }, ["click"])
                      ])
                    ])
                  ])
                ])
              ])
            ]
          : []),
        node("outside-deny", { kind: "button", text: "Deny" }, ["click"]),
        node("items", { kind: "list", text: "Catalog" }, ["read_list"])
      ]);

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: { id: "goal.consent-region-deny-only", kind: "extract_data", fields: ["title"] },
      options: SYMBOLIC_OPTS,
      getView: buildView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.targetRef === "lvl5-deny") open = false;
        if (req.action === "read_list") {
          return { ok: true, view: buildView(), data: { rows: [{ title: "Clamp" }], coverage: { more: false } } };
        }
        return { ok: true, view: buildView() };
      },
      verifyOffline
    });

    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["click:lvl5-deny", "read_list:items"]);
  }

  // Sub-case 3: Unlabeled non-dialog consent region with depth-3 nested copy + Deny/Allow/Terms of Use selects 'Deny'
  {
    let open = true;
    const events: string[] = [];
    const buildView = () =>
      view([
        ...(open
          ? [
              node("unlabeled-consent", { kind: "div" }, [], [
                node("copy-d1", { kind: "div" }, [], [
                  node("copy-d2", { kind: "div" }, [], [
                    node("copy-h2", { kind: "h2", text: "We Value Your Privacy" }),
                    node("copy-p", { kind: "p", text: "This website uses cookies to improve your experience." })
                  ])
                ]),
                node("btn-d1", { kind: "div" }, [], [
                  node("btn-d2", { kind: "div" }, [], [
                    node("link-terms", { kind: "link", text: "Terms of Use" }, ["click"]),
                    node("btn-deny", { kind: "button", text: "Deny" }, ["click"]),
                    node("btn-allow", { kind: "button", text: "Allow all" }, ["click"])
                  ])
                ])
              ])
            ]
          : []),
        node("outside-deny", { kind: "button", text: "Deny" }, ["click"]),
        node("items", { kind: "list", text: "Catalog" }, ["read_list"])
      ]);

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: { id: "goal.unlabeled-depth3-deny", kind: "extract_data", fields: ["title"] },
      options: SYMBOLIC_OPTS,
      getView: buildView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.targetRef === "btn-deny") open = false;
        if (req.action === "read_list") {
          return { ok: true, view: buildView(), data: { rows: [{ title: "Router Bit" }], coverage: { more: false } } };
        }
        return { ok: true, view: buildView() };
      },
      verifyOffline
    });

    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["click:btn-deny", "read_list:items"]);
  }
});

test("Deeply nested (depth 5-6) non-dialog fixed cookie banner activates web_cookie_banner_active and selects banner Ok only", async () => {
  const { core, kb } = await loadKb();
  const inferApi = core as unknown as InferApi;

  // Sub-case 1: Non-dialog fixed covering layer with banner copy at depth 5 and 'Ok' button at depth 6
  {
    let open = true;
    const events: string[] = [];
    const buildView = () =>
      view([
        ...(open
          ? [
              node("fixed-layer", { kind: "div", layer: "layer" }, [], [
                node("l1", { kind: "div" }, [], [
                  node("l2", { kind: "div" }, [], [
                    node("l3", { kind: "div" }, [], [
                      node("l4-copy", { kind: "div" }, [], [
                        node("l5-copy", {
                          kind: "p",
                          text: "Our store and our digital partners use cookies, pixels and similar technologies."
                        })
                      ]),
                      node("l4-btns", { kind: "div" }, [], [
                        node("l5-btn-wrap", { kind: "div" }, [], [
                          node("l6-ok", { kind: "button", text: "Ok" }, ["click"])
                        ])
                      ])
                    ])
                  ])
                ])
              ])
            ]
          : []),
        node("outside-ok", { kind: "button", text: "Ok" }, ["click"]),
        node("items", { kind: "list", text: "Products" }, ["read_list"])
      ]);

    const wm = inferApi.ingestEnvironmentView({
      environment: webEnvironment,
      view: buildView(),
      lexicon: kb.lexicon,
      groundText: inferApi.groundAttributeText
    });
    const inferred = inferApi.runStratifiedInference({ kb, workingMemory: wm });
    assert.ok(
      inferred.derivedFacts.some((f) => f.predicate === "web_cookie_banner_active" && f.args[0]?.value === true),
      "Expected web_cookie_banner_active(true) for depth-5/6 non-dialog fixed covering cookie banner"
    );

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: { id: "goal.deep-fixed-layer-ok", kind: "extract_data", fields: ["title"] },
      options: SYMBOLIC_OPTS,
      getView: buildView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.targetRef === "l6-ok") open = false;
        if (req.action === "read_list") {
          return { ok: true, view: buildView(), data: { rows: [{ title: "Desk Shelf" }], coverage: { more: false } } };
        }
        return { ok: true, view: buildView() };
      },
      verifyOffline
    });

    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["click:l6-ok", "read_list:items"]);
  }

  // Sub-case 2: Plain non-dialog fixed container (no layer/dialog/covers) with outer wrappers + depth-3 LCA (total depth 5-6)
  // alongside an outer page shell holding outside 'Ok' and a main/read_list landmark
  {
    let open = true;
    const events: string[] = [];
    const buildView = () =>
      view([
        node("page-shell", { kind: "div" }, [], [
          ...(open
            ? [
                node("fixed-bar-outer", { kind: "div" }, [], [
                  node("bar-frame-1", { kind: "div" }, [], [
                    node("bar-lca", { kind: "div" }, [], [
                      node("copy-col", { kind: "div" }, [], [
                        node("copy-box", { kind: "div" }, [], [
                          node("bar-copy", {
                            kind: "p",
                            text: "Our digital partners use cookies, pixels and similar technologies."
                          })
                        ])
                      ]),
                      node("btn-col", { kind: "div" }, [], [
                        node("btn-box", { kind: "div" }, [], [
                          node("bar-ok", { kind: "button", text: "Ok" }, ["click"])
                        ])
                      ])
                    ])
                  ])
                ])
              ]
            : []),
          node("outside-ok", { kind: "button", text: "Ok" }, ["click"]),
          node("main-area", { kind: "main" }, [], [
            node("items", { kind: "list", text: "Products" }, ["read_list"])
          ])
        ])
      ]);

    const wm = inferApi.ingestEnvironmentView({
      environment: webEnvironment,
      view: buildView(),
      lexicon: kb.lexicon,
      groundText: inferApi.groundAttributeText
    });
    const inferred = inferApi.runStratifiedInference({ kb, workingMemory: wm });
    const overlayRefs = inferred.derivedFacts
      .filter((f) => f.predicate === "web_in_overlay_node")
      .map((f) => wm.resolveRef(String(f.args[0]?.nodeId ?? f.args[0]?.value ?? "")));
    assert.ok(overlayRefs.includes("bar-ok"), "Expected banner Ok to be in web_in_overlay_node");
    assert.equal(overlayRefs.includes("outside-ok"), false, "Outer page Ok must never be absorbed into web_in_overlay_node");

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: { id: "goal.deep-plain-div-banner-ok", kind: "extract_data", fields: ["title"] },
      options: SYMBOLIC_OPTS,
      getView: buildView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.targetRef === "bar-ok") open = false;
        if (req.action === "read_list") {
          return { ok: true, view: buildView(), data: { rows: [{ title: "Wall Lamp" }], coverage: { more: false } } };
        }
        return { ok: true, view: buildView() };
      },
      verifyOffline
    });

    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["click:bar-ok", "read_list:items"]);
  }

  // Sub-case 3: Non-banner exclusions preserved: main/nav/form/list containers holding cookie policy text + Ok/Deny never activate banner
  {
    const events: string[] = [];
    const noBannerView = view([
      node("main-region", { kind: "main" }, [], [
        node("policy-wrap", { kind: "div" }, [], [
          node("policy-note", { kind: "p", text: "We value your privacy. Read our cookie policy." })
        ]),
        node("action-wrap", { kind: "div" }, [], [
          node("main-ok", { kind: "button", text: "Ok" }, ["click"]),
          node("main-deny", { kind: "button", text: "Deny" }, ["click"])
        ]),
        node("items", { kind: "list", text: "Items" }, ["read_list"])
      ])
    ]);

    const wm = inferApi.ingestEnvironmentView({
      environment: webEnvironment,
      view: noBannerView,
      lexicon: kb.lexicon,
      groundText: inferApi.groundAttributeText
    });
    const inferred = inferApi.runStratifiedInference({ kb, workingMemory: wm });
    assert.equal(
      inferred.derivedFacts.some((f) => f.predicate === "web_cookie_banner_active"),
      false,
      "Non-banner main container must not activate web_cookie_banner_active"
    );

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: { id: "goal.non-banner-main-preserved", kind: "extract_data", fields: ["title"] },
      options: SYMBOLIC_OPTS,
      getView: () => noBannerView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.action === "read_list") {
          return { ok: true, view: noBannerView, data: { rows: [{ title: "Item 1" }], coverage: { more: false } } };
        }
        return { ok: true, view: noBannerView };
      },
      verifyOffline
    });

    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["read_list:items"]);
  }
});
