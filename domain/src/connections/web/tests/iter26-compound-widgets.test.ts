import assert from "node:assert/strict";
import { test } from "node:test";
import type { GoalSpec, KnowledgePack } from "@fluxiq/contracts/connections";
import type { EnvironmentNode, EnvironmentView } from "@fluxiq/contracts/environment-nodes";
import { webEnvironment } from "../../../environment";
import { buildWebL2Pack, filterRulesByObservabilityGate, loadCoreConnectionsRuntime, WEB_L2_RULES } from "../../index";
import { WEB_L2_COMPOUND_WIDGET_RULES } from "../rules";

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

function buildCombinedPack(): KnowledgePack {
  return buildWebL2Pack();
}

async function loadKb() {
  const core = await loadCoreConnectionsRuntime();
  const combinedPack = buildCombinedPack();
  const kb = core.compileKnowledgeBase([core.FLUXIQ_GLOBAL_MODEL_V1, combinedPack], webEnvironment);
  return { core, kb, combinedPack };
}

function verifyOffline(recordings: readonly unknown[]) {
  return Promise.resolve({
    ok: recordings.length > 0,
    checkedSteps: recordings.length,
    summary: `Offline verified ${String(recordings.length)} step(s).`
  });
}

test("iter26 compound-widget rules pass observability gate, avoid duplicates, and pass strict KB verifier", async () => {
  const gate = filterRulesByObservabilityGate(WEB_L2_COMPOUND_WIDGET_RULES, webEnvironment);
  assert.equal(
    gate.report.rejectedRuleCount,
    0,
    `Expected 0 observability rejections, got: ${JSON.stringify(gate.report.rejections)}`
  );
  assert.equal(gate.acceptedRules.length, WEB_L2_COMPOUND_WIDGET_RULES.length);

  const combinedIds = WEB_L2_RULES.map((rule) => rule.id);
  const combinedIdSet = new Set(combinedIds);
  assert.equal(combinedIdSet.size, combinedIds.length, "Combined WEB_L2_RULES must not contain duplicate rule IDs");
  for (const rule of WEB_L2_COMPOUND_WIDGET_RULES) {
    assert.equal(combinedIdSet.has(rule.id), true, `WEB_L2_RULES must include compound widget rule ${rule.id}`);
  }

  // Confirm crisp K3 preconditions (never raw `expectedTruth: "false"` when absence is `unknown`).
  for (const rule of WEB_L2_COMPOUND_WIDGET_RULES) {
    for (const clause of rule.when) {
      assert.notEqual(
        clause.expectedTruth,
        "false",
        `Rule ${rule.id} must use K3 expectedTruth "unknown" instead of "false"`
      );
    }
  }

  const { core, combinedPack } = await loadKb();
  const verification = core.verifyKnowledgeBase([core.FLUXIQ_GLOBAL_MODEL_V1, combinedPack], webEnvironment, {
    rejectShadowedRules: true
  });
  assert.equal(verification.ok, true, `Expected 0 verification errors, got: ${JSON.stringify(verification.issues)}`);
  assert.equal(verification.issues.filter((i) => i.severity === "error").length, 0);
});

test("iter26 autocomplete types without blind Enter, observes listbox, and clicks matching option", async () => {
  const { core, kb } = await loadKb();

  // Case A: searchQuery autocomplete -> type(submit:false) -> open listbox -> click matching option
  {
    let typed = "";
    let listboxOpen = false;
    let navigated = false;
    const events: string[] = [];
    const currentView = () => view(
      [
        node("ac-input", {
          kind: "combobox",
          name: "City",
          value: typed,
          ...(listboxOpen ? { open: true } : { closed: true })
        }, ["click", "type", "clear", "select", "keypress"]),
        ...(listboxOpen && !navigated
          ? [node("ac-lb", { kind: "listbox" }, [], [
              node("opt-1", { kind: "option", text: "Seattle, WA" }, ["click"]),
              node("opt-2", { kind: "option", text: "Portland, OR" }, ["click"])
            ])]
          : [])
      ],
      navigated ? { url: "/search?q=Seattle" } : { url: "/" }
    );

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: {
        id: "g.ac-search",
        kind: "achieve_facts",
        inputBindings: { searchQuery: "Seattle" },
        facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: "search_results" }] } }]
      },
      options: SYMBOLIC_OPTS,
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}:${String(req.params.submit ?? "")}:${String(req.params.key ?? "")}`);
        if (req.action === "type" && req.targetRef === "ac-input") {
          typed = String(req.params.text ?? "");
          listboxOpen = true;
        }
        if (req.action === "click" && req.targetRef === "opt-1") {
          navigated = true;
        }
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });

    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["type:ac-input:false:", "click:opt-1::"]);
  }

  // Case B: explicit autocompleteQuery + autocompleteOption -> type -> wait_for_text -> click option
  {
    let typed = "";
    let optionsLoaded = false;
    let selected = false;
    const events: string[] = [];
    const currentView = () => view([
      node("airport-cb", {
        kind: "combobox",
        name: "Airport",
        value: selected ? "San Francisco (SFO)" : typed,
        ...(optionsLoaded && !selected ? { open: true } : { closed: true })
      }, ["click", "type", "clear", "select", "keypress"]),
      ...(optionsLoaded && !selected
        ? [node("airport-lb", { kind: "listbox" }, [], [
            node("opt-sfo", { kind: "option", text: "San Francisco (SFO)" }, ["click"]),
            node("opt-sjc", { kind: "option", text: "San Jose (SJC)" }, ["click"])
          ])]
        : [])
    ]);

    const goal: GoalSpec = {
      id: "g.ac-explicit",
      kind: "achieve_facts",
      inputBindings: { autocompleteQuery: "San", autocompleteOption: "San Francisco (SFO)" },
      facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: "autocomplete_selected" }] } }]
    };

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal,
      options: SYMBOLIC_OPTS,
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}:${String(req.params.text ?? "")}`);
        if (req.action === "type" && req.targetRef === "airport-cb") typed = String(req.params.text ?? "");
        if (req.action === "wait_for_text") optionsLoaded = true;
        if (req.action === "click" && req.targetRef === "opt-sfo") selected = true;
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });

    assert.equal(out.status, "achieved");
    assert.deepEqual(events, [
      "type:airport-cb:San",
      "wait_for_text::San Francisco (SFO)",
      "click:opt-sfo:"
    ]);
  }
});

test("iter26 range_slider prefers paired min/max numeric inputs over slider stepping and falls back to keypress without inputs", async () => {
  const { core, kb } = await loadKb();

  // Case A: Both slider and paired min/max numeric inputs exist -> type into numeric inputs
  {
    let minVal = "0";
    let maxVal = "500";
    const events: string[] = [];
    const currentView = () => view([
      node("slider-min", { kind: "slider", name: "Min price", value: minVal }, ["keypress"]),
      node("input-min", { kind: "field:number", name: "Min price", value: minVal }, ["click", "type", "clear"]),
      node("input-max", { kind: "field:number", name: "Max price", value: maxVal }, ["click", "type", "clear"])
    ]);

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: {
        id: "g.range-paired-inputs",
        kind: "achieve_facts",
        inputBindings: { rangeMin: "50", rangeMax: "150" },
        facts: [
          { atom: { predicate: "web_range_min_applied", args: [{ kind: "literal", value: true }] } },
          { atom: { predicate: "web_range_max_applied", args: [{ kind: "literal", value: true }] } }
        ]
      },
      options: SYMBOLIC_OPTS,
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}:${String(req.params.text ?? "")}`);
        if (req.action === "type" && req.targetRef === "input-min") minVal = String(req.params.text ?? "");
        if (req.action === "type" && req.targetRef === "input-max") maxVal = String(req.params.text ?? "");
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });

    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["type:input-min:50", "type:input-max:150"]);
  }

  // Case B: Slider only (no numeric inputs) -> ArrowLeft steps downward toward rangeMax
  {
    let sliderVal = "100";
    const events: string[] = [];
    const currentView = () => view([
      node("price-slider", { kind: "slider", name: "Price", value: sliderVal }, ["keypress"])
    ]);

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: {
        id: "g.range-slider-key",
        kind: "achieve_facts",
        inputBindings: { rangeMax: "80" },
        facts: [{ atom: { predicate: "web_range_max_applied", args: [{ kind: "literal", value: true }] } }]
      },
      options: SYMBOLIC_OPTS,
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}:${String(req.params.key ?? "")}`);
        if (req.action === "keypress" && req.params.key === "ArrowLeft") {
          sliderVal = String(Number(sliderVal) - 10);
        }
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });

    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["keypress:price-slider:ArrowLeft", "keypress:price-slider:ArrowLeft"]);
  }
});

test("iter26 date_picker types into native date inputs, opens calendar trigger, and selects matching day cell", async () => {
  const { core, kb } = await loadKb();

  // Case A: Native date input
  {
    let val = "";
    const events: string[] = [];
    const currentView = () => view([
      node("date-field", { kind: "field:date", name: "Departure date", value: val }, ["click", "type", "clear"])
    ]);

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: {
        id: "g.date-native",
        kind: "achieve_facts",
        inputBindings: { targetDate: "2026-08-12" },
        facts: [{ atom: { predicate: "web_date_target_applied", args: [{ kind: "literal", value: true }] } }]
      },
      options: SYMBOLIC_OPTS,
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}:${String(req.params.text ?? "")}`);
        if (req.action === "type" && req.targetRef === "date-field") val = String(req.params.text ?? "");
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });

    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["type:date-field:2026-08-12"]);
  }

  // Case B: Custom date trigger -> open calendar grid -> click matching day cell (ignores unrelated Update button)
  {
    let open = false;
    let picked = false;
    const events: string[] = [];
    const currentView = () => view([
      node("update-btn", { kind: "button", name: "Update profile", closed: true }, ["click"]),
      node("date-btn", { kind: "button", name: "Select date", ...(open ? { open: true } : { closed: true }) }, ["click"]),
      ...(open
        ? [node("cal-grid", { kind: "grid", name: "Calendar" }, [], [
            node("day-14", { kind: "gridcell", text: "14", name: "June 14, 2026" }, ["click"]),
            node("day-15", { kind: "gridcell", text: "15", name: "June 15, 2026", ...(picked ? { selected: true } : {}) }, ["click"])
          ])]
        : [])
    ]);

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: {
        id: "g.date-calendar-popup",
        kind: "achieve_facts",
        inputBindings: { targetDate: "June 15, 2026" },
        facts: [{ atom: { predicate: "web_date_target_applied", args: [{ kind: "literal", value: true }] } }]
      },
      options: SYMBOLIC_OPTS,
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}`);
        if (req.targetRef === "date-btn") open = true;
        if (req.targetRef === "day-15") picked = true;
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });

    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["click:date-btn", "click:day-15"]);
  }

  // Case C: Date range via native start/end inputs
  {
    let startVal = "";
    let endVal = "";
    const events: string[] = [];
    const currentView = () => view([
      node("start-date", { kind: "field:date", name: "Start date", value: startVal }, ["click", "type", "clear"]),
      node("end-date", { kind: "field:date", name: "End date", value: endVal }, ["click", "type", "clear"])
    ]);

    const out = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal: {
        id: "g.date-range-native",
        kind: "achieve_facts",
        inputBindings: { startDate: "2026-09-01", endDate: "2026-09-07" },
        facts: [
          { atom: { predicate: "web_date_start_applied", args: [{ kind: "literal", value: true }] } },
          { atom: { predicate: "web_date_end_applied", args: [{ kind: "literal", value: true }] } }
        ]
      },
      options: SYMBOLIC_OPTS,
      getView: currentView,
      dispatch: async (req) => {
        events.push(`${req.action}:${req.targetRef ?? ""}:${String(req.params.text ?? "")}`);
        if (req.action === "type" && req.targetRef === "start-date") startVal = String(req.params.text ?? "");
        if (req.action === "type" && req.targetRef === "end-date") endVal = String(req.params.text ?? "");
        return { ok: true, view: currentView() };
      },
      verifyOffline
    });

    assert.equal(out.status, "achieved");
    assert.deepEqual(events, ["type:start-date:2026-09-01", "type:end-date:2026-09-07"]);
  }
});
