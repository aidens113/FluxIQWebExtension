import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { buildUiKitArchetypeFixtures, UI_KIT_IDS } from "../archetype-fixtures.mjs";
import { mineUiKitStructuralPriors } from "../mine-uikit-priors.mjs";

const THIS_DIR = path.dirname(fileURLToPath(import.meta.url));
const MINER_SCRIPT = path.resolve(THIS_DIR, "..", "mine-uikit-priors.mjs");

const FORBIDDEN_LEAK_PATTERN =
  /\b(?:mui|muiselect|muidialog|muiautocomplete|muipagination|radix|headlessui|headless|shopify|dawn|woocommerce|woo|amazon|walmart|ebay|etsy|target\.com|bestbuy|zylorx)\b/iu;

const SECRET_ATTRIBUTE_PATTERN =
  /(?:^|_)(?:password|passwd|secret|token|api_?key|cvv|cvc|pin|ssn|otp|card_?number|credit_?card)(?:$|_)/iu;

// Mirror of `WEB_SHOWN_ATTRIBUTES` (`domain/src/environment/attributes/shown.ts`)
// and `webEnvironmentActions` (`domain/src/environment/actions.ts`).
const EXPOSED_WEB_ATTRS = new Set([
  "kind", "text", "name", "title", "description", "placeholder", "value", "options",
  "checked", "unchecked", "open", "closed", "selected", "pressed", "current", "marked",
  "disabled", "required", "readonly", "invalid", "focused", "column", "datetime", "link",
  "group", "layer", "modal", "covered", "coveredBy", "covers", "unavailable", "frame",
  "zone", "listRole", "aboveList", "regionRole", "controlShape", "origin", "entityType",
  "struck", "prominence", "visualRole", "iconMeaning"
]);

const EXPOSED_WEB_ACTIONS = new Set([
  "click", "hover", "type", "clear", "select", "check", "upload", "keypress", "scroll",
  "read", "read_list", "next_page", "navigate", "back", "tab", "dialog", "download",
  "wait_for_text"
]);

const VALID_LAYERS = new Set(["l1_global", "l2_environment", "l2_5_workspace", "l3_task"]);
const VALID_EVIDENCE_GRADES = new Set([
  "observed_fact", "promoted", "validated", "corroborated",
  "hypothesis", "linguistic_hypothesis", "needs_refinement", "refuted"
]);
const VALID_SAFETY_LEVELS = new Set(["read_only", "reversible", "lasting"]);
const VALID_POLARITIES = new Set(["positive", "negative", "neutral"]);

function collectPositiveVars(clauses) {
  const vars = new Set();
  for (const clause of clauses) {
    if (clause.expectedTruth !== undefined && clause.expectedTruth !== "true") {
      continue;
    }
    for (const arg of clause.atom.args) {
      if (arg.kind === "variable") {
        vars.add(arg.name);
      }
    }
  }
  return vars;
}

function assertValidTerm(term, label) {
  assert.ok(term && typeof term === "object", `${label} must be an object`);
  if (term.kind === "literal") {
    const t = typeof term.value;
    assert.ok(
      term.value === null || t === "string" || t === "number" || t === "boolean",
      `${label} literal must be primitive`
    );
  } else if (term.kind === "variable") {
    assert.equal(typeof term.name, "string", `${label} variable must have string name`);
    assert.ok(term.name.length > 0, `${label} variable name must be non-empty`);
  } else if (term.kind === "nodeId") {
    assert.equal(typeof term.nodeId, "string", `${label} nodeId must be string`);
  } else {
    assert.fail(`${label} has unknown term kind: ${String(term.kind)}`);
  }
}

function assertValidAtom(factAtom, label) {
  assert.equal(typeof factAtom.predicate, "string", `${label}.predicate must be string`);
  assert.ok(factAtom.predicate.length > 0, `${label}.predicate must be non-empty`);
  assert.ok(Array.isArray(factAtom.args), `${label}.args must be array`);
  factAtom.args.forEach((arg, idx) => assertValidTerm(arg, `${label}.args[${idx}]`));
}

function assertValidProvenance(prov, label) {
  assert.ok(prov && typeof prov === "object", `${label}.provenance must be object`);
  assert.ok(Number.isInteger(prov.supportCount) && prov.supportCount >= 1, `${label}.supportCount invalid`);
  assert.ok(
    Number.isInteger(prov.distinctContextCount) && prov.distinctContextCount >= 2,
    `${label}.distinctContextCount must be >= 2`
  );
  assert.equal(prov.logicalCounterexampleCount, 0);
  assert.equal(prov.environmentFaultCount, 0);
  assert.ok(Number.isInteger(prov.specificity) && prov.specificity >= 1);
  assert.equal(typeof prov.recencyMs, "number");
  assert.equal(typeof prov.linguisticMatchStrength, "number");
  assert.ok(Array.isArray(prov.supportIds) && prov.supportIds.length >= 1);
  assert.ok(Array.isArray(prov.logicalCounterexampleIds));
  assert.equal(typeof prov.source, "string");
}

function assertObservabilityCompliant(rule) {
  const checkAtom = (factAtom) => {
    if (factAtom.predicate === "node_attr" || factAtom.predicate === "attr_changed") {
      const attrArg = factAtom.args[1];
      if (attrArg?.kind === "literal" && typeof attrArg.value === "string") {
        assert.equal(SECRET_ATTRIBUTE_PATTERN.test(attrArg.value), false, `${rule.id} uses secret attr ${attrArg.value}`);
        assert.ok(EXPOSED_WEB_ATTRS.has(attrArg.value), `${rule.id} references unexposed attr "${attrArg.value}"`);
      }
    } else if (factAtom.predicate === "offers_action") {
      const actionArg = factAtom.args[1];
      if (actionArg?.kind === "literal" && typeof actionArg.value === "string") {
        assert.ok(EXPOSED_WEB_ACTIONS.has(actionArg.value), `${rule.id} references undeclared action "${actionArg.value}"`);
      }
    }
  };
  for (const clause of rule.when) {
    checkAtom(clause.atom);
  }
  if (rule.kind === "fact") {
    checkAtom(rule.assert);
  } else if (rule.kind === "transition") {
    assert.ok(EXPOSED_WEB_ACTIONS.has(rule.do.action), `${rule.id} invokes undeclared action "${rule.do.action}"`);
  }
}

function assertValidRuleSchema(rule) {
  assert.equal(typeof rule.id, "string");
  assert.ok(rule.id.startsWith("web.uikit."), `unexpected rule id prefix: ${rule.id}`);
  assert.ok(VALID_LAYERS.has(rule.layer), `invalid layer on ${rule.id}`);
  assert.ok(VALID_EVIDENCE_GRADES.has(rule.evidenceGrade), `invalid evidenceGrade on ${rule.id}`);
  assert.equal(rule.enabled, true);
  assertValidProvenance(rule.provenance, rule.id);
  assert.ok(Array.isArray(rule.when) && rule.when.length > 0, `${rule.id}.when must be non-empty`);

  for (const [idx, clause] of rule.when.entries()) {
    assertValidAtom(clause.atom, `${rule.id}.when[${idx}]`);
    if (clause.expectedTruth !== undefined) {
      assert.ok(
        clause.expectedTruth === "true" || clause.expectedTruth === "false" || clause.expectedTruth === "unknown",
        `${rule.id}.when[${idx}].expectedTruth invalid`
      );
    }
  }

  const positiveVars = collectPositiveVars(rule.when);

  if (rule.kind === "fact") {
    assert.ok(Number.isInteger(rule.stratum) && rule.stratum >= 0, `${rule.id}.stratum must be non-negative int`);
    assertValidAtom(rule.assert, `${rule.id}.assert`);
    for (const arg of rule.assert.args) {
      if (arg.kind === "variable") {
        assert.ok(positiveVars.has(arg.name), `${rule.id} assert var ${arg.name} not positively bound`);
      }
    }
  } else if (rule.kind === "transition") {
    assert.ok(VALID_SAFETY_LEVELS.has(rule.safety), `${rule.id}.safety invalid`);
    assert.equal(typeof rule.do?.action, "string", `${rule.id}.do.action must be string`);
    assert.ok(Array.isArray(rule.expect), `${rule.id}.expect must be array`);
    if (rule.do.target !== undefined) {
      assertValidTerm(rule.do.target, `${rule.id}.do.target`);
      if (rule.do.target.kind === "variable") {
        assert.ok(
          positiveVars.has(rule.do.target.name),
          `${rule.id} do.target var ${rule.do.target.name} not positively bound`
        );
      }
    }
    if (rule.do.params !== undefined) {
      for (const [key, term] of Object.entries(rule.do.params)) {
        assertValidTerm(term, `${rule.id}.do.params.${key}`);
        if (term.kind === "variable") {
          assert.ok(positiveVars.has(term.name), `${rule.id} param var ${term.name} not positively bound`);
        }
      }
    }
  } else {
    assert.fail(`unexpected rule kind on ${rule.id}: ${String(rule.kind)}`);
  }

  assertObservabilityCompliant(rule);
}

function assertStratified(factRules) {
  const producerStrata = new Map();
  for (const rule of factRules) {
    const prev = producerStrata.get(rule.assert.predicate) ?? -1;
    producerStrata.set(rule.assert.predicate, Math.max(prev, rule.stratum));
  }
  for (const rule of factRules) {
    for (const clause of rule.when) {
      const predStratum = producerStrata.get(clause.atom.predicate);
      if (predStratum === undefined) {
        continue;
      }
      if (clause.expectedTruth !== undefined && clause.expectedTruth !== "true") {
        assert.ok(
          rule.stratum > predStratum,
          `${rule.id} (stratum ${rule.stratum}) negates ${clause.atom.predicate} (stratum ${predStratum})`
        );
      } else {
        assert.ok(
          rule.stratum >= predStratum,
          `${rule.id} (stratum ${rule.stratum}) depends on ${clause.atom.predicate} (stratum ${predStratum})`
        );
      }
    }
  }
}

function assertValidViewAttrs(view, fixtureId) {
  assert.equal(view.settled, true, `${fixtureId} view must be settled`);
  assert.ok(Array.isArray(view.nodes) && view.nodes.length > 0, `${fixtureId} view must have nodes`);
  const walk = (node) => {
    assert.equal(typeof node.ref, "string", `${fixtureId} node must have string ref`);
    for (const [attr, val] of Object.entries(node.attributes ?? {})) {
      assert.ok(EXPOSED_WEB_ATTRS.has(attr), `${fixtureId} node ${node.ref} uses unexposed attribute "${attr}"`);
      assert.notEqual(val, undefined, `${fixtureId} node ${node.ref} attribute "${attr}" is undefined`);
    }
    for (const action of node.actions ?? []) {
      assert.ok(EXPOSED_WEB_ACTIONS.has(action), `${fixtureId} node ${node.ref} uses undeclared action "${action}"`);
    }
    for (const child of node.children ?? []) {
      walk(child);
    }
  };
  for (const root of view.nodes) {
    walk(root);
  }
}

test("all 5 UI kits are represented with strictly valid EnvironmentView fixtures", () => {
  const fixtures = buildUiKitArchetypeFixtures();
  const seenKits = new Set(fixtures.map((f) => f.kit));
  assert.deepEqual([...seenKits].sort(), [...UI_KIT_IDS].sort());
  for (const fixture of fixtures) {
    assertValidViewAttrs(fixture.view, fixture.id);
  }
});

test("mining is deterministic regardless of input fixture order", () => {
  const forward = mineUiKitStructuralPriors(buildUiKitArchetypeFixtures());
  const reversed = mineUiKitStructuralPriors(buildUiKitArchetypeFixtures().reverse());
  assert.equal(JSON.stringify(forward), JSON.stringify(reversed));
});

test("mined rules cover all required cross-kit families and reject single-kit patterns", () => {
  const result = mineUiKitStructuralPriors(buildUiKitArchetypeFixtures());
  const { kitCoverageMatrix, crossKitSupportStats, candidateRules, lexiconTokens } = result;

  for (const family of [
    "sort_trigger",
    "portal_listbox",
    "predictive_search",
    "filter_disclosure",
    "facet_panel",
    "sale_price_pair",
    "modal_close",
    "pagination_next"
  ]) {
    assert.ok(kitCoverageMatrix[family], `missing coverage entry for family ${family}`);
    assert.ok(
      kitCoverageMatrix[family].supportedKitCount >= 2,
      `family ${family} must have >= 2 UI kits, got ${kitCoverageMatrix[family].supportedKitCount}`
    );
    assert.equal(kitCoverageMatrix[family].meetsThreshold, true);
  }

  assert.ok(crossKitSupportStats.rejectedSingleKitPatternCount >= 1);
  assert.ok(crossKitSupportStats.rejectedSingleKitPatterns.includes("sort_trigger.above_dominant.kind.button"));
  assert.ok(crossKitSupportStats.negativeControls.carouselChevronExcluded >= 1);
  assert.ok(candidateRules.length >= 15, `expected rich candidate rule set, got ${candidateRules.length}`);
  assert.ok(lexiconTokens.length >= 5, `expected cross-kit lexicon tokens, got ${lexiconTokens.length}`);

  const ruleIds = new Set(candidateRules.map((rule) => rule.id));
  assert.equal(ruleIds.size, candidateRules.length, "candidateRules must have unique IDs");
  assert.ok(ruleIds.has("web.uikit.fact.struck-original-price"));
  assert.ok(ruleIds.has("web.uikit.fact.active-sale-price"));
  assert.ok(ruleIds.has("web.uikit.fact.modal-close-icon-button"));
  assert.ok(ruleIds.has("web.uikit.fact.pager-next-chevron"));
  assert.ok(ruleIds.has("web.uikit.trans.open-closed-sort-trigger"));
  assert.ok(ruleIds.has("web.uikit.trans.pick-portal-listbox-option"));
  assert.ok(ruleIds.has("web.uikit.trans.expand-filter-disclosure"));
  assert.ok(ruleIds.has("web.uikit.trans.check-facet-option"));

  const augmented = [
    ...buildUiKitArchetypeFixtures(),
    {
      id: "single-kit-noise",
      kit: "custom-oneoff",
      view: {
        settled: true,
        nodes: [
          {
            ref: "noise-sort",
            attributes: { kind: "treegrid", name: "Zylorx MegaSort", aboveList: "noise-grid", closed: true },
            actions: ["click"]
          },
          { ref: "noise-grid", attributes: { kind: "list", listRole: "dominant" }, actions: ["read_list"] }
        ]
      }
    }
  ];
  const withNoise = mineUiKitStructuralPriors(augmented);
  assert.ok(withNoise.crossKitSupportStats.rejectedSingleKitPatterns.includes("sort_trigger.above_dominant.kind.treegrid"));
  assert.equal(JSON.stringify(withNoise.candidateRules).toLowerCase().includes("zylorx"), false);
  assert.equal(JSON.stringify(withNoise.lexiconTokens).toLowerCase().includes("zylorx"), false);
});

test("zero kit-specific or site-specific literals leak into candidateRules or lexiconTokens", () => {
  const result = mineUiKitStructuralPriors(buildUiKitArchetypeFixtures());
  const rulesJson = JSON.stringify(result.candidateRules);
  const lexiconJson = JSON.stringify(result.lexiconTokens);

  assert.equal(
    FORBIDDEN_LEAK_PATTERN.test(rulesJson),
    false,
    `forbidden literal leaked into candidateRules: ${rulesJson.match(FORBIDDEN_LEAK_PATTERN)?.[0] ?? ""}`
  );
  assert.equal(
    FORBIDDEN_LEAK_PATTERN.test(lexiconJson),
    false,
    `forbidden literal leaked into lexiconTokens: ${lexiconJson.match(FORBIDDEN_LEAK_PATTERN)?.[0] ?? ""}`
  );
});

test("every mined rule and lexicon entry passes schema, observability, and stratification validation", () => {
  const result = mineUiKitStructuralPriors(buildUiKitArchetypeFixtures());

  for (const rule of result.candidateRules) {
    assertValidRuleSchema(rule);
  }
  assertStratified(result.candidateRules.filter((rule) => rule.kind === "fact"));

  const lexIds = new Set();
  for (const entry of result.lexiconTokens) {
    assert.equal(typeof entry.id, "string");
    assert.equal(lexIds.has(entry.id), false, `duplicate lexicon id: ${entry.id}`);
    lexIds.add(entry.id);
    assert.ok(VALID_LAYERS.has(entry.layer));
    assert.ok(VALID_EVIDENCE_GRADES.has(entry.evidenceGrade));
    assert.ok(VALID_POLARITIES.has(entry.polarity));
    assert.ok(Array.isArray(entry.surfaceForms) && entry.surfaceForms.length > 0);
  }
});

test("CLI entrypoint emits matching structured JSON", () => {
  const stdout = execFileSync(process.execPath, [MINER_SCRIPT, "--json"], { encoding: "utf8" });
  const parsed = JSON.parse(stdout);
  const direct = mineUiKitStructuralPriors(buildUiKitArchetypeFixtures());
  assert.deepEqual(parsed, direct);
});
