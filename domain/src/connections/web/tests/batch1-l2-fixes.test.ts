import assert from "node:assert/strict";
import { test } from "node:test";
import type { GoalSpec } from "@fluxiq/contracts/connections";
import type { EnvironmentNode, EnvironmentView } from "@fluxiq/contracts/environment-nodes";
import { webEnvironment } from "../../../environment";
import {
  FLUXIQ_WEB_L2_PACK,
  loadCoreConnectionsRuntime,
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

test("Batch 1 L2 fixes pass strict KB verification (rejectShadowedRules: true) with unique rule IDs", async () => {
  const { core, kb } = await loadKb();
  assert.ok(kb.factRules.length > 0 && kb.transitionRules.length > 0);

  const ids = WEB_L2_RULES.map((rule) => rule.id);
  assert.equal(new Set(ids).size, ids.length, "WEB_L2_RULES must not contain duplicate rule IDs");
  assert.equal(
    WEB_L2_RULES.some((rule) => rule.id === "web.trans.click-next-page-link"),
    false,
    "0-read pagination fallback web.trans.click-next-page-link must be removed"
  );

  const verification = core.verifyKnowledgeBase([core.FLUXIQ_GLOBAL_MODEL_V1, FLUXIQ_WEB_L2_PACK], webEnvironment, {
    rejectShadowedRules: true
  });
  assert.equal(verification.ok, true, `Expected 0 verification errors, got: ${JSON.stringify(verification.issues)}`);
  assert.equal(verification.issues.filter((i) => i.severity === "error").length, 0);

  const navDetails = WEB_L2_LEXICON.find((entry) => entry.id === "web.lex.nav-details");
  assert.ok(navDetails !== undefined);
  for (const phrase of ["what's next", "whats next", "next steps", "next section", "next chapter", "next topic"]) {
    assert.ok(navDetails.surfaceForms.includes(phrase), `web.lex.nav-details missing '${phrase}'`);
  }
});

test("Fix 1: never clicks next_page before batch_read, while post-read pagination still advances", async () => {
  const { core, kb } = await loadKb();

  // Case 1a: page has NO extractable list and a genuine Next link -> 0 clicks, stops cleanly
  {
    const events: string[] = [];
    const noListView = view([
      node("h", { kind: "h1", text: "Document Index" }),
      node("next-btn", { kind: "link", text: "Next" }, ["click"]),
      node("next-page", { kind: "link", text: "Next page" }, ["click"])
    ]);
    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: { id: "goal.no-zero-read-pagination", kind: "extract_data", fields: ["title"] },
      options: SYMBOLIC_OPTS,
      getView: () => noListView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        return { ok: true, view: noListView };
      },
      verifyOffline
    });
    assert.notEqual(out.status, "achieved");
    assert.deepEqual(
      events.filter((e) => e.startsWith("click:") || e.startsWith("next_page:")),
      [],
      `Must never click pagination before reading a list, got ${JSON.stringify(events)}`
    );
  }

  // Case 1b: page WITH an extractable list reads page 1 first, then clicks Next via click-next-page-link-after-read
  {
    let page = 1;
    const events: string[] = [];
    const currentView = () =>
      view([
        node("records", { kind: "table", text: `Page ${String(page)}` }, ["read_list"], [
          node(`r1-${String(page)}`, { kind: "row", text: `Entry ${String(page)}A` }),
          node(`r2-${String(page)}`, { kind: "row", text: `Entry ${String(page)}B` })
        ]),
        ...(page === 1 ? [node("next-lnk", { kind: "link", text: "Next" }, ["click"])] : [])
      ]);
    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: { id: "goal.post-read-pagination", kind: "extract_data", fields: ["title"], extraction: { batchLimit: 2 } },
      options: SYMBOLIC_OPTS,
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.action === "read_list") {
          return {
            ok: true,
            view: currentView(),
            data: { rows: [{ title: `Entry ${String(page)}A` }], coverage: { more: page === 1 } }
          };
        }
        if (req.action === "click" && req.targetRef === "next-lnk") {
          page = 2;
          return { ok: true, view: currentView() };
        }
        return { ok: false, error: `Unexpected ${req.action}:${req.targetRef ?? ""}` };
      },
      verifyOffline
    });
    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["read_list:records", "click:next-lnk", "read_list:records"]);
  }
});

test("Fix 2: doc TOC phrases ('What's next', 'Next steps', 'Next section/chapter/topic') never derive pagination", async () => {
  const { core, kb } = await loadKb();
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

  const docView = view([
    node("toc-1", { kind: "link", text: "What's next" }, ["click"]),
    node("toc-2", { kind: "link", text: "What\u2019s next?" }, ["click"]),
    node("toc-3", { kind: "link", text: "Whats next" }, ["click"]),
    node("toc-4", { kind: "link", text: "Next steps" }, ["click"]),
    node("toc-5", { kind: "link", text: "Next section" }, ["click"]),
    node("toc-6", { kind: "link", text: "Next chapter" }, ["click"]),
    node("toc-7", { kind: "link", text: "Next topic" }, ["click"]),
    node("real-next", { kind: "link", text: "Next page" }, ["click"])
  ]);
  const wm = inferApi.ingestEnvironmentView({
    environment: webEnvironment,
    view: docView,
    lexicon: kb.lexicon,
    groundText: inferApi.groundAttributeText
  });
  const inferred = inferApi.runStratifiedInference({ kb, workingMemory: wm });
  const paginationRefs = inferred.derivedFacts
    .filter((f) => f.predicate === "web_pagination_control")
    .map((f) => wm.resolveRef(String(f.args[0]?.nodeId ?? f.args[0]?.value ?? "")));
  assert.deepEqual(paginationRefs, ["real-next"]);

  // End-to-end: after batch_read with coverage.more=true, TOC links are never clicked
  const events: string[] = [];
  const listWithToc = view([
    node("tbl", { kind: "table", text: "API summary" }, ["read_list"], [
      node("r1", { kind: "row", text: "Item 1" }),
      node("r2", { kind: "row", text: "Item 2" })
    ]),
    node("toc-whats-next", { kind: "link", text: "What's next" }, ["click"]),
    node("toc-next-steps", { kind: "link", text: "Next steps" }, ["click"]),
    node("toc-next-chapter", { kind: "link", text: "Next chapter" }, ["click"])
  ]);
  await core.runSymbolicFluxNode({
    environment: webEnvironment,
    kb,
    goal: { id: "goal.toc-no-click", kind: "extract_data", fields: ["title"], extraction: { batchLimit: 2 } },
    options: SYMBOLIC_OPTS,
    getView: () => listWithToc,
    dispatch: async (req) => {
      events.push(`${req.action}:${req.targetRef ?? ""}`);
      if (req.action === "read_list") {
        return { ok: true, view: listWithToc, data: { rows: [{ title: "Item 1" }], coverage: { more: true } } };
      }
      return { ok: true, view: listWithToc };
    },
    verifyOffline
  });
  assert.deepEqual(
    events.filter((e) => e.startsWith("click:")),
    [],
    `TOC links must never be clicked as pagination, got ${JSON.stringify(events)}`
  );
});

test("Fix 3: custom sort dropdown trigger buttons latch sorted_results without false-firing on menu options or records", async () => {
  const { core, kb } = await loadKb();
  const sortExtractGoal = (id: string, sortOption: string): GoalSpec => ({
    id,
    kind: "sequence",
    inputBindings: { sortOption },
    steps: [
      { id: "s1", kind: "achieve_facts", facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: "sorted_results" }] } }] },
      { id: "s2", kind: "extract_data", fields: ["title"] }
    ]
  });

  // Case 3a: closed trigger button starts as "Relevance" -> opens menu with <button>newest package</button> -> clicks option ->
  // trigger closes with text "newest package" (no pressed/selected/current) -> latches sorted_results without re-clicking!
  {
    let menuOpen = false;
    let activeSort = "Relevance";
    const events: string[] = [];
    const currentView = () =>
      view([
        node(
          "sort-trigger",
          {
            kind: "button",
            text: activeSort,
            ...(menuOpen ? { open: true } : { closed: true })
          },
          ["click"]
        ),
        ...(menuOpen
          ? [
              node("opt-rel", { kind: "button", text: "Relevance" }, ["click"]),
              node("opt-newest", { kind: "button", text: "newest package" }, ["click"])
            ]
          : []),
        node("pkgs", { kind: "list", text: "Packages" }, ["read_list"], [
          node("p1", { kind: "li" }, [], [
            node("p1-btn", { kind: "button", text: "newest package", closed: true }, ["click"])
          ]),
          node("p2", { kind: "li" }, [], [
            node("p2-btn", { kind: "button", text: "older package", closed: true }, ["click"])
          ])
        ])
      ]);
    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: sortExtractGoal("goal.custom-closed-sort-dropdown", "newest package"),
      options: SYMBOLIC_OPTS,
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.targetRef === "sort-trigger") menuOpen = true;
        if (req.targetRef === "opt-newest") {
          activeSort = "newest package";
          menuOpen = false;
        }
        if (req.action === "read_list") {
          return { ok: true, view: currentView(), data: { rows: [{ title: "Pkg A" }], coverage: { more: false } } };
        }
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });
    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["click:sort-trigger", "click:opt-newest", "read_list:pkgs"]);
  }

  // Case 3b: non-open sort_control trigger button ("Sort by: newest package") latches sorted_results directly without re-click
  {
    const events: string[] = [];
    const alreadySortedView = view([
      node("sort-btn", { kind: "button", name: "Sort by", text: "newest package" }, ["click"]),
      node("pkgs", { kind: "list", text: "Packages" }, ["read_list"])
    ]);
    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: sortExtractGoal("goal.sort-control-button-active", "newest package"),
      options: SYMBOLIC_OPTS,
      getView: () => alreadySortedView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.action === "read_list") {
          return { ok: true, view: alreadySortedView, data: { rows: [{ title: "Pkg B" }], coverage: { more: false } } };
        }
        return { ok: true, view: alreadySortedView };
      },
      verifyOffline
    });
    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["read_list:pkgs"]);
  }
});

test("Fix 4: sidebar field:password does not block pages with extractable lists, while true login walls still block", async () => {
  const { core, kb } = await loadKb();

  // Case 4a: public news page with sidebar login widget (field:password) AND visible extractable list -> nav + read_list succeed
  {
    let onSection = false;
    const events: string[] = [];
    const currentView = () =>
      view([
        node("sidebar-login", { kind: "region", text: "Account" }, [], [
          node("user-in", { kind: "field", name: "Username", value: "" }, ["type"]),
          node("pw-in", { kind: "field:password", name: "Password", value: "" }, ["type"]),
          node("login-btn", { kind: "button", text: "Log in" }, ["click"])
        ]),
        node("nav-kernel", { kind: "link", text: "Kernel", ...(onSection ? { current: true } : {}) }, ["click"]),
        node("articles", { kind: "list", text: "Headlines" }, ["read_list"], [
          node("a1", { kind: "li", text: "Headline 1" }),
          node("a2", { kind: "li", text: "Headline 2" })
        ])
      ]);
    const goal: GoalSpec = {
      id: "goal.sidebar-password-unblocked",
      kind: "sequence",
      inputBindings: { navCategory: "Kernel", targetSection: "kernel_section" },
      steps: [
        { id: "s1", kind: "achieve_facts", facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: "kernel_section" }] } }] },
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
        if (req.targetRef === "nav-kernel") onSection = true;
        if (req.action === "read_list") {
          return { ok: true, view: currentView(), data: { rows: [{ title: "Headline 1" }], coverage: { more: false } } };
        }
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });
    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["click:nav-kernel", "read_list:articles"]);
  }

  // Case 4b: true login wall with field:password and NO extractable list still blocks actions
  {
    const events: string[] = [];
    const loginWall = view([
      node("pw", { kind: "field:password", name: "Password", value: "" }, ["type"]),
      node("nav-kernel", { kind: "link", text: "Kernel" }, ["click"])
    ]);
    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: {
        id: "goal.true-login-wall",
        kind: "achieve_facts",
        inputBindings: { navCategory: "Kernel", targetSection: "kernel_section" },
        facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: "kernel_section" }] } }]
      },
      options: SYMBOLIC_OPTS,
      getView: () => loginWall,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        return { ok: true, view: loginWall };
      },
      verifyOffline
    });
    assert.notEqual(out.status, "achieved");
    assert.deepEqual(
      events.filter((e) => e.startsWith("click:")),
      [],
      `True login wall must block clicks, got ${JSON.stringify(events)}`
    );
  }

  // Case 4c: modal auth dialog still blocks read_list even when an extractable list is visible behind it
  {
    const events: string[] = [];
    const dialogGated = view([
      node("auth-dlg", { kind: "dialog", text: "Sign in" }),
      node("articles", { kind: "list", text: "Headlines" }, ["read_list"], [
        node("a1", { kind: "li", text: "Headline 1" }),
        node("a2", { kind: "li", text: "Headline 2" })
      ])
    ]);
    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: { id: "goal.dialog-auth-wall", kind: "extract_data", fields: ["title"] },
      options: SYMBOLIC_OPTS,
      getView: () => dialogGated,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.action === "read_list") {
          return { ok: true, view: dialogGated, data: { rows: [{ title: "Headline 1" }], coverage: { more: false } } };
        }
        return { ok: true, view: dialogGated };
      },
      verifyOffline
    });
    assert.notEqual(out.status, "achieved");
    assert.equal(events.some((e) => e.startsWith("read_list:")), false, `Auth dialog must block read_list, got ${JSON.stringify(events)}`);
  }
});

test("Fix 5: navCategory clicks menuitem/option/clickable/toggle/treeitem controls and unwraps menuitem child links", async () => {
  const { core, kb } = await loadKb();

  for (const kind of ["menuitem", "option", "treeitem"] as const) {
    let active = false;
    const events: string[] = [];
    const currentView = () =>
      view([
        node("nav-ctrl", { kind, text: "Categories", ...(active ? { selected: true } : {}) }, ["click"]),
        node("topics", { kind: "table", text: "Topics" }, ["read_list"])
      ]);
    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: {
        id: `goal.nav-${kind}`,
        kind: "sequence",
        inputBindings: { navCategory: "Categories", targetSection: "categories_view" },
        steps: [
          { id: "s1", kind: "achieve_facts", facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: "categories_view" }] } }] },
          { id: "s2", kind: "extract_data", fields: ["title"] }
        ]
      },
      options: SYMBOLIC_OPTS,
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.targetRef === "nav-ctrl") active = true;
        if (req.action === "read_list") {
          return { ok: true, view: currentView(), data: { rows: [{ title: "Topic A" }], coverage: { more: false } } };
        }
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });
    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["click:nav-ctrl", "read_list:topics"]);
  }

  // Menuitem wrapping clickable child link clicks the inner link rather than the outer wrapper
  {
    let active = false;
    const events: string[] = [];
    const currentView = () =>
      view([
        node("mi-wrap", { kind: "menuitem", text: "Popular" }, ["click"], [
          node("mi-link", { kind: "link", text: "Popular", ...(active ? { current: true } : {}) }, ["click"])
        ]),
        node("pkgs", { kind: "list", text: "Packages" }, ["read_list"])
      ]);
    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: {
        id: "goal.nav-menuitem-child-link",
        kind: "sequence",
        inputBindings: { navCategory: "Popular", targetSection: "popular_view" },
        steps: [
          { id: "s1", kind: "achieve_facts", facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: "popular_view" }] } }] },
          { id: "s2", kind: "extract_data", fields: ["title"] }
        ]
      },
      options: SYMBOLIC_OPTS,
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.targetRef === "mi-link") active = true;
        if (req.action === "read_list") {
          return { ok: true, view: currentView(), data: { rows: [{ title: "Popular Pkg" }], coverage: { more: false } } };
        }
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });
    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["click:mi-link", "read_list:pkgs"]);
  }
});
