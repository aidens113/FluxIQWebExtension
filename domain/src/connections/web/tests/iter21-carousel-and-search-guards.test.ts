import assert from "node:assert/strict";
import { test } from "node:test";
import type { GoalSpec } from "@fluxiq/contracts/connections";
import type { EnvironmentNode, EnvironmentView } from "@fluxiq/contracts/environment-nodes";
import { webEnvironment } from "../../../environment";
import {
  FLUXIQ_WEB_L2_PACK,
  loadCoreConnectionsRuntime,
  WEB_L2_FACTS,
  WEB_L2_LEXICON,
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

test("iter21 carousel, input-field, and sort-tab guard rules register cleanly and pass strict KB verifier", async () => {
  const { core, kb } = await loadKb();
  assert.ok(kb.transitionRules.length > 0);

  const ids = WEB_L2_RULES.map((rule) => rule.id);
  assert.equal(new Set(ids).size, ids.length, "WEB_L2_RULES must not contain duplicate rule IDs");

  const notNextPage = WEB_L2_LEXICON.find((e) => e.id === "web.lex.not-next-page");
  assert.ok(notNextPage !== undefined);
  for (const phrase of [
    "next video", "previous video", "next slide", "previous slide",
    "go to slide", "next photo", "next image", "next item"
  ]) {
    assert.ok(notNextPage.surfaceForms.includes(phrase), `web.lex.not-next-page missing '${phrase}'`);
  }

  const carousel = WEB_L2_LEXICON.find((e) => e.id === "web.lex.carousel-slide-control");
  assert.ok(carousel !== undefined);
  assert.equal(carousel.concept, "carousel_slide_control");
  assert.ok(
    WEB_L2_FACTS.some((f) => f.id === "web.fact.negates.carousel_slide_control.next_page_control"),
    "Expected derived negates(carousel_slide_control, next_page_control) fact"
  );

  const flatSort = WEB_L2_LEXICON.find((e) => e.id === "web.lex.flat-sort-tab-label");
  assert.ok(flatSort !== undefined);
  for (const phrase of ["popular", "top rated", "featured", "best selling", "newest"]) {
    assert.ok(flatSort.surfaceForms.includes(phrase), `web.lex.flat-sort-tab-label missing '${phrase}'`);
  }

  const cbTextRule = WEB_L2_RULES.find((r) => r.kind === "fact" && r.id === "web.fact.view-state-sorted-combobox-text");
  assert.ok(cbTextRule !== undefined, "Missing FactRule 'web.fact.view-state-sorted-combobox-text'");
  assert.equal(cbTextRule.stratum, 0);

  const verification = core.verifyKnowledgeBase([core.FLUXIQ_GLOBAL_MODEL_V1, FLUXIQ_WEB_L2_PACK], webEnvironment, {
    rejectShadowedRules: true
  });
  assert.equal(verification.ok, true, `Expected 0 verification errors, got: ${JSON.stringify(verification.issues)}`);
  assert.equal(verification.issues.filter((i) => i.severity === "error").length, 0);
});

test("Fix 1a: carousel/hero slide controls are never clicked by nav-category or matching-target rules", async () => {
  const { core, kb } = await loadKb();

  // Case A: Only carousel slide buttons match targetQuery/navCategory -> 0 clicks
  for (const bindings of [
    { targetQuery: "standing desk" },
    { navCategory: "standing desk", targetSection: "standing_desks" }
  ] as const) {
    const events: string[] = [];
    const heroOnlyView = view([
      node("slide-1", { kind: "button", text: "Go to slide 1: Person sitting on cushion at a new 2-leg standing desk" }, ["click"]),
      node("slide-2", { kind: "link", text: "Slide 2: Top standing desk setup" }, ["click"]),
      node("next-slide", { kind: "button", text: "Next slide standing desk" }, ["click"])
    ]);
    await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: {
        id: `goal.carousel-blocked-${"targetQuery" in bindings ? "target" : "nav"}`,
        kind: "achieve_facts",
        inputBindings: bindings,
        facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: "standing_desks" }] } }]
      },
      options: SYMBOLIC_OPTS,
      getView: () => heroOnlyView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        return { ok: true, view: heroOnlyView };
      },
      verifyOffline
    });
    assert.deepEqual(
      events.filter((e) => e.startsWith("click:")),
      [],
      `Carousel slide controls must never be clicked, got ${JSON.stringify(events)}`
    );
  }

  // Case B: Hero slide appears BEFORE real nav link -> clicks real nav link, skips hero slide
  {
    let navigated = false;
    const events: string[] = [];
    const currentView = () =>
      view([
        node("hero-slide", { kind: "button", text: "Go to slide 1: Show new 2-leg standing desk" }, ["click"]),
        node("nav-desks", { kind: "link", text: "Standing desk", ...(navigated ? { current: true } : {}) }, ["click"]),
        node("catalog", { kind: "list", text: "Catalog" }, ["read_list"])
      ]);

    const goal: GoalSpec = {
      id: "goal.carousel-skip-to-nav",
      kind: "sequence",
      inputBindings: { targetQuery: "standing desk" },
      steps: [
        { id: "s1", kind: "achieve_facts", facts: [{ atom: { predicate: "web_target_query_active", args: [{ kind: "literal", value: true }] } }] },
        { id: "s2", kind: "extract_data", fields: ["title"] }
      ]
    };

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal,
      options: SYMBOLIC_OPTS,
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.targetRef === "nav-desks") navigated = true;
        if (req.action === "read_list") {
          return { ok: true, view: currentView(), data: { rows: [{ title: "Desk Pro" }], coverage: { more: false } } };
        }
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });
    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["click:nav-desks", "read_list:catalog"]);
  }
});

test("Fix 1b: video/slide/photo carousel controls never derive pagination or fire click-next-page", async () => {
  const { core, kb } = await loadKb();
  const inferApi = core as unknown as InferApi;

  const mediaView = view([
    node("v-next", { kind: "button", text: "Next video" }, ["click"]),
    node("v-prev", { kind: "button", text: "Previous video" }, ["click"]),
    node("s-next", { kind: "button", text: "Next slide" }, ["click"]),
    node("s-prev", { kind: "button", text: "Previous slide" }, ["click"]),
    node("s-goto", { kind: "button", text: "Go to slide 3" }, ["click"]),
    node("p-next", { kind: "button", text: "Next photo" }, ["click"]),
    node("i-next", { kind: "button", text: "Next image" }, ["click"]),
    node("it-next", { kind: "button", text: "Next item" }, ["click"]),
    node("real-next", { kind: "link", text: "Next page" }, ["click"])
  ]);

  const wm = inferApi.ingestEnvironmentView({
    environment: webEnvironment,
    view: mediaView,
    lexicon: kb.lexicon,
    groundText: inferApi.groundAttributeText
  });
  const inferred = inferApi.runStratifiedInference({ kb, workingMemory: wm });
  const paginationRefs = inferred.derivedFacts
    .filter((f) => f.predicate === "web_pagination_control")
    .map((f) => wm.resolveRef(String(f.args[0]?.nodeId ?? f.args[0]?.value ?? "")));
  assert.deepEqual(paginationRefs, ["real-next"]);

  // End-to-end: after batch_read with coverage.more=true, "Next video" is never clicked
  const events: string[] = [];
  const listWithVideoCarousel = view([
    node("items", { kind: "list", text: "Catalog" }, ["read_list"], [
      node("r1", { kind: "li", text: "Printer A" }),
      node("r2", { kind: "li", text: "Printer B" })
    ]),
    node("next-video", { kind: "button", text: "Next video" }, ["click"]),
    node("next-slide", { kind: "button", text: "Next slide" }, ["click"])
  ]);

  await core.runSymbolicFluxNode({
    environment: webEnvironment,
    kb,
    goal: { id: "goal.no-video-pagination", kind: "extract_data", fields: ["title"], extraction: { batchLimit: 2 } },
    options: SYMBOLIC_OPTS,
    getView: () => listWithVideoCarousel,
    dispatch: async (req) => {
      events.push(`${req.action}:${req.targetRef ?? ""}`);
      if (req.action === "read_list") {
        return { ok: true, view: listWithVideoCarousel, data: { rows: [{ title: "Printer A" }], coverage: { more: true } } };
      }
      return { ok: true, view: listWithVideoCarousel };
    },
    verifyOffline
  });
  assert.deepEqual(events.filter((e) => e.startsWith("click:")), []);
});

test("Fix 2: never clicks field or field[search] input boxes as search-submit or matching-target", async () => {
  const { core, kb } = await loadKb();

  // Case A: After typing searchQuery into field[search] with offers_action click, never clicks the input box
  {
    let typed = false;
    const events: string[] = [];
    const currentView = () =>
      view([
        node(
          "search-input",
          { kind: "field[search]", name: "Search", placeholder: "Search all categories", value: typed ? "dutch oven" : "" },
          ["click", "type", "clear"]
        ),
        node(
          "plain-input",
          { kind: "field", name: "Search", text: "dutch oven", value: "dutch oven" },
          ["click", "type", "clear"]
        )
      ]);

    await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: {
        id: "goal.never-click-search-input",
        kind: "achieve_facts",
        inputBindings: { searchQuery: "dutch oven", targetQuery: "dutch oven" },
        facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: "search_results" }] } }]
      },
      options: SYMBOLIC_OPTS,
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.action === "type" && req.targetRef === "search-input") typed = true;
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });

    assert.equal(events.includes("type:search-input"), true, `Expected type on search-input, got ${JSON.stringify(events)}`);
    assert.deepEqual(
      events.filter((e) => e.startsWith("click:")),
      [],
      `Must never click field or field[search] inputs, got ${JSON.stringify(events)}`
    );
  }

  // Case B: Empty search results with search field placeholder "Search everywhere" never clicks field as widen-search-scope
  {
    const events: string[] = [];
    const emptyView = view([
      node("search-box", { kind: "field[search]", placeholder: "Search everywhere", value: "dutch oven" }, ["click", "type"]),
      node("empty-msg", { kind: "p", text: "No results found" })
    ]);
    await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: {
        id: "goal.never-click-field-widen",
        kind: "achieve_facts",
        inputBindings: { searchQuery: "dutch oven" },
        facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: "search_results" }] } }]
      },
      options: SYMBOLIC_OPTS,
      getView: () => emptyView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        return { ok: true, view: emptyView };
      },
      verifyOffline
    });
    assert.deepEqual(events.filter((e) => e.startsWith("click:")), []);
  }
});

test("Fix 3: flat sort option buttons never ping-pong, while closed/labeled sort triggers still open", async () => {
  const { core, kb } = await loadKb();

  const sortGoal = (id: string, sortOption: string): GoalSpec => ({
    id,
    kind: "sequence",
    inputBindings: { sortOption },
    steps: [
      { id: "s1", kind: "achieve_facts", facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: "sorted_results" }] } }] },
      { id: "s2", kind: "extract_data", fields: ["title"] }
    ]
  });

  // Case A: Flat sort option buttons without closed=true or "Sort" label -> 0 clicks when sortOption is absent
  {
    const events: string[] = [];
    const flatTabsView = view([
      node("tab-popular", { kind: "button", text: "Popular" }, ["click"]),
      node("tab-top-rated", { kind: "button", text: "Top rated" }, ["click"]),
      node("tab-featured", { kind: "button", text: "Featured" }, ["click"]),
      node("tab-best-selling", { kind: "button", text: "Best selling" }, ["click"]),
      node("tab-newest", { kind: "button", text: "Newest" }, ["click"]),
      node("catalog", { kind: "list", text: "Products" }, ["read_list"])
    ]);

    await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: sortGoal("goal.no-flat-sort-pingpong", "Price: Low to High"),
      options: SYMBOLIC_OPTS,
      getView: () => flatTabsView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        return { ok: true, view: flatTabsView };
      },
      verifyOffline
    });
    assert.deepEqual(
      events.filter((e) => e.startsWith("click:")),
      [],
      `Flat sort tabs must not ping-pong as dropdown triggers, got ${JSON.stringify(events)}`
    );
  }

  // Case B: Explicitly closed dropdown button ("Featured", closed: true) STILL opens and selects Price: Low to High
  {
    let open = false;
    let active = "Featured";
    const events: string[] = [];
    const currentView = () =>
      view([
        node("sort-btn", { kind: "button", text: active, ...(open ? { open: true } : { closed: true }) }, ["click"]),
        ...(open
          ? [
              node("opt-feat", { kind: "button", text: "Featured" }, ["click"]),
              node("opt-low", { kind: "button", text: "Price: Low to High" }, ["click"])
            ]
          : []),
        node("catalog", { kind: "list", text: "Products" }, ["read_list"])
      ]);

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: sortGoal("goal.closed-flat-label-dropdown", "Price: Low to High"),
      options: SYMBOLIC_OPTS,
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.targetRef === "sort-btn") open = true;
        if (req.targetRef === "opt-low") {
          active = "Price: Low to High";
          open = false;
        }
        if (req.action === "read_list") {
          return { ok: true, view: currentView(), data: { rows: [{ title: "Board A" }], coverage: { more: false } } };
        }
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });
    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["click:sort-btn", "click:opt-low", "read_list:catalog"]);
  }

  // Case C: Explicitly labeled "Sort by" trigger button carrying "Popular" STILL opens and selects Price: Low to High
  {
    let open = false;
    let active = "Popular";
    const events: string[] = [];
    const currentView = () =>
      view([
        node("sort-btn", { kind: "button", name: "Sort by", text: active, ...(open ? { open: true } : {}) }, ["click"]),
        ...(open
          ? [
              node("opt-pop", { kind: "menuitem", text: "Popular" }, ["click"]),
              node("opt-low", { kind: "menuitem", text: "Price: Low to High" }, ["click"])
            ]
          : []),
        node("catalog", { kind: "list", text: "Products" }, ["read_list"])
      ]);

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: sortGoal("goal.explicit-sort-by-trigger", "Price: Low to High"),
      options: SYMBOLIC_OPTS,
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.targetRef === "sort-btn") open = true;
        if (req.targetRef === "opt-low") {
          active = "Price: Low to High";
          open = false;
        }
        if (req.action === "read_list") {
          return { ok: true, view: currentView(), data: { rows: [{ title: "Board B" }], coverage: { more: false } } };
        }
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });
    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["click:sort-btn", "click:opt-low", "read_list:catalog"]);
  }

  // Case D: Native <select> and ARIA <combobox> starting at "Featured" / "Popular" still sort cleanly
  {
    let val = "Featured";
    const events: string[] = [];
    const currentView = () =>
      view([
        node("sort-sel", { kind: "select", name: "Sort by", value: val, options: ["Featured", "Price: Low to High"] }, ["select"]),
        node("catalog", { kind: "list", text: "Products" }, ["read_list"])
      ]);
    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: sortGoal("goal.select-featured-sort", "Price: Low to High"),
      options: SYMBOLIC_OPTS,
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.action === "select" && req.targetRef === "sort-sel") val = String(req.params.option ?? "");
        if (req.action === "read_list") {
          return { ok: true, view: currentView(), data: { rows: [{ title: "Board C" }], coverage: { more: false } } };
        }
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });
    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["select:sort-sel", "read_list:catalog"]);
  }
});

test("Fix 4: combobox or button trigger displaying 'Sort by:Lowest Price' asserts sorted_results without re-clicking", async () => {
  const { core, kb } = await loadKb();

  const sortGoal = (id: string, sortOption: string): GoalSpec => ({
    id,
    kind: "sequence",
    inputBindings: { sortOption },
    steps: [
      { id: "s1", kind: "achieve_facts", facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: "sorted_results" }] } }] },
      { id: "s2", kind: "extract_data", fields: ["title"] }
    ]
  });

  // Case A: combobox whose text changes from "Sort by:Featured Items" -> "Sort by:Lowest Price" (no value attr)
  // opens menu, picks "Lowest Price", then immediately latches sorted_results and extracts without re-clicking the combobox
  {
    let open = false;
    let label = "Sort by:Featured Items";
    const events: string[] = [];
    const currentView = () =>
      view([
        node("sort-cb", { kind: "combobox", text: label, ...(open ? { open: true } : { closed: true }) }, ["click"]),
        ...(open
          ? [
              node("opt-feat", { kind: "option", text: "Featured Items" }, ["click"]),
              node("opt-low", { kind: "option", text: "Lowest Price" }, ["click"])
            ]
          : []),
        node("catalog", { kind: "list", text: "Products" }, ["read_list"])
      ]);

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: sortGoal("goal.combobox-text-sort-latch", "Lowest Price"),
      options: SYMBOLIC_OPTS,
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.targetRef === "sort-cb") open = true;
        if (req.targetRef === "opt-low") {
          label = "Sort by:Lowest Price";
          open = false;
        }
        if (req.action === "read_list") {
          return { ok: true, view: currentView(), data: { rows: [{ title: "GPU A" }], coverage: { more: false } } };
        }
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });
    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["click:sort-cb", "click:opt-low", "read_list:catalog"]);
  }

  // Case B: already-sorted combobox and button triggers carrying "Sort by:Lowest Price" latch sorted_results directly with 0 clicks
  for (const kind of ["combobox", "button"] as const) {
    const events: string[] = [];
    const sortedView = view([
      node("sort-trigger", { kind, text: "Sort by:Lowest Price" }, ["click"]),
      node("catalog", { kind: "list", text: "Products" }, ["read_list"])
    ]);

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: sortGoal(`goal.already-sorted-trigger-${kind}`, "Lowest Price"),
      options: SYMBOLIC_OPTS,
      getView: () => sortedView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.action === "read_list") {
          return { ok: true, view: sortedView, data: { rows: [{ title: "GPU B" }], coverage: { more: false } } };
        }
        return { ok: true, view: sortedView };
      },
      verifyOffline
    });
    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["read_list:catalog"]);
  }

  // Case C: combobox inside a repeating record MUST NOT falsely latch sorted_results
  {
    let sorted = false;
    const events: string[] = [];
    const currentView = () =>
      view([
        node("real-sort", { kind: "select", name: "Sort by", value: sorted ? "Lowest Price" : "Featured Items", options: ["Featured Items", "Lowest Price"] }, ["select"]),
        node("catalog", { kind: "list", text: "Products" }, ["read_list"], [
          node("row-1", { kind: "li" }, [], [
            node("row-1-cb", { kind: "combobox", text: "Sort by:Lowest Price" }, ["click"])
          ]),
          node("row-2", { kind: "li" }, [], [
            node("row-2-cb", { kind: "combobox", text: "Sort by:Featured Items" }, ["click"])
          ])
        ])
      ]);

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: sortGoal("goal.combobox-record-guard", "Lowest Price"),
      options: SYMBOLIC_OPTS,
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.action === "select" && req.targetRef === "real-sort") sorted = true;
        if (req.action === "read_list") {
          return { ok: true, view: currentView(), data: { rows: [{ title: "GPU C" }], coverage: { more: false } } };
        }
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });
    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["select:real-sort", "read_list:catalog"]);
  }
});
