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

test("iter22 keyboard rules register cleanly, support keypress modifiers schema, and pass strict KB verifier", async () => {
  const { core, kb } = await loadKb();
  assert.ok(kb.transitionRules.length > 0);

  const ids = WEB_L2_RULES.map((rule) => rule.id);
  assert.equal(new Set(ids).size, ids.length, "WEB_L2_RULES must not contain duplicate rule IDs");

  for (const id of [
    "web.trans.dismiss-overlay-escape",
    "web.trans.submit-search-enter-fallback",
    "web.trans.open-search-shortcut-slash"
  ]) {
    const rule = WEB_L2_RULES.find((r) => r.kind === "transition" && r.id === id);
    assert.ok(rule !== undefined, `Missing TransitionRule '${id}'`);
    assert.equal(rule.do.action, "keypress");
  }

  const parsedWithMods = webEnvironment.actions.keypress.params.parse({
    key: "/",
    modifiers: { ctrl: true, shift: false }
  });
  assert.deepEqual(parsedWithMods, { key: "/", modifiers: { ctrl: true, shift: false } });
  assert.deepEqual(webEnvironment.actions.keypress.params.parse({ key: "Escape" }), { key: "Escape" });

  const verification = core.verifyKnowledgeBase([core.FLUXIQ_GLOBAL_MODEL_V1, FLUXIQ_WEB_L2_PACK], webEnvironment, {
    rejectShadowedRules: true
  });
  assert.equal(verification.ok, true, `Expected 0 verification errors, got: ${JSON.stringify(verification.issues)}`);
  assert.equal(verification.issues.filter((i) => i.severity === "error").length, 0);
});

test("dismiss-overlay-escape fires Escape when an overlay has no matching close button, and loses to click-dismiss rules", async () => {
  const { core, kb } = await loadKb();

  // Case A: Modal with unlabeled icon button -> Escape fires targetless and clears the modal
  {
    let dismissed = false;
    const events: string[] = [];
    const currentView = () =>
      view([
        ...(!dismissed
          ? [node("promo-modal", { kind: "dialog", modal: true, layer: "dialog" }, [], [
              node("icon-btn", { kind: "button", text: "X" }, ["click"])
            ])]
          : []),
        node("catalog", { kind: "list", text: "Products" }, ["read_list"])
      ]);

    const goal: GoalSpec = {
      id: "goal.dismiss-via-escape",
      kind: "extract_data",
      fields: ["title"]
    };

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal,
      options: SYMBOLIC_OPTS,
      getView: currentView,
      dispatch: async (req) => {
        const key = String(req.params.key ?? "");
        events.push(key ? `${req.action}:${req.targetRef ?? ""}:${key}` : `${req.action}:${req.targetRef ?? ""}`);
        if (req.action === "keypress" && req.params.key === "Escape") dismissed = true;
        if (req.action === "read_list") {
          return { ok: true, view: currentView(), data: { rows: [{ title: "Item A" }], coverage: { more: false } } };
        }
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });

    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["keypress::Escape", "read_list:catalog"]);
  }

  // Case B: Modal with explicit Close button -> click-dismiss wins over Escape
  {
    let dismissed = false;
    const events: string[] = [];
    const currentView = () =>
      view([
        ...(!dismissed
          ? [node("info-modal", { kind: "dialog", modal: true, layer: "dialog" }, [], [
              node("close-btn", { kind: "button", text: "Close" }, ["click"])
            ])]
          : []),
        node("catalog", { kind: "list", text: "Products" }, ["read_list"])
      ]);

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: { id: "goal.click-dismiss-beats-escape", kind: "extract_data", fields: ["title"] },
      options: SYMBOLIC_OPTS,
      getView: currentView,
      dispatch: async (req) => {
        const key = String(req.params.key ?? "");
        events.push(key ? `${req.action}:${req.targetRef ?? ""}:${key}` : `${req.action}:${req.targetRef ?? ""}`);
        if (req.action === "click" && req.targetRef === "close-btn") dismissed = true;
        if (req.action === "read_list") {
          return { ok: true, view: currentView(), data: { rows: [{ title: "Item B" }], coverage: { more: false } } };
        }
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });

    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["click:close-btn", "read_list:catalog"]);
  }
});

test("submit-search-enter-fallback presses Enter on search field when no submit button exists, and loses to explicit search button", async () => {
  const { core, kb } = await loadKb();

  // Case A: Query already entered, no submit button -> Enter on search field.
  // Core checks `offers_action(target, "keypress")` for targeted keypress rules;
  // live views must emit `"keypress"` on editable fields (see report note on `roles.ts`).
  {
    let submitted = false;
    const events: string[] = [];
    const currentView = () =>
      view(
        [node("search-box", { kind: "field[search]", name: "Search", value: "ceramic mug" }, ["click", "type", "clear", "keypress"])],
        submitted ? { url: "/search?q=ceramic+mug" } : { url: "/" }
      );

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: {
        id: "goal.submit-search-enter",
        kind: "achieve_facts",
        inputBindings: { searchQuery: "ceramic mug" },
        facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: "search_results" }] } }]
      },
      options: SYMBOLIC_OPTS,
      getView: currentView,
      dispatch: async (req) => {
        const key = String(req.params.key ?? "");
        events.push(key ? `${req.action}:${req.targetRef ?? ""}:${key}` : `${req.action}:${req.targetRef ?? ""}`);
        if (req.action === "keypress" && req.targetRef === "search-box" && req.params.key === "Enter") {
          submitted = true;
        }
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });

    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["keypress:search-box:Enter"]);
  }

  // Case B: Query already entered, explicit Search button present -> button click wins
  {
    let submitted = false;
    const events: string[] = [];
    const currentView = () =>
      view(
        [
          node("search-box", { kind: "field[search]", name: "Search", value: "ceramic mug" }, ["click", "type", "clear", "keypress"]),
          node("search-btn", { kind: "button", text: "Search" }, ["click"])
        ],
        submitted ? { url: "/search?q=ceramic+mug" } : { url: "/" }
      );

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: {
        id: "goal.submit-search-button-wins",
        kind: "achieve_facts",
        inputBindings: { searchQuery: "ceramic mug" },
        facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: "search_results" }] } }]
      },
      options: SYMBOLIC_OPTS,
      getView: currentView,
      dispatch: async (req) => {
        const key = String(req.params.key ?? "");
        events.push(key ? `${req.action}:${req.targetRef ?? ""}:${key}` : `${req.action}:${req.targetRef ?? ""}`);
        if (req.action === "click" && req.targetRef === "search-btn") submitted = true;
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });

    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["click:search-btn"]);
  }
});

test("open-search-shortcut-slash fires '/' when no search field or trigger exists, and is suppressed when a field is focused or trigger exists", async () => {
  const { core, kb } = await loadKb();

  // Case A: No search field, no trigger button/link, no focused field -> targetless '/' opens search field
  {
    let searchOpen = false;
    let submitted = false;
    const events: string[] = [];
    const currentView = () =>
      view(
        [
          node("home-link", { kind: "link", text: "Home" }, ["click"]),
          ...(searchOpen
            ? [node("search-box", { kind: "field[search]", name: "Search", value: submitted ? "kettle" : "" }, ["click", "type", "clear"])]
            : [])
        ],
        submitted ? { url: "/search?q=kettle" } : { url: "/" }
      );

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: {
        id: "goal.open-search-slash",
        kind: "achieve_facts",
        inputBindings: { searchQuery: "kettle" },
        facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: "search_results" }] } }]
      },
      options: SYMBOLIC_OPTS,
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}:${String(req.params.key ?? "")}`);
        if (req.action === "keypress" && req.params.key === "/") searchOpen = true;
        if (req.action === "type" && req.targetRef === "search-box") submitted = true;
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });

    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["keypress::/", "type:search-box:"]);
  }

  // Case B: Any editable field is focused -> '/' MUST NOT fire
  for (const kind of ["field", "field:email", "field:password", "combobox"] as const) {
    const events: string[] = [];
    const focusedView = view([
      node("active-input", { kind, name: "Input", focused: true }, ["click", "type", "clear"])
    ]);

    await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: {
        id: `goal.slash-blocked-focused-${kind}`,
        kind: "achieve_facts",
        inputBindings: { searchQuery: "kettle" },
        facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: "search_results" }] } }]
      },
      options: SYMBOLIC_OPTS,
      getView: () => focusedView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}:${String(req.params.key ?? "")}`);
        return { ok: true, view: focusedView };
      },
      verifyOffline
    });

    assert.deepEqual(
      events.filter((e) => e.startsWith("keypress:")),
      [],
      `Expected '/' shortcut to stay suppressed when ${kind} is focused, got ${JSON.stringify(events)}`
    );
  }

  // Case C: Explicit search trigger button exists -> button click beats '/'
  {
    let searchOpen = false;
    let submitted = false;
    const events: string[] = [];
    const currentView = () =>
      view(
        [
          node("open-search", { kind: "button", text: "Search" }, ["click"]),
          ...(searchOpen
            ? [node("search-box", { kind: "field[search]", name: "Search", value: submitted ? "kettle" : "" }, ["click", "type", "clear"])]
            : [])
        ],
        submitted ? { url: "/search?q=kettle" } : { url: "/" }
      );

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: {
        id: "goal.search-trigger-beats-slash",
        kind: "achieve_facts",
        inputBindings: { searchQuery: "kettle" },
        facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: "search_results" }] } }]
      },
      options: SYMBOLIC_OPTS,
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}:${String(req.params.key ?? "")}`);
        if (req.action === "click" && req.targetRef === "open-search") searchOpen = true;
        if (req.action === "type" && req.targetRef === "search-box") submitted = true;
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });

    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["click:open-search:", "type:search-box:"]);
  }
});
