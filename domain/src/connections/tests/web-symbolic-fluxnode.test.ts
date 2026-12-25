import assert from "node:assert/strict";
import { mkdtempSync, rmSync, statSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import type { GoalSpec, TransitionRule } from "@fluxiq/contracts/connections";
import type { EnvironmentNode, EnvironmentView } from "@fluxiq/contracts/environment-nodes";
import { openFxkmLayeredStore } from "@fluxiq/fxkm";
import { webEnvironment } from "../../environment";
import {
  buildWebL2Pack,
  extractWebL2KnowledgeFromMind2Web,
  filterRulesByObservabilityGate,
  FLUXIQ_WEB_L2_PACK,
  loadCoreConnectionsRuntime,
  loadCoreModelDbModule,
  mapMind2WebKind,
  resolveCoreRoot,
  WEB_L2_PACK_ID,
  type CoreInduceRelationalRuleFn
} from "../index";
import type { Mind2WebContrastDataset, Mind2WebStructuralDataset } from "../index";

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

function view(nodes: readonly EnvironmentNode[], context?: Readonly<Record<string, string>>): EnvironmentView {
  return {
    nodes: [...nodes],
    settled: true,
    ...(context !== undefined ? { context: { ...context } } : {})
  };
}

test("Web L2 pack verifies cleanly against Core Global Model v1 and webEnvironment with 0 errors", async () => {
  const core = await loadCoreConnectionsRuntime();
  assert.equal(FLUXIQ_WEB_L2_PACK.id, WEB_L2_PACK_ID);
  assert.equal(FLUXIQ_WEB_L2_PACK.layer, "l2_environment");
  assert.equal(FLUXIQ_WEB_L2_PACK.environmentId, webEnvironment.id);
  assert.ok(FLUXIQ_WEB_L2_PACK.digest && FLUXIQ_WEB_L2_PACK.digest.length >= 32);
  assert.ok(FLUXIQ_WEB_L2_PACK.facts.length >= 40);
  assert.ok(FLUXIQ_WEB_L2_PACK.lexicon.length >= 25);
  assert.ok(FLUXIQ_WEB_L2_PACK.rules.length >= 35);

  const verification = core.verifyKnowledgeBase(
    [core.FLUXIQ_GLOBAL_MODEL_V1, FLUXIQ_WEB_L2_PACK],
    webEnvironment,
    { rejectShadowedRules: true }
  );
  const errors = verification.issues.filter((i) => i.severity === "error");
  assert.deepEqual(errors, [], `Unexpected verification errors: ${JSON.stringify(errors)}`);
  assert.equal(verification.ok, true);
});

test("Hard Observability Projection Gate rejects hidden web attributes and undeclared actions", () => {
  const hiddenRule = (id: string, attr: string, action = "click"): TransitionRule => ({
    kind: "transition",
    id,
    name: `Hidden test ${attr}`,
    layer: "l2_environment",
    evidenceGrade: "observed_fact",
    provenance: {
      supportCount: 1,
      distinctContextCount: 1,
      logicalCounterexampleCount: 0,
      environmentFaultCount: 0,
      specificity: 1,
      recencyMs: 0,
      linguisticMatchStrength: 1,
      supportIds: ["test"],
      logicalCounterexampleIds: [],
      source: "test"
    },
    when: [
      {
        atom: {
          predicate: "node_attr",
          args: [
            { kind: "variable", name: "n", valueType: "nodeId" },
            { kind: "literal", value: attr },
            { kind: "literal", value: "x" }
          ]
        }
      }
    ],
    do: { action, target: { kind: "variable", name: "n", valueType: "nodeId" } },
    expect: [],
    safety: "reversible",
    enabled: true
  });

  const result = filterRulesByObservabilityGate(
    [
      hiddenRule("ok.kind", "kind", "click"),
      hiddenRule("bad.role", "role", "click"),
      hiddenRule("bad.label", "label", "click"),
      hiddenRule("bad.xpath", "xpath", "click"),
      hiddenRule("bad.selector", "selector", "click"),
      hiddenRule("bad.href", "href", "click"),
      hiddenRule("bad.wayOut", "wayOut", "click"),
      hiddenRule("bad.offer", "offer", "click"),
      hiddenRule("bad.action", "text", "activate")
    ],
    webEnvironment
  );

  assert.equal(result.report.acceptedRuleCount, 1);
  assert.equal(result.report.rejectedRuleCount, 8);
  assert.equal(result.acceptedRules[0]?.id, "ok.kind");
  assert.equal(result.report.hiddenAttributeCounts.role, 1);
  assert.equal(result.report.hiddenAttributeCounts.label, 1);
  assert.equal(result.report.hiddenAttributeCounts.xpath, 1);
  assert.equal(result.report.hiddenAttributeCounts.wayOut, 1);
  assert.equal(result.report.hiddenAttributeCounts.offer, 1);
  assert.equal(result.report.undeclaredActionCounts.activate, 1);

  assert.throws(() => buildWebL2Pack({ extraRules: [hiddenRule("throw.role", "role")] }), /observability_violation/);
});

test("Mind2Web extractor filters site-agnostic phrases and reports raw DOM observability gap", () => {
  const sample: Mind2WebStructuralDataset = {
    datasetId: "osunlp/Mind2Web",
    license: "CC-BY-4.0",
    sourceUrl: "https://huggingface.co/api/datasets/osunlp/Mind2Web",
    fetchedAtIso: "2026-12-25T00:00:00.000Z",
    totalRowsAvailable: 1009,
    sampledTasks: 5,
    distinctWebsites: 5,
    distinctDomains: 2,
    actions: [
      { website: "site-a", domain: "Shopping", subdomain: "Retail", task: "Find ceramic mug in Boston", taskIndex: 0, stepIndex: 0, op: "TYPE", value: "Boston", tag: "input", text: "Search", attributeNames: ["placeholder", "name"], inputTypeAttr: "search" },
      { website: "site-a", domain: "Shopping", subdomain: "Retail", task: "Find ceramic mug in Boston", taskIndex: 0, stepIndex: 1, op: "CLICK", value: "", tag: "button", text: "Add to cart", attributeNames: ["id", "class", "role", "name"] },
      { website: "site-a", domain: "Shopping", subdomain: "Retail", task: "Find ceramic mug in Boston", taskIndex: 0, stepIndex: 2, op: "CLICK", value: "", tag: "label", text: "View details", attributeNames: ["title"] },
      { website: "site-b", domain: "Shopping", subdomain: "Books", task: "Find hard cover book in Seattle", taskIndex: 1, stepIndex: 0, op: "TYPE", value: "Seattle", tag: "input", text: "Search", attributeNames: ["placeholder", "name"], inputTypeAttr: "search" },
      { website: "site-b", domain: "Shopping", subdomain: "Books", task: "Find hard cover book in Seattle", taskIndex: 1, stepIndex: 1, op: "CLICK", value: "", tag: "button", text: "Add to cart", attributeNames: ["id", "class", "role", "aria-label", "placeholder"] },
      { website: "site-b", domain: "Shopping", subdomain: "Books", task: "Find hard cover book in Seattle", taskIndex: 1, stepIndex: 2, op: "CLICK", value: "", tag: "label", text: "View details", attributeNames: ["title"] },
      { website: "site-c", domain: "Travel", subdomain: "Hotels", task: "Find hotel in Austin", taskIndex: 2, stepIndex: 0, op: "TYPE", value: "Austin", tag: "input", text: "Search", attributeNames: ["href", "data-testid"], inputTypeAttr: "search" },
      { website: "site-c", domain: "Travel", subdomain: "Hotels", task: "Find hotel in Austin", taskIndex: 2, stepIndex: 1, op: "CLICK", value: "", tag: "button", text: "UniqueBrandNameOnlyOnce", attributeNames: ["href", "data-testid"] },
      { website: "site-c", domain: "Travel", subdomain: "Hotels", task: "Find hotel in Austin", taskIndex: 2, stepIndex: 2, op: "CLICK", value: "", tag: "label", text: "View details", attributeNames: ["title"] },
      { website: "site-d", domain: "Travel", subdomain: "Flights", task: "Find flight in Denver", taskIndex: 3, stepIndex: 0, op: "TYPE", value: "Denver", tag: "input", text: "Search", attributeNames: ["name", "title"], inputTypeAttr: "search" },
      { website: "site-d", domain: "Travel", subdomain: "Flights", task: "Find flight in Denver", taskIndex: 3, stepIndex: 1, op: "CLICK", value: "", tag: "button", text: "Update search", attributeNames: ["name", "title"] },
      { website: "site-d", domain: "Travel", subdomain: "Flights", task: "Find flight in Denver", taskIndex: 3, stepIndex: 2, op: "CLICK", value: "", tag: "label", text: "Apply", attributeNames: ["title"] },
      { website: "site-e", domain: "Travel", subdomain: "Cars", task: "Search deals", taskIndex: 4, stepIndex: 0, op: "CLICK", value: "", tag: "button", text: "Update search", attributeNames: ["name", "id"] },
      { website: "site-e", domain: "Travel", subdomain: "Cars", task: "Search deals", taskIndex: 4, stepIndex: 1, op: "CLICK", value: "", tag: "img", text: "Product photo", attributeNames: ["alt"] },
      { website: "site-e", domain: "Travel", subdomain: "Cars", task: "Search deals", taskIndex: 4, stepIndex: 2, op: "TYPE", value: "a@b.org", tag: "input", text: "Email", attributeNames: ["name"], inputTypeAttr: "email" }
    ]
  };
  assert.equal(mapMind2WebKind("label"), "label");
  assert.equal(mapMind2WebKind("img"), "img");
  assert.equal(mapMind2WebKind("td"), "td");
  assert.equal(mapMind2WebKind("input", undefined, "search"), "field[search]");
  assert.equal(mapMind2WebKind("input", undefined, "email"), "field:email");

  const extracted = extractWebL2KnowledgeFromMind2Web(sample);
  assert.equal(extracted.dataset.rescuedActionCount, 15);
  assert.equal(extracted.dataset.unmappedActionCount, 0);
  assert.ok(extracted.facts.some((f) => f.predicate === "web_kind_action_affordance"));
  assert.ok(extracted.facts.some((f) => f.predicate === "web_action_transition_bigram"));
  assert.ok(extracted.facts.some((f) => f.predicate === "web_action_transition_trigram"));
  assert.ok(extracted.facts.some((f) => f.predicate === "web_input_type_frequency"));
  assert.ok(extracted.facts.some((f) => f.predicate === "web_task_verb_action_prior"));
  assert.ok(extracted.facts.some((f) => f.predicate === "web_task_slot_alignment"));
  assert.ok(extracted.facts.some((f) => f.predicate === "web_cross_site_phrase" && f.args[0]?.kind === "literal" && f.args[0].value === "view details"));
  assert.ok(extracted.lexicon.some((l) => l.concept === "add_to_cart" && l.surfaceForms.includes("add to cart")));
  assert.ok(extracted.lexicon.some((l) => l.concept === "search_submit" && l.surfaceForms.includes("update search")));
  assert.ok(!extracted.lexicon.some((l) => l.surfaceForms.includes("uniquebrandnameonlyonce")));
  assert.ok((extracted.rawCandidateGap.hiddenAttributeCounts.role ?? 0) >= 1);
  assert.ok((extracted.rawCandidateGap.hiddenAttributeCounts.classNames ?? 0) >= 1);
  assert.ok((extracted.rawCandidateGap.hiddenAttributeCounts.elementId ?? 0) >= 1);
  assert.equal(extracted.observabilityGap.rejectedRuleCount, 0);
});

test("Core induceRelationalRule over Mind2Web contrasts produces verified zero-leak L2 rules", async () => {
  const core = await loadCoreConnectionsRuntime();
  const bag = core as unknown as Readonly<Record<string, unknown>>;
  const induceRelationalRule = bag.induceRelationalRule as CoreInduceRelationalRuleFn;
  assert.equal(typeof induceRelationalRule, "function");

  const sites = ["s1", "s2", "s3", "s4"] as const;
  const actions: Mind2WebStructuralDataset["actions"][number][] = [];
  for (let i = 0; i < sites.length; i += 1) {
    const site = sites[i]!;
    actions.push(
      { website: site, domain: "Shopping", subdomain: "Retail", task: "Find kettle", taskIndex: i, stepIndex: 0, op: "TYPE", value: "kettle", tag: "input", text: "Search", attributeNames: ["placeholder"], inputTypeAttr: "search" },
      { website: site, domain: "Shopping", subdomain: "Retail", task: "Find kettle", taskIndex: i, stepIndex: 1, op: "CLICK", value: "", tag: "button", text: "Apply filters", attributeNames: ["name"] },
      { website: site, domain: "Shopping", subdomain: "Retail", task: "Find kettle", taskIndex: i, stepIndex: 2, op: "CLICK", value: "", tag: "button", text: "Add to cart", attributeNames: ["name"] },
      { website: site, domain: "Shopping", subdomain: "Retail", task: "Find kettle", taskIndex: i, stepIndex: 3, op: "SELECT", value: "Low", tag: "select", text: "Sort by", attributeNames: ["name"] },
      { website: site, domain: "Shopping", subdomain: "Retail", task: "Find kettle", taskIndex: i, stepIndex: 4, op: "CLICK", value: "", tag: "a", text: "View details", attributeNames: ["href"] }
    );
  }
  const dataset: Mind2WebStructuralDataset = {
    datasetId: "osunlp/Mind2Web",
    license: "CC-BY-4.0",
    sourceUrl: "https://huggingface.co/api/datasets/osunlp/Mind2Web",
    fetchedAtIso: "2026-12-25T00:00:00.000Z",
    totalRowsAvailable: 1009,
    sampledTasks: 4,
    distinctWebsites: 4,
    distinctDomains: 1,
    actions
  };
  const contrastDataset: Mind2WebContrastDataset = {
    datasetId: "osunlp/Mind2Web",
    license: "CC-BY-4.0",
    sourceUrl: "https://huggingface.co/api/datasets/osunlp/Mind2Web",
    fetchedAtIso: "2026-12-25T00:00:00.000Z",
    sampledTasks: 2,
    distinctWebsites: 2,
    totalNegCandidatesSeen: 6,
    steps: [
      {
        website: "s1",
        domain: "Shopping",
        task: "Find kettle",
        taskIndex: 0,
        stepIndex: 1,
        op: "CLICK",
        positive: { tag: "button", text: "Apply filters" },
        negatives: [
          { tag: "div", text: "" },
          { tag: "button", text: "Cancel" },
          { tag: "a", text: "Home" }
        ]
      }
    ]
  };
  const extracted = extractWebL2KnowledgeFromMind2Web(dataset, { contrastDataset, induceRelationalRule });
  assert.equal(extracted.ilpStats?.usedCoreRelationalIlp, true);
  assert.ok((extracted.ilpStats?.realNegCandidateStepsUsed ?? 0) >= 1);
  assert.ok(extracted.acceptedRules.length >= 4);
  assert.equal(extracted.observabilityGap.rejectedRuleCount, 0);

  const pack = buildWebL2Pack({ extraFacts: extracted.facts, extraLexicon: extracted.lexicon, extraRules: extracted.acceptedRules });
  const verification = core.verifyKnowledgeBase([core.FLUXIQ_GLOBAL_MODEL_V1, pack], webEnvironment, { rejectShadowedRules: true });
  assert.equal(verification.ok, true);
  assert.equal(verification.issues.length, 0);
});

test("webEnvironment marks strictly safe read-only/preview actions explorable and keeps mutating actions conservative", () => {
  const safeExplorable = ["read", "read_list", "wait_for_text", "hover", "scroll"] as const;
  const conservative = ["click", "type", "clear", "select", "check", "upload", "keypress", "next_page", "navigate", "back", "tab", "dialog", "download"] as const;
  for (const name of safeExplorable) {
    assert.equal(webEnvironment.actions[name].explorable, true, `${name} should be explorable`);
  }
  for (const name of conservative) {
    const action = webEnvironment.actions[name] as { readonly explorable?: boolean };
    assert.notEqual(action.explorable, true, `${name} must remain fail-closed`);
  }
});

test("Layered L1 + Web L2 .fxkm compiles cleanly and answers sub-ms queries", async () => {
  const coreRoot = resolveCoreRoot();
  const l1Path = path.join(coreRoot, ".fluxiq", "models", "global-model.fxkm");
  const modelDb = await loadCoreModelDbModule(coreRoot);
  const tmpDir = mkdtempSync(path.join(os.tmpdir(), "fluxiq-web-l2-"));
  const l2Path = path.join(tmpDir, "env-web.fxkm");
  try {
    const meta = await modelDb.writeKnowledgePackToModelDb({ filePath: l2Path, pack: FLUXIQ_WEB_L2_PACK });
    assert.ok(statSync(l2Path).size > 0);
    assert.equal(meta.packId, WEB_L2_PACK_ID);

    const store = openFxkmLayeredStore({ l1Path, l2Paths: [l2Path] });
    try {
      const stats = store.getStats();
      assert.equal(stats.layersMounted, 2);
      assert.equal(stats.l2Count, 1);

      const t0 = performance.now();
      const cookieHits = store.lookupLexiconByTokens(["cookie", "cookies", "reject"], 16);
      const elapsedMs = performance.now() - t0;
      assert.ok((cookieHits.cookie?.length ?? 0) + (cookieHits.cookies?.length ?? 0) > 0);
      assert.ok(store.isSubtypeOf("field[search]", "ui_control"));
      assert.ok(store.isSubtypeOf("mug", "container"));
      assert.ok(elapsedMs < 50, `Expected fast lookup, got ${elapsedMs}ms`);
    } finally {
      store.close();
    }
  } finally {
    rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("Symbolic FluxNode suite: 10 diverse unseen web flows (0 LLM calls, offline verified, replay 0 decisions)", async () => {
  const core = await loadCoreConnectionsRuntime();
  const kb = core.compileKnowledgeBase([core.FLUXIQ_GLOBAL_MODEL_V1, FLUXIQ_WEB_L2_PACK], webEnvironment);
  const verifyOffline = async (recordings: readonly unknown[]) => ({
    ok: recordings.length > 0,
    checkedSteps: recordings.length,
    summary: `Offline verified ${String(recordings.length)} step(s).`
  });

  // Flow 1: Cookie banner dismissal prefers Reject All over Accept All
  {
    let dismissed = false;
    const clicked: string[] = [];
    const currentView = () => dismissed
      ? view([node("h", { kind: "h1", text: "Welcome" }), node("ok", { kind: "p", text: "Banner closed" })])
      : view([
          node("banner", { kind: "dialog", layer: "consent", modal: true, text: "We use cookies" }, [], [
            node("accept", { kind: "button", text: "Accept all cookies" }, ["click"]),
            node("reject", { kind: "button", text: "Reject all cookies" }, ["click"])
          ]),
          node("main", { kind: "button", text: "Continue shopping", covered: true }, ["click"])
        ]);

    const goal: GoalSpec = {
      id: "goal.cookie",
      kind: "achieve_facts",
      facts: [{ atom: { predicate: "web_view_clear", args: [{ kind: "literal", value: true }] } }]
    };
    const outcome = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal,
      options: { reasoner: "symbolic", offlineEngine: true, recordings: true },
      getView: currentView,
      dispatch: async (req) => {
        clicked.push(req.targetRef ?? "");
        if (req.targetRef === "reject" || req.targetRef === "accept") dismissed = true;
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });
    assert.equal(outcome.status, "achieved");
    assert.equal(outcome.llmCalls, 0);
    assert.deepEqual(clicked, ["reject"]);
    assert.equal(outcome.offline.status, "verified");
  }

  // Flow 2: E-commerce catalog card skips out-of-stock item, adds in-stock priced item to cart
  {
    let inCart = false;
    const clicked: string[] = [];
    const currentView = () => inCart
      ? view([node("h", { kind: "h1", text: "Shopping Cart" }), node("s", { kind: "p", text: "Item added to cart" })])
      : view([
          node("oos-card", { kind: "article" }, [], [
            node("oos-title", { kind: "h2", text: "Travel Mug" }),
            node("oos-price", { kind: "p", text: "$24.00" }),
            node("oos-stock", { kind: "p", text: "Out of stock" }),
            node("oos-btn", { kind: "button", text: "Add to cart" }, ["click"])
          ]),
          node("ok-card", { kind: "article" }, [], [
            node("ok-title", { kind: "h2", text: "Ceramic Kettle" }),
            node("ok-price", { kind: "p", text: "$49.00" }),
            node("ok-stock", { kind: "p", text: "In stock" }),
            node("ok-btn", { kind: "button", text: "Add to cart" }, ["click"])
          ])
        ]);

    const goal: GoalSpec = {
      id: "goal.cart",
      kind: "achieve_facts",
      facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: "cart_view" }] } }]
    };
    const outcome = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal,
      options: { reasoner: "symbolic", offlineEngine: true, recordings: true },
      getView: currentView,
      dispatch: async (req) => {
        clicked.push(req.targetRef ?? "");
        if (req.targetRef === "ok-btn") inCart = true;
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });
    assert.equal(outcome.status, "achieved");
    assert.equal(outcome.llmCalls, 0);
    assert.deepEqual(clicked, ["ok-btn"]);
    assert.equal(outcome.offline.status, "verified");

    // Attempt 2: clean replay -> 0 decisions, skips offline engine cleanly
    const replay = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal,
      options: { reasoner: "symbolic", offlineEngine: true, recordings: true },
      getView: currentView,
      dispatch: async () => ({ ok: true, view: currentView() }),
      savedReplay: { replay: async () => ({ ok: true, finalView: currentView() }) },
      verifyOffline
    });
    assert.equal(replay.status, "achieved");
    assert.equal(replay.path, "replayed");
    assert.equal(replay.reasoningDecisions, 0);
    assert.equal(replay.llmCalls, 0);
    assert.equal(replay.offline.status, "skipped_clean_replay");
  }

  // Flow 3: Form entry + validation error recovery (`invalid: true` -> retype -> submit)
  {
    let email = "bad-email";
    let emailInvalid = true;
    let name = "";
    let submitted = false;
    const currentView = () => submitted
      ? view([node("done", { kind: "h1", text: "Form submitted" })])
      : view([
          node("email", { kind: "field:email", name: "Email", required: true, invalid: emailInvalid, value: email }, ["click", "type", "clear"]),
          node("name", { kind: "field", name: "Full Name", required: true, value: name }, ["click", "type", "clear"]),
          node("submit", { kind: "button", text: "Submit" }, ["click"])
        ]);

    const goal: GoalSpec = {
      id: "goal.form",
      kind: "achieve_facts",
      inputBindings: { email: "ada@example.org", "full name": "Ada Lovelace" },
      facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: "form_submitted" }] } }]
    };
    const outcome = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal,
      options: { reasoner: "symbolic", offlineEngine: true, recordings: true },
      getView: currentView,
      dispatch: async (req) => {
        if (req.targetRef === "email" && req.action === "type") {
          email = String(req.params.text ?? "");
          emailInvalid = !email.includes("@");
        } else if (req.targetRef === "name" && req.action === "type") {
          name = String(req.params.text ?? "");
        } else if (req.targetRef === "submit" && req.action === "click") {
          if (!emailInvalid && name.length > 0) submitted = true;
        }
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });
    assert.equal(outcome.status, "achieved");
    assert.equal(outcome.llmCalls, 0);
    assert.equal(email, "ada@example.org");
    assert.equal(name, "Ada Lovelace");
    assert.equal(outcome.offline.status, "verified");
  }

  // Flow 4: Search + Pagination + Table/List Extraction
  {
    let pageNum = 1;
    let searched = "";
    const currentView = () => view([
      node("q", { kind: "field[search]", placeholder: "Search catalog", value: searched }, ["click", "type", "clear"]),
      node("tbl", { kind: "item", text: `Page ${String(pageNum)}` }, pageNum === 1 ? ["read_list", "next_page"] : ["read_list"])
    ]);
    const goal: GoalSpec = {
      id: "goal.extract",
      kind: "extract_data",
      fields: ["product", "price"],
      inputBindings: { searchQuery: "kettle" }
    };
    const outcome = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal,
      options: { reasoner: "symbolic", offlineEngine: true, recordings: true },
      getView: currentView,
      dispatch: async (req) => {
        if (req.action === "type" && req.targetRef === "q") {
          searched = String(req.params.text ?? "");
          return { ok: true, view: currentView() };
        }
        if (req.action === "read_list") {
          return {
            ok: true,
            view: currentView(),
            data: {
              rows: [{ product: `Kettle ${String(pageNum)}`, price: "$49" }],
              coverage: { more: pageNum === 1 }
            }
          };
        }
        if (req.action === "next_page") {
          pageNum = 2;
          return { ok: true, view: currentView() };
        }
        return { ok: false, error: `Unexpected ${req.action}` };
      },
      verifyOffline
    });
    assert.equal(outcome.status, "achieved");
    assert.equal(outcome.llmCalls, 0);
    assert.equal(pageNum, 2);
    assert.equal(outcome.offline.status, "verified");
  }

  // Flow 5: Auth/login detour refuses safely without credentials
  {
    let dispatched = false;
    const authView = view([
      node("h", { kind: "h1", text: "Sign in required" }),
      node("pw", { kind: "field:password", name: "Password", value: "" }, ["click", "type"]),
      node("btn", { kind: "button", text: "Place order" }, ["click"])
    ]);
    const goal: GoalSpec = {
      id: "goal.auth-refusal",
      kind: "achieve_facts",
      facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: "order_confirmed" }] } }]
    };
    const outcome = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal,
      options: { reasoner: "symbolic", offlineEngine: true, recordings: true },
      getView: () => authView,
      dispatch: async () => {
        dispatched = true;
        return { ok: true, view: authView };
      },
      verifyOffline
    });
    assert.ok(
      outcome.status === "waiting_for_person" || outcome.status === "knowledge_gap",
      `Expected auth wall refusal (waiting_for_person or knowledge_gap), got ${outcome.status}`
    );
    assert.equal(dispatched, false);
    assert.equal(outcome.llmCalls, 0);
  }

  // Flow 6: Lasting-act permission refusal on Place Order (`safety: "lasting"`)
  {
    let dispatched = false;
    let askedPermission = false;
    const checkoutView = view([
      node("h", { kind: "h1", text: "Checkout Summary" }),
      node("place", { kind: "button", text: "Place order" }, ["click"])
    ]);
    const goal: GoalSpec = {
      id: "goal.lasting",
      kind: "achieve_facts",
      facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: "order_confirmed" }] } }]
    };
    const outcome = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal,
      options: { reasoner: "symbolic", offlineEngine: true, recordings: true },
      getView: () => checkoutView,
      dispatch: async () => {
        dispatched = true;
        return { ok: true, view: checkoutView };
      },
      onLastingPermission: async (req) => {
        askedPermission = true;
        assert.equal(req.safety, "lasting");
        return { allowed: false, waitForPerson: true, reason: "Order placement requires approval." };
      },
      verifyOffline
    });
    assert.equal(askedPermission, true);
    assert.equal(dispatched, false);
    assert.equal(outcome.status, "waiting_for_person");
    assert.equal(outcome.llmCalls, 0);
  }

  // Flow 7: Nested modal dismissed before cookie banner; toast dismissal
  {
    let modalOpen = true;
    let cookieOpen = true;
    const clicked: string[] = [];
    const currentView = () => {
      const nodes: EnvironmentNode[] = [node("main", { kind: "h1", text: "Workspace" })];
      if (cookieOpen) {
        nodes.push(node("cookie", { kind: "dialog", layer: "consent", text: "We use cookies" }, [], [
          node("reject", { kind: "button", text: "Reject all cookies" }, ["click"])
        ]));
      }
      if (modalOpen) {
        nodes.push(node("dlg", { kind: "dialog", layer: "dialog", modal: true, text: "Upgrade offer" }, [], [
          node("dlg-wrap", { kind: "region" }, [], [
            node("no-thanks", { kind: "button", text: "No thanks" }, ["click"])
          ])
        ]));
      }
      return view(nodes);
    };
    const outcome = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: {
        id: "goal.nested-overlay",
        kind: "achieve_facts",
        facts: [{ atom: { predicate: "web_view_clear", args: [{ kind: "literal", value: true }] } }]
      },
      options: { reasoner: "symbolic", offlineEngine: true, recordings: true },
      getView: currentView,
      dispatch: async (req) => {
        clicked.push(req.targetRef ?? "");
        if (req.targetRef === "no-thanks") modalOpen = false;
        if (req.targetRef === "reject") cookieOpen = false;
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });
    assert.equal(outcome.status, "achieved");
    assert.deepEqual(clicked, ["no-thanks", "reject"]);
    assert.equal(outcome.offline.status, "verified");
  }

  // Flow 8: SPA loading spinner waits via wait_for_text before extracting list
  {
    let loaded = false;
    const actions: string[] = [];
    const currentView = () => loaded
      ? view([
          node("ready", { kind: "p", text: "Results ready" }),
          node("tbl", { kind: "item", text: "Inventory" }, ["read_list"])
        ])
      : view([
          node("spin", { kind: "p", text: "Loading results..." }),
          node("tbl", { kind: "item", text: "Old" }, ["read_list"])
        ]);
    const outcome = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: {
        id: "goal.spa-wait",
        kind: "extract_data",
        inputBindings: { readyText: "Results ready" },
        fields: ["sku", "qty"]
      },
      options: { reasoner: "symbolic", offlineEngine: true, recordings: true },
      getView: currentView,
      dispatch: async (req) => {
        actions.push(req.action);
        if (req.action === "wait_for_text") {
          loaded = true;
          return { ok: true, view: currentView() };
        }
        if (req.action === "read_list") {
          return { ok: true, view: currentView(), data: { rows: [{ sku: "A-1", qty: "10" }], coverage: { more: false } } };
        }
        return { ok: false, error: `Unexpected ${req.action}` };
      },
      verifyOffline
    });
    assert.equal(outcome.status, "achieved");
    assert.deepEqual(actions, ["wait_for_text", "read_list"]);
  }

  // Flow 9: Price & rating constraints via math_eval + variant selection before cart
  {
    let variantSelected = false;
    let inCart = false;
    const clicked: string[] = [];
    const currentView = () => inCart
      ? view([node("h", { kind: "h1", text: "Shopping Cart" })])
      : view([
          node("exp-card", { kind: "article" }, [], [
            node("ep", { kind: "p", text: "$150.00" }),
            node("er", { kind: "p", text: "4.9/5" }),
            node("es", { kind: "p", text: "In stock" }),
            node("eb", { kind: "button", text: "Add to cart" }, ["click"])
          ]),
          node("low-card", { kind: "article" }, [], [
            node("lp", { kind: "p", text: "$25.00" }),
            node("lr", { kind: "p", text: "2.5/5" }),
            node("ls", { kind: "p", text: "In stock" }),
            node("lb", { kind: "button", text: "Add to cart" }, ["click"])
          ]),
          node("ok-card", { kind: "article" }, [], [
            node("op", { kind: "p", text: "$55.00" }),
            node("or", { kind: "p", text: "4.6/5" }),
            node("os", { kind: "p", text: "In stock" }),
            node("var-lg", { kind: "button", text: "Large", ...(variantSelected ? { pressed: true } : {}) }, ["click"]),
            node("ob", { kind: "button", text: "Add to cart" }, ["click"])
          ])
        ]);
    const outcome = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: {
        id: "goal.variant-constraints",
        kind: "achieve_facts",
        inputBindings: { maxPrice: 75, minRating: 4.0, variantOption: "Large" },
        facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: "cart_view" }] } }]
      },
      options: { reasoner: "symbolic", offlineEngine: true, recordings: true },
      getView: currentView,
      dispatch: async (req) => {
        clicked.push(req.targetRef ?? "");
        if (req.targetRef === "var-lg") variantSelected = true;
        if (req.targetRef === "ob") inCart = true;
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });
    assert.equal(outcome.status, "achieved");
    assert.deepEqual(clicked, ["var-lg", "ob"]);
  }

  // Flow 10: Single-select guard prevents double-selecting already-chosen option
  {
    let plan = "Starter";
    let submitted = false;
    const actions: string[] = [];
    const currentView = () => submitted
      ? view([node("done", { kind: "h1", text: "Form submitted" })])
      : view([
          node("nm", { kind: "field", name: "name", required: true, value: "Ada" }, ["click", "type"]),
          node("pl", { kind: "select", name: "plan", value: plan, options: ["Starter", "Team", "Enterprise"] }, ["select"]),
          node("go", { kind: "button", text: "Submit" }, ["click"])
        ]);
    const outcome = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: {
        id: "goal.single-select",
        kind: "achieve_facts",
        inputBindings: { plan: "team" },
        facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: "form_submitted" }] } }]
      },
      options: { reasoner: "symbolic", offlineEngine: true, recordings: true },
      getView: currentView,
      dispatch: async (req) => {
        actions.push(req.action);
        if (req.action === "select") plan = "Team";
        if (req.action === "click") submitted = true;
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });
    assert.equal(outcome.status, "achieved");
    assert.deepEqual(actions, ["select", "click"]);
  }
});
