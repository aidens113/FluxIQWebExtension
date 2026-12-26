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
import {
  WEB_L2_OVERLAY_TRANSITION_RULES,
  WEB_L2_SEARCH_FIELD_FACT_RULES,
  WEB_L2_SEARCH_TRANSITION_RULES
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
  groundAttributeText: (input: {
    nodeId: string;
    attribute: string;
    text: string;
    lexicon: readonly unknown[];
  }) => readonly { predicate: string; args: readonly { kind: string; value?: unknown }[] }[];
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

test("iter36 observability gate, unique IDs, strict K3 clauses, and strict KB verifier pass", async () => {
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

  for (const rule of [
    ...WEB_L2_SEARCH_FIELD_FACT_RULES,
    ...WEB_L2_SEARCH_TRANSITION_RULES,
    ...WEB_L2_OVERLAY_TRANSITION_RULES
  ]) {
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

test("iter36 Intelligentsia-shaped uncovered search trigger fires beside non-modal cart drawer", async () => {
  const { core, kb } = await loadKb();

  for (const withCloseButton of [false, true] as const) {
    for (const triggerKind of ["button", "link"] as const) {
      let searchOpen = false;
      let query = "";
      let searched = false;
      const events: string[] = [];

      const buildView = () =>
        view(
          [
            node("0:15", { kind: "nav", role: "navigation", zone: "header", text: "Utility Navigation" }, [], [
              node(
                "0:11",
                { kind: triggerKind, role: triggerKind, zone: "header", text: "Search", accessibleName: "Search" },
                ["click"]
              )
            ]),
            ...(searchOpen
              ? [
                  node(
                    "search-modal-input",
                    { kind: "field[search]", role: "searchbox", zone: "header", text: "Search", value: query },
                    ["click", "type", "clear", "keypress"]
                  )
                ]
              : []),
            node(
              "0:87",
              {
                kind: "dialog",
                role: "dialog",
                layer: "dialog",
                zone: "overlay",
                accessibleName: "Your Cart 0",
                dialogName: "Your Cart 0"
              },
              [],
              withCloseButton
                ? [node("cart-close", { kind: "button", text: "Close", zone: "overlay" }, ["click"])]
                : []
            )
          ],
          searched ? { url: "https://coffee.example/search?q=single+origin+coffee" } : { url: "https://coffee.example/" }
        );

      const out = await core.runSymbolicFluxNode({
        environment: webEnvironment,
        kb,
        goal: searchGoal(`g.iter36-intel-${triggerKind}-${String(withCloseButton)}`, "single origin coffee"),
        options: SYMBOLIC_OPTS,
        getView: buildView,
        dispatch: async (req) => {
          events.push(`${req.action}:${req.targetRef ?? ""}`);
          if (req.action === "click" && req.targetRef === "0:11") searchOpen = true;
          if (req.action === "type" && req.targetRef === "search-modal-input") {
            query = String(req.params.text ?? "");
            searched = true;
          }
          return { ok: true, view: buildView() };
        },
        verifyOffline
      });

      assert.equal(out.status, "achieved");
      assert.deepEqual(events, ["click:0:11", "type:search-modal-input"]);
      assert.equal(
        out.proofTrees[0]?.winner?.ruleId,
        triggerKind === "button" ? "web.trans.open-search-trigger-button" : "web.trans.open-search-trigger-link"
      );
    }
  }
});

test("iter36 Peet's-shaped uncovered field[search] fires type-search-query beside non-modal video layer", async () => {
  const { core, kb } = await loadKb();

  // Case A: Non-modal hero video layer (covers: 1) without dismiss button
  {
    let query = "";
    let searched = false;
    const events: string[] = [];
    const buildView = () =>
      view(
        [
          node(
            "0:21",
            { kind: "field[search]", role: "searchbox", zone: "header", text: "Search our site", label: "Search our site", value: query },
            ["click", "type", "clear", "keypress"]
          ),
          node("0:27", { kind: "layer", layer: "layer", covers: 1 }, [], [
            node("0:30", { kind: "layer", layer: "layer", covers: 1 }, [], [
              node("0:31", { kind: "button", role: "button", zone: "overlay", text: "Play/Pause video" }, ["click"])
            ])
          ])
        ],
        searched ? { url: "https://coffee.example/search?q=whole+bean+coffee" } : { url: "https://coffee.example/" }
      );

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: searchGoal("g.iter36-peets-video", "whole bean coffee"),
      options: SYMBOLIC_OPTS,
      getView: buildView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.action === "type" && req.targetRef === "0:21") {
          query = String(req.params.text ?? "");
          searched = true;
        }
        return { ok: true, view: buildView() };
      },
      verifyOffline
    });

    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["type:0:21"]);
    assert.equal(out.proofTrees[0]?.winner?.ruleId, "web.trans.type-search-query");
  }

  // Case B: Peet's / Intelligentsia non-modal Cookie bar dismisses Decline Optional BEFORE searching, never Cookie Settings
  {
    let cookieOpen = true;
    let query = "";
    let searched = false;
    const events: string[] = [];
    const buildView = () =>
      view(
        [
          node(
            "0:21",
            { kind: "field[search]", role: "searchbox", zone: "header", text: "Search our site", value: query },
            ["click", "type", "clear", "keypress"]
          ),
          node("0:27", { kind: "layer", layer: "layer", covers: 1 }, [], [
            node("0:31", { kind: "button", zone: "overlay", text: "Play/Pause video" }, ["click"])
          ]),
          ...(cookieOpen
            ? [
                node("0:294", { kind: "region", role: "region", zone: "main", text: "Cookie bar", accessibleName: "Cookie bar" }, [], [
                  node("0:287", {
                    text: "This website uses various technologies including cookies for personalization, website usage and performance measurement."
                  }),
                  node("0:292", { kind: "group", role: "group", text: "Cookie consent actions" }, [], [
                    node("0:289", { kind: "button", text: "Cookie Settings", zone: "main" }, ["click"]),
                    node("0:290", { kind: "button", text: "Decline Optional", zone: "main" }, ["click"]),
                    node("0:291", { kind: "button", text: "Allow All", zone: "main" }, ["click"])
                  ]),
                  node("0:293", { kind: "button", text: "Close", controlShape: "icon_only", zone: "main" }, ["click"])
                ])
              ]
            : [])
        ],
        searched ? { url: "https://coffee.example/search?q=whole+bean+coffee" } : { url: "https://coffee.example/" }
      );

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: searchGoal("g.iter36-peets-cookie-bar", "whole bean coffee"),
      options: SYMBOLIC_OPTS,
      getView: buildView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.targetRef === "0:290" || req.targetRef === "0:293") cookieOpen = false;
        if (req.action === "type" && req.targetRef === "0:21") {
          query = String(req.params.text ?? "");
          searched = true;
        }
        return { ok: true, view: buildView() };
      },
      verifyOffline
    });

    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["click:0:293", "type:0:21"]);
    assert.equal(out.proofTrees[0]?.winner?.ruleId, "web.trans.dismiss-modal-close");
    assert.equal(out.proofTrees[1]?.winner?.ruleId, "web.trans.type-search-query");
  }

  // Case C: Non-modal Cookie bar without Close icon button fires dismiss-cookie-reject on Decline Optional
  {
    let cookieOpen = true;
    let query = "";
    let searched = false;
    const events: string[] = [];
    const buildView = () =>
      view(
        [
          node(
            "0:21",
            { kind: "field[search]", role: "searchbox", zone: "header", text: "Search our site", value: query },
            ["click", "type", "clear", "keypress"]
          ),
          ...(cookieOpen
            ? [
                node("0:294", { kind: "region", role: "region", zone: "main", text: "Cookie bar", accessibleName: "Cookie bar" }, [], [
                  node("0:287", {
                    text: "This website uses various technologies including cookies for personalization."
                  }),
                  node("0:292", { kind: "group", role: "group", text: "Cookie consent actions" }, [], [
                    node("0:289", { kind: "button", text: "Cookie Settings", zone: "main" }, ["click"]),
                    node("0:290", { kind: "button", text: "Decline Optional", zone: "main" }, ["click"]),
                    node("0:291", { kind: "button", text: "Allow All", zone: "main" }, ["click"])
                  ])
                ])
              ]
            : [])
        ],
        searched ? { url: "https://coffee.example/search?q=whole+bean+coffee" } : { url: "https://coffee.example/" }
      );

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: searchGoal("g.iter36-peets-cookie-bar-reject", "whole bean coffee"),
      options: SYMBOLIC_OPTS,
      getView: buildView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.targetRef === "0:290") cookieOpen = false;
        if (req.action === "type" && req.targetRef === "0:21") {
          query = String(req.params.text ?? "");
          searched = true;
        }
        return { ok: true, view: buildView() };
      },
      verifyOffline
    });

    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["click:0:290", "type:0:21"]);
    assert.equal(out.proofTrees[0]?.winner?.ruleId, "web.trans.dismiss-cookie-overlay-reject");
    assert.equal(out.proofTrees[1]?.winner?.ruleId, "web.trans.type-search-query");
  }
});

test("iter36 RentCafe and CommercialSearch destination fields fire type-destination-query-field while preserving pure location_field", async () => {
  const { core, kb } = await loadKb();
  const inferApi = core as unknown as InferApi;

  const classificationView = view([
    node("rc-field", {
      kind: "field",
      role: "combobox",
      text: "Search by City, State or Zip Code",
      placeholder: "Search by address, postal code, city or province"
    }, ["click", "type"]),
    node("cs-field", {
      kind: "field",
      role: "combobox",
      text: "Location input field",
      placeholder: "Search for city or address"
    }, ["click", "type"]),
    node("loc-google", { kind: "field[search]", name: "Google Location Search" }, ["type"]),
    node("loc-plain", { kind: "field[search]", name: "Location" }, ["type"]),
    node("loc-city-state", { kind: "field[search]", placeholder: "City, State" }, ["type"]),
    node("loc-city-state-zip", { kind: "field[search]", placeholder: "City, state, or zip" }, ["type"]),
    node("loc-enter-city-state-zip", { kind: "field[search]", placeholder: "Enter city, state, or zip" }, ["type"])
  ]);

  assert.deepEqual(
    deriveRefs(inferApi, kb, classificationView, "web_destination_query_field"),
    ["cs-field", "rc-field"]
  );
  assert.deepEqual(
    deriveRefs(inferApi, kb, classificationView, "web_location_search_field"),
    ["loc-city-state", "loc-city-state-zip", "loc-enter-city-state-zip", "loc-google", "loc-plain"]
  );

  // RentCafe-shaped end-to-end: dismiss consent banner then type into 0:9
  {
    let consentOpen = true;
    let entered = "";
    let searched = false;
    const events: string[] = [];

    const buildView = () =>
      view(
        [
          node("0:11", { kind: "search", role: "search", zone: "main" }, [], [
            node(
              "0:9",
              {
                kind: "field",
                role: "combobox",
                zone: "main",
                text: "Search by City, State or Zip Code",
                accessibleName: "Search by City, State or Zip Code",
                placeholder: "Search by address, postal code, city or province",
                value: entered,
                ...(consentOpen ? { covered: true, coveredBy: "0:264" } : {})
              },
              ["click", "type", "clear", "select", "keypress"]
            ),
            node(
              "0:10",
              {
                kind: "button",
                role: "button",
                zone: "main",
                text: "Search",
                ...(consentOpen ? { covered: true, coveredBy: "0:264" } : {})
              },
              ["click"]
            )
          ]),
          ...(consentOpen
            ? [
                node("0:264", { kind: "layer", layer: "consent", covers: 6 }, [], [
                  node("0:266", { text: "We use cookies and similar technologies to personalize your experience." }),
                  node("0:268", { kind: "button", text: "Reject All", zone: "overlay" }, ["click"]),
                  node("0:269", { kind: "button", text: "Accept All Cookies", zone: "overlay" }, ["click"])
                ])
              ]
            : [])
        ],
        searched ? { url: "https://rentals.example/search?q=Miami+FL" } : { url: "https://rentals.example/" }
      );

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: searchGoal("g.iter36-rentcafe", "Miami FL"),
      options: SYMBOLIC_OPTS,
      getView: buildView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.targetRef === "0:268") consentOpen = false;
        if (req.action === "type" && req.targetRef === "0:9") {
          entered = String(req.params.text ?? "");
          searched = true;
        }
        return { ok: true, view: buildView() };
      },
      verifyOffline
    });

    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["click:0:268", "type:0:9"]);
    assert.equal(out.proofTrees[1]?.winner?.ruleId, "web.trans.type-destination-query-field");
  }
});

test("iter36 Behance and CommercialSearch consent overlays dismiss cleanly without weakening form safety", async () => {
  const { core, kb } = await loadKb();
  const inferApi = core as unknown as InferApi;

  for (const [phrase, expectedConcept, expectedPolarity] of [
    ["Enable all", "cookie_accept", "positive"],
    ["Accept & Close", "cookie_accept", "positive"],
    ["Confirm my choices", "cookie_accept", "positive"],
    ["Save & Close", "cookie_accept", "positive"],
    ["Don't enable", "cookie_reject", "negative"],
    ["Decline optional", "cookie_reject", "negative"]
  ] as const) {
    const hits = inferApi.groundAttributeText({
      nodeId: "btn",
      attribute: "text",
      text: phrase,
      lexicon: kb.lexicon
    });
    assert.equal(
      hits.some(
        (hit) =>
          hit.predicate === "phrase_concept" &&
          hit.args[1]?.value === expectedConcept &&
          hit.args[2]?.value === expectedPolarity
      ),
      true,
      `Expected "${phrase}" to ground to ${expectedConcept}:${expectedPolarity}`
    );
  }

  // Behance-shaped consent dialog WITHOUT OneTrust elementId: "Enable all" dismisses via cookie_accept fallback
  {
    let consentOpen = true;
    const events: string[] = [];
    const buildView = () =>
      view([
        ...(consentOpen
          ? [
              node("0:298", { kind: "layer", layer: "consent", covers: 19 }, [], [
                node("0:303", { kind: "dialog", role: "dialog", layer: "dialog", zone: "overlay", text: "Make It Your Own" }, [], [
                  node("0:300", { text: "We and our vendors use cookies and similar technologies to improve your experience." }),
                  node("0:301", { kind: "button", text: "Customize", zone: "overlay" }, ["click"]),
                  node("0:302", { kind: "button", text: "Enable all", zone: "overlay" }, ["click"])
                ])
              ])
            ]
          : []),
        node("catalog", { kind: "list", listRole: "dominant" }, ["read_list"])
      ]);

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: { id: "g.iter36-behance-consent", kind: "extract_data", fields: ["title"] },
      options: SYMBOLIC_OPTS,
      getView: buildView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.targetRef === "0:302") consentOpen = false;
        if (req.action === "read_list") {
          return { ok: true, view: buildView(), data: { rows: [{ title: "Brand Designer" }], coverage: { more: false } } };
        }
        return { ok: true, view: buildView() };
      },
      verifyOffline
    });

    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["click:0:302", "read_list:catalog"]);
    assert.equal(out.proofTrees[0]?.winner?.ruleId, "web.trans.dismiss-cookie-accept-fallback");
  }

  // When "Don't enable" sits beside "Enable all", reject ALWAYS wins over accept
  {
    let consentOpen = true;
    const events: string[] = [];
    const buildView = () =>
      view([
        ...(consentOpen
          ? [
              node("ov", { kind: "layer", layer: "consent", covers: 10 }, [], [
                node("copy", { text: "We use cookies to improve your experience." }),
                node("btn-reject", { kind: "button", text: "Don't enable", zone: "overlay" }, ["click"]),
                node("btn-accept", { kind: "button", text: "Enable all", zone: "overlay" }, ["click"])
              ])
            ]
          : []),
        node("catalog", { kind: "list", listRole: "dominant" }, ["read_list"])
      ]);

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: { id: "g.iter36-dont-enable-beats-enable-all", kind: "extract_data", fields: ["title"] },
      options: SYMBOLIC_OPTS,
      getView: buildView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.targetRef === "btn-reject") consentOpen = false;
        if (req.action === "read_list") {
          return { ok: true, view: buildView(), data: { rows: [{ title: "Item" }], coverage: { more: false } } };
        }
        return { ok: true, view: buildView() };
      },
      verifyOffline
    });

    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["click:btn-reject", "read_list:catalog"]);
    assert.equal(out.proofTrees[0]?.winner?.ruleId, "web.trans.dismiss-cookie-reject");
  }

  // CommercialSearch-shaped Privacy modal: Close button dismisses modal first, then types into "Search for city or address"
  {
    let consentOpen = true;
    let entered = "";
    let searched = false;
    const events: string[] = [];
    const buildView = () =>
      view(
        [
          node(
            "0:11",
            {
              kind: "field",
              role: "combobox",
              zone: "main",
              text: "Location input field",
              placeholder: "Search for city or address",
              value: entered,
              ...(consentOpen ? { covered: true, coveredBy: "0:1" } : {})
            },
            ["click", "type", "clear", "select", "keypress"]
          ),
          ...(consentOpen
            ? [
                node("0:1", { kind: "layer", layer: "consent", covers: 11 }, [], [
                  node("0:253", { text: "We use cookies to make interactions with our websites easy and meaningful." }),
                  node("0:252", { kind: "dialog", role: "dialog", layer: "dialog", modal: true, zone: "overlay", text: "Privacy" }, [], [
                    node("0:250", { kind: "button", text: "Cookies Settings", zone: "overlay" }, ["click"]),
                    node("0:251", { kind: "button", text: "Close", controlShape: "icon_only", zone: "overlay" }, ["click"])
                  ])
                ])
              ]
            : [])
        ],
        searched ? { url: "https://cre.example/search?q=Phoenix+AZ" } : { url: "https://cre.example/" }
      );

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: searchGoal("g.iter36-commercialsearch", "Phoenix AZ"),
      options: SYMBOLIC_OPTS,
      getView: buildView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.targetRef === "0:251") consentOpen = false;
        if (req.action === "type" && req.targetRef === "0:11") {
          entered = String(req.params.text ?? "");
          searched = true;
        }
        return { ok: true, view: buildView() };
      },
      verifyOffline
    });

    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["click:0:251", "type:0:11"]);
    assert.equal(out.proofTrees[0]?.winner?.ruleId, "web.trans.dismiss-nested-modal-d1");
    assert.equal(out.proofTrees[1]?.winner?.ruleId, "web.trans.type-destination-query-field");
  }

  // Non-cookie form with "Save & Close" button NEVER triggers dismiss-cookie-accept-fallback
  {
    let saved = false;
    const events: string[] = [];
    const buildView = () =>
      view([
        ...(saved
          ? [node("done", { kind: "p", text: "Changes saved" })]
          : [
              node("name-field", { kind: "field", name: "Display name", value: "Alice", required: true }, ["type"]),
              node("save-btn", { kind: "button", text: "Save & Close" }, ["click"])
            ])
      ]);

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: {
        id: "g.iter36-form-save-close-safety",
        kind: "achieve_facts",
        facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: "form_submitted" }] } }]
      },
      options: SYMBOLIC_OPTS,
      getView: buildView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.targetRef === "save-btn") saved = true;
        return { ok: true, view: buildView() };
      },
      verifyOffline
    });

    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["click:save-btn"]);
    assert.equal(
      out.proofTrees.some((pt) => pt.winner?.ruleId === "web.trans.dismiss-cookie-accept-fallback"),
      false,
      "Non-cookie Save & Close must never fire dismiss-cookie-accept-fallback"
    );
  }
});

test("iter36 blocking modal, coveredBy search trigger, and cookie banner STILL dismiss first", async () => {
  const { core, kb } = await loadKb();

  const cases = [
    {
      name: "coveredBy on header Search button beside non-modal dialog",
      overlayNode: node("ov-dlg", { kind: "dialog", layer: "dialog", zone: "overlay" }, [], [
        node("close-btn", { kind: "button", text: "Close modal", zone: "overlay" }, ["click"])
      ]),
      btnAttrs: { coveredBy: "ov-dlg" },
      dismissRef: "close-btn"
    },
    {
      name: "covered: true on header Search button beside non-modal dialog",
      overlayNode: node("ov-dlg", { kind: "dialog", layer: "dialog", zone: "overlay" }, [], [
        node("close-btn", { kind: "button", text: "Close modal", zone: "overlay" }, ["click"])
      ]),
      btnAttrs: { covered: true, coveredBy: "ov-dlg" },
      dismissRef: "close-btn"
    },
    {
      name: "modal: true dialog even when header Search button is uncovered",
      overlayNode: node("ov-modal", { kind: "dialog", modal: true, layer: "dialog", zone: "overlay" }, [], [
        node("close-btn", { kind: "button", text: "Close modal", zone: "overlay" }, ["click"])
      ]),
      btnAttrs: {},
      dismissRef: "close-btn"
    },
    {
      name: "consent banner even when header Search button is uncovered",
      overlayNode: node("ov-cookie", { kind: "layer", layer: "consent", covers: 14 }, [], [
        node("cookie-copy", { text: "We use cookies to improve your experience." }),
        node("reject-btn", { kind: "button", text: "Reject all", zone: "overlay" }, ["click"])
      ]),
      btnAttrs: {},
      dismissRef: "reject-btn"
    }
  ] as const;

  for (const tc of cases) {
    let open = true;
    let searchOpen = false;
    let query = "";
    let searched = false;
    const events: string[] = [];

    const buildView = () =>
      view(
        [
          ...(open ? [tc.overlayNode] : []),
          node("open-search", { kind: "button", zone: "header", text: "Search", ...(open ? tc.btnAttrs : {}) }, ["click"]),
          ...(searchOpen
            ? [node("search-box", { kind: "field[search]", zone: "header", text: "Search", value: query }, ["click", "type", "keypress"])]
            : [])
        ],
        searched ? { url: "https://shop.example/search?q=espresso" } : { url: "https://shop.example/" }
      );

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: searchGoal(`g.iter36-blocked-${tc.name.replace(/[^a-z0-9]+/giu, "-")}`, "espresso"),
      options: SYMBOLIC_OPTS,
      getView: buildView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.targetRef === tc.dismissRef) open = false;
        if (req.targetRef === "open-search") searchOpen = true;
        if (req.action === "type" && req.targetRef === "search-box") {
          query = String(req.params.text ?? "");
          searched = true;
        }
        return { ok: true, view: buildView() };
      },
      verifyOffline
    });

    assert.equal(out.status, "achieved", `Case failed: ${tc.name}`);
    assert.deepEqual(
      events,
      [`click:${tc.dismissRef}`, "click:open-search", "type:search-box"],
      `Expected dismissal first for ${tc.name}, got ${JSON.stringify(events)}`
    );
  }
});
