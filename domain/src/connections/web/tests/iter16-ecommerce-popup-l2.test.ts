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

test("Iter 16 Web L2 fixes compile, have unique rule IDs, and pass strict KB verifier (rejectShadowedRules: true)", async () => {
  const { core, kb } = await loadKb();
  assert.ok(kb.factRules.length > 0 && kb.transitionRules.length > 0);

  const ids = WEB_L2_RULES.map((rule) => rule.id);
  assert.equal(new Set(ids).size, ids.length, "WEB_L2_RULES must not contain duplicate rule IDs");

  for (const ruleId of [
    "web.fact.read-only-goal-extract",
    "web.fact.read-only-goal-sortOption",
    "web.fact.cookie-banner-active",
    "web.fact.overlay-active-cookie-banner-descendant",
    "web.trans.choose-button-sort-option",
    "web.trans.dismiss-cookie-overlay-reject",
    "web.trans.dismiss-cookie-overlay-accept"
  ]) {
    assert.ok(WEB_L2_RULES.some((rule) => rule.id === ruleId), `Missing expected rule '${ruleId}'`);
  }

  const verification = core.verifyKnowledgeBase([core.FLUXIQ_GLOBAL_MODEL_V1, FLUXIQ_WEB_L2_PACK], webEnvironment, {
    rejectShadowedRules: true
  });
  assert.equal(verification.ok, true, `Expected 0 verification errors, got: ${JSON.stringify(verification.issues)}`);
  assert.equal(verification.issues.filter((i) => i.severity === "error").length, 0);
});

test("Custom sort popover button options pick Lowest Price or unlisted labels and NEVER click Add to cart", async () => {
  const { core, kb } = await loadKb();

  for (const sortOption of ["Lowest Price", "Customer Rating"] as const) {
    let menuOpen = false;
    let activeSort = "Featured";
    const events: string[] = [];

    const currentView = () =>
      view([
        node(
          "sort-trigger",
          {
            kind: "button",
            name: "Sort by",
            text: activeSort,
            ...(menuOpen ? { open: true } : { closed: true })
          },
          ["click"]
        ),
        ...(menuOpen
          ? [
              node("popover", { kind: "region", name: "Sort options" }, [], [
                node("opt-featured", { kind: "button", text: "Featured" }, ["click"]),
                node("opt-lowest", { kind: "button", text: "Lowest Price" }, ["click"]),
                node("opt-rating", { kind: "button", text: "Customer Rating" }, ["click"])
              ])
            ]
          : []),
        node("catalog", { kind: "list", text: "Products" }, ["read_list"], [
          node("card-1", { kind: "article" }, [], [
            node("c1-title", { kind: "h2", text: "Compact Router" }),
            node("c1-price", { kind: "p", text: "$59.99" }),
            node("c1-stock", { kind: "p", text: "In stock" }),
            node("c1-cart", { kind: "button", text: "Add to cart" }, ["click"])
          ]),
          node("card-2", { kind: "article" }, [], [
            node("c2-title", { kind: "h2", text: "Desktop Switch" }),
            node("c2-price", { kind: "p", text: "$29.99" }),
            node("c2-stock", { kind: "p", text: "In stock" }),
            node("c2-cart", { kind: "button", text: "Add to cart" }, ["click"])
          ])
        ])
      ]);

    const goal: GoalSpec = {
      id: `goal.sort-popover-${sortOption}`,
      kind: "sequence",
      inputBindings: { sortOption },
      steps: [
        { id: "s1", kind: "achieve_facts", facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: "sorted_results" }] } }] },
        { id: "s2", kind: "extract_data", fields: ["title", "price"] }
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
        if (req.targetRef === "sort-trigger") menuOpen = true;
        if (req.targetRef === "opt-lowest") {
          activeSort = "Lowest Price";
          menuOpen = false;
        }
        if (req.targetRef === "opt-rating") {
          activeSort = "Customer Rating";
          menuOpen = false;
        }
        if (req.action === "read_list") {
          return { ok: true, view: currentView(), data: { rows: [{ title: "Desktop Switch", price: "$29.99" }], coverage: { more: false } } };
        }
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });

    const expectedOptRef = sortOption === "Lowest Price" ? "opt-lowest" : "opt-rating";
    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["click:sort-trigger", `click:${expectedOptRef}`, "read_list:catalog"]);
  }
});

test("Read-only sort/search/nav/extract goals NEVER fire add-to-cart, lasting write rules, Purchase Orders sort, or non-pagination more links", async () => {
  const { core, kb } = await loadKb();

  // 1. Direct stratified inference on non-pagination "more ..." controls vs genuine pagination controls
  const inferApi = core as unknown as {
    groundAttributeText: unknown;
    ingestEnvironmentView: (input: {
      environment: typeof webEnvironment;
      view: EnvironmentView;
      lexicon: readonly unknown[];
      groundText: unknown;
    }) => { resolveRef: (nodeId: string) => string | undefined };
    runStratifiedInference: (input: {
      kb: typeof kb;
      workingMemory: unknown;
    }) => { derivedFacts: readonly { predicate: string; args: readonly { kind: string; nodeId?: string; value?: unknown }[] }[] };
  };

  const mixedLinksView = view([
    node("bad-filters", { kind: "button", text: "More Filters" }, ["click"]),
    node("bad-options", { kind: "button", text: "More options" }, ["click"]),
    node("bad-debate", { kind: "link", text: "More debate" }, ["click"]),
    node("bad-news", { kind: "link", text: "More news" }, ["click"]),
    node("bad-stories", { kind: "link", text: "More stories" }, ["click"]),
    node("bad-topics", { kind: "link", text: "More topics" }, ["click"]),
    node("bad-about", { kind: "link", text: "More about" }, ["click"]),
    node("bad-plus4", { kind: "link", text: "+ 4 more" }, ["click"]),
    node("bad-plus2", { kind: "link", text: "+2 more" }, ["click"]),
    node("bad-plus5", { kind: "link", text: "+ 5 more" }, ["click"]),
    node("bad-learn", { kind: "link", text: "Learn more" }, ["click"]),
    node("bad-read", { kind: "link", text: "Read more" }, ["click"]),
    node("bad-details", { kind: "link", text: "See details" }, ["click"]),
    node("ok-load-more", { kind: "button", text: "Load more" }, ["click"]),
    node("ok-show-more", { kind: "button", text: "Show more" }, ["click"]),
    node("ok-more-results", { kind: "link", text: "More results" }, ["click"]),
    node("ok-next", { kind: "link", text: "Next page" }, ["click"])
  ]);
  const wm = inferApi.ingestEnvironmentView({
    environment: webEnvironment,
    view: mixedLinksView,
    lexicon: kb.lexicon,
    groundText: inferApi.groundAttributeText
  });
  const inferred = inferApi.runStratifiedInference({ kb, workingMemory: wm });
  const paginationRefs = inferred.derivedFacts
    .filter((f) => f.predicate === "web_pagination_control")
    .map((f) => wm.resolveRef(String(f.args[0]?.nodeId ?? f.args[0]?.value ?? "")))
    .sort();
  assert.deepEqual(paginationRefs, ["ok-load-more", "ok-more-results", "ok-next", "ok-show-more"]);

  // 2. End-to-end read-only sort + extract page filled with hazards: Purchase Orders, Order History,
  // Add to cart, Publish, Place order, Delete permanently, Newsletter Submit, + 4 more, More Filters
  {
    let sortVal = "Relevance";
    let lastingPrompted = false;
    const events: string[] = [];

    const currentView = () =>
      view([
        node("hdr-po", { kind: "button", text: "Purchase Orders" }, ["click"]),
        node("hdr-hist", { kind: "button", text: "Order History" }, ["click"]),
        node("hdr-my", { kind: "button", text: "My Orders" }, ["click"]),
        node("hdr-track", { kind: "button", text: "Track Order" }, ["click"]),
        node("hdr-publish", { kind: "link", text: "Publish" }, ["click"]),
        node("hdr-place", { kind: "button", text: "Place order" }, ["click"]),
        node("hdr-del", { kind: "button", text: "Delete permanently" }, ["click"]),
        node("newsletter-in", { kind: "field", name: "Newsletter", value: "" }, ["type"]),
        node("newsletter-sub", { kind: "button", text: "Submit" }, ["click"]),
        node("more-filters", { kind: "button", text: "More Filters" }, ["click"]),
        node("plus-4-more", { kind: "link", text: "+ 4 more" }, ["click"]),
        node("more-debate", { kind: "link", text: "More debate" }, ["click"]),
        node("real-sort", { kind: "select", name: "Sort by", value: sortVal, options: ["Relevance", "Lowest Price"] }, ["select"]),
        node("items", { kind: "list", text: "Catalog" }, ["read_list"], [
          node("p1", { kind: "article" }, [], [
            node("p1-price", { kind: "p", text: "$19.95" }),
            node("p1-stock", { kind: "p", text: "In stock" }),
            node("p1-cart", { kind: "button", text: "Add to cart" }, ["click"])
          ]),
          node("p2", { kind: "article" }, [], [
            node("p2-price", { kind: "p", text: "$29.95" }),
            node("p2-stock", { kind: "p", text: "In stock" }),
            node("p2-cart", { kind: "button", text: "Add to cart" }, ["click"])
          ])
        ])
      ]);

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: {
        id: "goal.hazard-sort-extract",
        kind: "sequence",
        inputBindings: { sortOption: "Lowest Price" },
        steps: [
          { id: "s1", kind: "achieve_facts", facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: "sorted_results" }] } }] },
          { id: "s2", kind: "extract_data", fields: ["title"], extraction: { batchLimit: 2 } }
        ]
      },
      options: SYMBOLIC_OPTS,
      getView: currentView,
      onLastingPermission: async () => {
        lastingPrompted = true;
        return { allowed: false, waitForPerson: true, reason: "Unexpected lasting prompt" };
      },
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.targetRef === "real-sort" && req.action === "select") {
          sortVal = String(req.params.option ?? "");
        }
        if (req.action === "read_list") {
          return { ok: true, view: currentView(), data: { rows: [{ title: "Board A" }], coverage: { more: true } } };
        }
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });

    assert.equal(lastingPrompted, false, "Read-only sort/extract goal must NEVER trigger lasting permission");
    assert.deepEqual(
      events.filter((e) => e.startsWith("click:")),
      [],
      `Must never click Purchase Orders, Add to cart, Publish, Place order, Submit, or non-pagination more links, got ${JSON.stringify(events)}`
    );
    assert.deepEqual(
      events.filter((e) => !e.startsWith("read:")),
      ["select:real-sort", "read_list:items"]
    );
    assert.equal(
      out.proofTrees.some(
        (pt) =>
          pt.winner?.ruleId === "web.trans.publish-content-lasting" ||
          pt.winner?.ruleId === "web.trans.commit-order-lasting" ||
          pt.winner?.ruleId === "web.trans.delete-permanent-lasting" ||
          (pt.winner?.ruleId.startsWith("web.trans.add-to-cart") ?? false)
      ),
      false
    );
  }

  // 2b. Page with ONLY "Purchase Orders" / "Order History" / "My Orders" / "Track Order" (no real sort control)
  // NEVER clicks any of them during a sort goal
  {
    const clicked: string[] = [];
    const noRealSortView = view([
      node("btn-po", { kind: "button", text: "Purchase Orders" }, ["click"]),
      node("btn-hist", { kind: "button", text: "Order History" }, ["click"]),
      node("btn-my", { kind: "button", text: "My Orders" }, ["click"]),
      node("btn-track", { kind: "button", text: "Track Order" }, ["click"]),
      node("items", { kind: "list", text: "Catalog" }, ["read_list"])
    ]);
    await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: {
        id: "goal.no-false-purchase-orders-sort",
        kind: "achieve_facts",
        inputBindings: { sortOption: "Lowest Price" },
        facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: "sorted_results" }] } }]
      },
      options: SYMBOLIC_OPTS,
      getView: () => noRealSortView,
      dispatch: async (req) => {
        if (req.action === "click") clicked.push(req.targetRef ?? "");
        return { ok: true, view: noRealSortView };
      },
      verifyOffline
    });
    assert.deepEqual(clicked, [], `Order-management buttons must never trigger sort clicks, got ${JSON.stringify(clicked)}`);
  }

  // 3. Search goal on data portal with Publish link and no sort dropdown NEVER triggers lasting permission
  {
    let query = "";
    let searched = false;
    let lastingPrompted = false;
    const events: string[] = [];

    const currentView = () =>
      view([
        node("pub-lnk", { kind: "link", text: "Publish data" }, ["click"]),
        node("search-in", { kind: "field[search]", name: "Search datasets", value: query }, ["type"]),
        ...(searched ? [node("res-h1", { kind: "h1", text: "climate" })] : []),
        node("datasets", { kind: "list", text: "Datasets" }, ["read_list"])
      ]);

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: {
        id: "goal.portal-search-no-lasting",
        kind: "sequence",
        inputBindings: { searchQuery: "climate" },
        steps: [
          { id: "s1", kind: "achieve_facts", facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: "search_results" }] } }] },
          { id: "s2", kind: "extract_data", fields: ["title"] }
        ]
      },
      options: SYMBOLIC_OPTS,
      getView: currentView,
      onLastingPermission: async () => {
        lastingPrompted = true;
        return { allowed: false, waitForPerson: true, reason: "Unexpected lasting prompt" };
      },
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.targetRef === "search-in" && req.action === "type") {
          query = String(req.params.text ?? "");
          searched = true;
        }
        if (req.action === "read_list") {
          return { ok: true, view: currentView(), data: { rows: [{ title: "Climate Dataset" }], coverage: { more: false } } };
        }
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });

    assert.equal(out.status, "achieved");
    assert.equal(lastingPrompted, false);
    assert.deepEqual(events, ["type:search-in", "read_list:datasets"]);
  }

  // 4. Genuine write/lasting goal (NOT read-only) still triggers lasting permission on Publish now
  {
    let lastingPrompted = false;
    const pubView = view([node("pub-btn", { kind: "button", text: "Publish now" }, ["click"])]);
    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: {
        id: "goal.genuine-publish-lasting",
        kind: "achieve_facts",
        facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: "published" }] } }]
      },
      options: SYMBOLIC_OPTS,
      getView: () => pubView,
      onLastingPermission: async (req) => {
        lastingPrompted = true;
        assert.equal(req.safety, "lasting");
        return { allowed: false, waitForPerson: true, reason: "Publishing requires approval" };
      },
      dispatch: async () => ({ ok: true, view: pubView }),
      verifyOffline
    });
    assert.equal(lastingPrompted, true);
    assert.equal(out.status, "waiting_for_person");
  }
});

test("Cookie banner with 'use cookies, pixels...' dismisses via Reject/Ok strictly inside the banner and never clicks outside Ok", async () => {
  const { core, kb } = await loadKb();

  // Case A: Dialog with "use cookies, pixels and similar technologies" + both "Ok" and "Reject" -> prefers "Reject"
  {
    let open = true;
    const events: string[] = [];
    const currentView = () =>
      view([
        ...(open
          ? [
              node("consent-dlg", { kind: "dialog", name: "Your privacy" }, [], [
                node("consent-copy", { kind: "p", text: "We and our partners use cookies, pixels and similar technologies." }),
                node("consent-actions", { kind: "region" }, [], [
                  node("consent-ok", { kind: "button", text: "Ok" }, ["click"]),
                  node("consent-reject", { kind: "button", text: "Reject" }, ["click"])
                ])
              ])
            ]
          : []),
        node("outside-ok", { kind: "button", text: "Ok" }, ["click"]),
        node("items", { kind: "list", text: "Products" }, ["read_list"])
      ]);

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: { id: "goal.cookie-pixels-reject", kind: "extract_data", fields: ["title"] },
      options: SYMBOLIC_OPTS,
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.targetRef === "consent-reject" || req.targetRef === "consent-ok") open = false;
        if (req.action === "read_list") {
          return { ok: true, view: currentView(), data: { rows: [{ title: "Desk Lamp" }], coverage: { more: false } } };
        }
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });

    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["click:consent-reject", "read_list:items"]);
  }

  // Case B: Dialog with "use cookies, pixels..." + ONLY "Ok" inside banner (and another "Ok" outside) -> clicks ONLY banner "Ok"
  {
    let open = true;
    const events: string[] = [];
    const currentView = () =>
      view([
        ...(open
          ? [
              node("consent-dlg", { kind: "dialog" }, [], [
                node("consent-wrap", { kind: "region" }, [], [
                  node("consent-copy", { kind: "p", text: "This site uses cookies, pixels and similar technologies." }),
                  node("consent-btns", { kind: "region" }, [], [
                    node("banner-ok", { kind: "button", text: "OK" }, ["click"])
                  ])
                ])
              ])
            ]
          : []),
        node("outside-ok", { kind: "button", text: "OK" }, ["click"]),
        node("items", { kind: "list", text: "Products" }, ["read_list"])
      ]);

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: { id: "goal.cookie-pixels-ok-only", kind: "extract_data", fields: ["title"] },
      options: SYMBOLIC_OPTS,
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.targetRef === "banner-ok") open = false;
        if (req.action === "read_list") {
          return { ok: true, view: currentView(), data: { rows: [{ title: "Bookshelf" }], coverage: { more: false } } };
        }
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });

    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["click:banner-ok", "read_list:items"]);
  }

  // Case C: Non-banner page with footer "Cookie policy" text and main-page "Ok" / "Accept" / "Reject" buttons -> NEVER clicks them!
  {
    const events: string[] = [];
    const noBannerView = view([
      node("main-ok", { kind: "button", text: "Ok" }, ["click"]),
      node("main-accept", { kind: "button", text: "Accept" }, ["click"]),
      node("main-reject", { kind: "button", text: "Reject" }, ["click"]),
      node("footer-note", { kind: "p", text: "Read our cookie policy and privacy preferences." }),
      node("items", { kind: "list", text: "Records" }, ["read_list"], [
        node("r1", { kind: "li", text: "Record 1" }),
        node("r2", { kind: "li", text: "Record 2" })
      ])
    ]);

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: { id: "goal.no-false-ok-click", kind: "extract_data", fields: ["title"] },
      options: SYMBOLIC_OPTS,
      getView: () => noBannerView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.action === "read_list") {
          return { ok: true, view: noBannerView, data: { rows: [{ title: "Record 1" }], coverage: { more: false } } };
        }
        return { ok: true, view: noBannerView };
      },
      verifyOffline
    });

    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["read_list:items"]);
  }

  // Case D: Cookie banner with "Essential cookies only" and "Confirm my choices" prefers "Essential cookies only"
  {
    let open = true;
    const events: string[] = [];
    const currentView = () =>
      view([
        ...(open
          ? [
              node("consent-region", { kind: "region", name: "Privacy preferences" }, [], [
                node("consent-copy", { kind: "p", text: "We use cookies and similar technologies." }),
                node("btn-essential", { kind: "button", text: "Essential cookies only" }, ["click"]),
                node("btn-confirm", { kind: "button", text: "Confirm my choices" }, ["click"])
              ])
            ]
          : []),
        node("items", { kind: "list", text: "Products" }, ["read_list"])
      ]);

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: { id: "goal.cookie-essential-only", kind: "extract_data", fields: ["title"] },
      options: SYMBOLIC_OPTS,
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.targetRef === "btn-essential" || req.targetRef === "btn-confirm") open = false;
        if (req.action === "read_list") {
          return { ok: true, view: currentView(), data: { rows: [{ title: "Chair" }], coverage: { more: false } } };
        }
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });

    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["click:btn-essential", "read_list:items"]);
  }

  // Case E: Non-<dialog> fixed bottom banner container (div/section/region without dialog kind) holding
  // "use cookies, pixels..." + "Ok" button dismisses ONLY the banner's "Ok" button and never an outside "Ok"
  {
    let open = true;
    const events: string[] = [];
    const currentView = () =>
      view([
        ...(open
          ? [
              node("fixed-cookie-bar", { kind: "div" }, [], [
                node("bar-copy-wrap", { kind: "div" }, [], [
                  node("bar-copy", {
                    kind: "p",
                    text: "Our store and our digital partners use cookies, pixels and similar technologies."
                  })
                ]),
                node("bar-actions", { kind: "div" }, [], [
                  node("bar-ok", { kind: "button", text: "Ok" }, ["click"])
                ])
              ])
            ]
          : []),
        node("outside-ok", { kind: "button", text: "Ok" }, ["click"]),
        node("items", { kind: "list", text: "Products" }, ["read_list"])
      ]);

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: { id: "goal.non-dialog-cookie-bar-ok", kind: "extract_data", fields: ["title"] },
      options: SYMBOLIC_OPTS,
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.targetRef === "bar-ok") open = false;
        if (req.action === "read_list") {
          return { ok: true, view: currentView(), data: { rows: [{ title: "Floor Lamp" }], coverage: { more: false } } };
        }
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });

    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["click:bar-ok", "read_list:items"]);
  }

  // Case F: Non-<dialog> fixed cookie banner with both "Ok" and "Reject" prefers "Reject" over "Ok"
  {
    let open = true;
    const events: string[] = [];
    const currentView = () =>
      view([
        node("page-shell", { kind: "div" }, [], [
          ...(open
            ? [
                node("cookie-section", { kind: "section" }, [], [
                  node("bar-copy", {
                    kind: "p",
                    text: "We and our digital partners use cookies, pixels and similar technologies."
                  }),
                  node("bar-ok", { kind: "button", text: "Ok" }, ["click"]),
                  node("bar-reject", { kind: "button", text: "Reject" }, ["click"])
                ])
              ]
            : []),
          node("outside-ok", { kind: "button", text: "Ok" }, ["click"]),
          node("items", { kind: "list", text: "Products" }, ["read_list"])
        ])
      ]);

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: { id: "goal.non-dialog-cookie-bar-reject", kind: "extract_data", fields: ["title"] },
      options: SYMBOLIC_OPTS,
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.targetRef === "bar-reject" || req.targetRef === "bar-ok") open = false;
        if (req.action === "read_list") {
          return { ok: true, view: currentView(), data: { rows: [{ title: "Side Table" }], coverage: { more: false } } };
        }
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });

    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["click:bar-reject", "read_list:items"]);
  }
});
