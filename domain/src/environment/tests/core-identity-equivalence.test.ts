// W6 identity equivalence ported to `webEnvironment` so it survives deletion of
// `domain/src/element-fingerprint` and `domain/src/target-normalization`: does
// Core's environment-node identity engine, given `webEnvironment`, choose the
// same candidate as the web scorer on all 8 web fixtures, with the calibrated
// web weights and path separators intact?
import assert from "node:assert/strict";
import test from "node:test";
import type { EnvironmentNodeAttributeMap } from "@fluxiq/contracts/environment-nodes";
import { matchEnvironmentNode, scoreEnvironmentNode, type EnvironmentNodeRules } from "fluxiq/automation";
import { webEnvironment } from "..";

type Attributes = EnvironmentNodeRules["attributes"];
type Compare = NonNullable<Attributes[string]["compare"]>;
type Node = { ref: string; attributes: EnvironmentNodeAttributeMap };

/** What separates segments of a CSS selector or xpath, besides whitespace: the web scorer's split. */
const WEB_PATH_SEPARATORS = "/.>[]()=:";
/** What separates segments of an address (`href`). */
const WEB_ADDRESS_SEPARATORS = "/.?=&";

/** Every weighted attribute `webEnvironment` declares, with its calibrated weight and compare kind. */
const EXPECTED_WEIGHTED: Record<string, { weight: number; compare: Compare; separators?: string }> = {
  text: { weight: 24, compare: "text" },
  frame: { weight: 20, compare: "exact" },
  accessibleName: { weight: 24, compare: "text" },
  label: { weight: 20, compare: "text" },
  testId: { weight: 28, compare: "exact" },
  elementId: { weight: 26, compare: "exact" },
  role: { weight: 10, compare: "loose" },
  tag: { weight: 7, compare: "loose" },
  selector: { weight: 14, compare: "path", separators: WEB_PATH_SEPARATORS },
  xpath: { weight: 11, compare: "path", separators: WEB_PATH_SEPARATORS },
  href: { weight: 10, compare: "path", separators: WEB_ADDRESS_SEPARATORS },
  classNames: { weight: 5, compare: "set" },
  attributes: { weight: 6, compare: "pairs" },
  drawing: { weight: 6, compare: "exact" },
  recordKey: { weight: 20, compare: "exact" },
  stableName: { weight: 20, compare: "text" },
  dialogName: { weight: 10, compare: "exact" }
};

/** The live web environment rules under test. Thresholds are Core's defaults (the web resolver's own). */
const rules: EnvironmentNodeRules = {
  environmentId: webEnvironment.id,
  attributes: webEnvironment.attributes,
  identity: webEnvironment.identity
};

const nodeOf = (ref: string, attributes: EnvironmentNodeAttributeMap): Node => ({ ref, attributes });

const SEND: EnvironmentNodeAttributeMap = {
  text: "Send report",
  accessibleName: "Send report",
  label: "Send",
  elementId: "send",
  testId: "send-report",
  role: "button",
  tag: "button",
  selector: "main > button.primary",
  xpath: "/html/body/main/button[2]",
  href: "https://example.test/reports/42?q=old",
  classNames: ["button", "primary"],
  attributes: { name: "send", "data-kind": "command" }
};
const EXACT: Node = nodeOf("exact", SEND);
const ABSENT: Node = nodeOf("absent", { text: "Send report", role: "button", tag: "button" });
const NEARBY: Node = nodeOf("nearby", {
  text: "Send a report",
  accessibleName: "Send summary",
  label: "Send report",
  elementId: "other",
  testId: "other",
  role: "link",
  tag: "a",
  selector: "main > a.primary",
  xpath: "/html/body/main/a[1]",
  href: "https://example.test/reports/99",
  classNames: ["primary", "link"],
  attributes: { name: "other", "data-kind": "command" }
});
const UNRELATED: Node = nodeOf("unrelated", {
  text: "Cancel",
  accessibleName: "Close dialog",
  label: "Quit",
  elementId: "x",
  testId: "x",
  role: "textbox",
  tag: "input",
  selector: ".unrelated",
  xpath: "/elsewhere",
  href: "https://elsewhere.test/reports/42",
  classNames: ["unrelated"],
  attributes: { name: "other" }
});

// opaque-target-execution.test.ts: the repaired target ("Place order") and its two pages.
const PLACE: EnvironmentNodeAttributeMap = {
  tag: "button",
  accessibleName: "Place order",
  text: "Place order",
  selector: "#place-order-v2"
};
const WANTED: Node = nodeOf("wanted", PLACE);
const DECOY: Node = nodeOf("decoy", {
  tag: "button",
  accessibleName: "Cancel order",
  text: "Cancel order",
  selector: "#cancel-order"
});

type Fixture = { name: string; saved: EnvironmentNodeAttributeMap; candidates: Node[] };
const fixtures: Fixture[] = [
  { name: "matcher.test: exact among all four", saved: SEND, candidates: [EXACT, ABSENT, NEARBY, UNRELATED] },
  { name: "matcher.test: absent vs nearby (no exact)", saved: SEND, candidates: [ABSENT, NEARBY] },
  { name: "matcher.test: absent vs unrelated (no exact)", saved: SEND, candidates: [ABSENT, UNRELATED] },
  { name: "matcher.test: nearby vs unrelated (no exact)", saved: SEND, candidates: [NEARBY, UNRELATED] },
  { name: "matcher.test: exact alone", saved: SEND, candidates: [EXACT] },
  {
    name: "native-runtime.test: selector only",
    saved: { selector: "#saved-control" },
    candidates: [nodeOf("wrong", { selector: "#other" }), nodeOf("saved", { selector: "#saved-control" })]
  },
  { name: "opaque-target: decoy and wanted", saved: PLACE, candidates: [DECOY, WANTED] },
  {
    name: "opaque-target: renumbered DOM",
    saved: PLACE,
    candidates: [
      nodeOf("decoy", { ...DECOY.attributes, selector: "#place-order-v2" }),
      nodeOf("wanted", { ...WANTED.attributes, selector: "#checkout-submit-7f31a" })
    ]
  }
];

/**
 * Expected decision per fixture: what the web scorer and Core's identity engine
 * both choose under `webEnvironment` (all 8 fixtures agree, zero differences).
 */
const expected: Record<string, string> = {
  "matcher.test: exact among all four": "matched:exact",
  "matcher.test: absent vs nearby (no exact)": "none",
  "matcher.test: absent vs unrelated (no exact)": "none",
  "matcher.test: nearby vs unrelated (no exact)": "none",
  "matcher.test: exact alone": "matched:exact",
  "native-runtime.test: selector only": "matched:saved",
  "opaque-target: decoy and wanted": "matched:wanted",
  "opaque-target: renumbered DOM": "matched:wanted"
};

function coreOutcome(fixture: Fixture): { text: string; top: string; topScore: number } {
  const saved = nodeOf("saved", fixture.saved);
  const result = matchEnvironmentNode(rules, saved, fixture.candidates);
  const ranked = [...fixture.candidates]
    .map((candidate) => ({ ref: candidate.ref, score: scoreEnvironmentNode(rules, saved, candidate) }))
    .sort((left, right) => right.score.totalScore - left.score.totalScore || left.ref.localeCompare(right.ref));
  const best = ranked[0]!;
  return {
    text: result.status === "matched" ? `matched:${result.node.ref}` : result.status,
    top: best.ref,
    topScore: best.score.normalizedScore
  };
}

test("webEnvironment carries every calibrated web weight and compare kind", () => {
  const weighted = Object.entries(webEnvironment.attributes).filter(([, declaration]) => (declaration.weight ?? 0) > 0);
  assert.deepEqual(
    weighted.map(([name]) => name).sort(),
    Object.keys(EXPECTED_WEIGHTED).sort(),
    "weighted attributes match the calibrated set"
  );
  for (const [name, want] of Object.entries(EXPECTED_WEIGHTED)) {
    const declaration = webEnvironment.attributes[name];
    assert.equal(declaration?.weight, want.weight, `${name} weight`);
    assert.equal(declaration?.compare, want.compare, `${name} compare`);
  }
});

test("every web path attribute declares its web separators, and no other attribute does", () => {
  for (const [name, declaration] of Object.entries(webEnvironment.attributes)) {
    const want = EXPECTED_WEIGHTED[name]?.separators;
    assert.equal(declaration.separators, want, name);
  }
  assert.equal(webEnvironment.attributes.selector?.separators, WEB_PATH_SEPARATORS);
  assert.equal(webEnvironment.attributes.xpath?.separators, WEB_PATH_SEPARATORS);
  assert.equal(webEnvironment.attributes.href?.separators, WEB_ADDRESS_SEPARATORS);
});

test("every fixture has an expected row and no row is stale", () => {
  assert.deepEqual(Object.keys(expected).sort(), fixtures.map((fixture) => fixture.name).sort());
  assert.equal(fixtures.length, 8);
});

for (const fixture of fixtures) {
  test(`webEnvironment identity equivalence: ${fixture.name}`, () => {
    const outcome = coreOutcome(fixture);
    const want = expected[fixture.name]!;
    assert.equal(outcome.text, want, `decision (top=${outcome.top}, score=${outcome.topScore})`);
    if (want.startsWith("matched:")) {
      assert.equal(outcome.top, want.slice("matched:".length));
    }
  });
}

test("scoring invariants hold across the fixtures: exact scores 1.0, renumbered DOM still favours wanted over decoy", () => {
  const exactScore = scoreEnvironmentNode(rules, nodeOf("saved", SEND), EXACT);
  assert.equal(exactScore.normalizedScore, 1);
  assert.equal(exactScore.contradicted, false);
  const nearbyScore = scoreEnvironmentNode(rules, nodeOf("saved", SEND), NEARBY);
  assert.equal(nearbyScore.contradicted, true);
  assert.ok(exactScore.normalizedScore > nearbyScore.normalizedScore);
  const renumbered = fixtures[7]!;
  const decoyScore = scoreEnvironmentNode(rules, nodeOf("saved", renumbered.saved), renumbered.candidates[0]!);
  const wantedScore = scoreEnvironmentNode(rules, nodeOf("saved", renumbered.saved), renumbered.candidates[1]!);
  assert.ok(wantedScore.normalizedScore > decoyScore.normalizedScore, `wanted (${wantedScore.normalizedScore}) must beat decoy (${decoyScore.normalizedScore})`);
});

test("Core matchEnvironmentNode resolves Bigbox div grid vs child div card and peer section ul rails without target_ambiguous", () => {
  const gridSaved = nodeOf("main.s4", {
    tag: "div",
    role: "list",
    label: "main1div1section1div3 section1div3 section1 div3",
    selector: "main > div > section > div:nth-of-type(3)",
    xpath: "/html[1]/body[1]/div[1]/main[1]/div[1]/section[1]/div[3]",
    classNames: ["css-1u1q07w"]
  });
  const childCard = nodeOf("0:119", {
    tag: "div",
    selector: "main > div > section > div:nth-of-type(3) > div:nth-of-type(3)",
    xpath: "/html[1]/body[1]/div[1]/main[1]/div[1]/section[1]/div[3]/div[3]",
    classNames: ["css-card"]
  });
  const gridMatch = matchEnvironmentNode(rules, gridSaved, [gridSaved, childCard]);
  assert.equal(gridMatch.status, "matched", JSON.stringify(gridMatch));
  if (gridMatch.status === "matched") assert.equal(gridMatch.node.ref, "main.s4");

  const rail2 = nodeOf("rail-2", {
    tag: "ul",
    role: "list",
    label: "main1div1section2ul1 section2ul1 section2 ul1",
    selector: "main > div > section:nth-of-type(2) > ul",
    xpath: "/html[1]/body[1]/div[1]/main[1]/div[1]/section[2]/ul[1]",
    classNames: ["css-1ysgock"]
  });
  const rail3 = nodeOf("rail-3", {
    tag: "ul",
    role: "list",
    label: "main1div1section3ul1 section3ul1 section3 ul1",
    selector: "main > div > section:nth-of-type(3) > ul",
    xpath: "/html[1]/body[1]/div[1]/main[1]/div[1]/section[3]/ul[1]",
    classNames: ["css-1ysgock"]
  });
  const m2 = matchEnvironmentNode(rules, rail2, [rail2, rail3]);
  const m3 = matchEnvironmentNode(rules, rail3, [rail2, rail3]);
  assert.equal(m2.status, "matched", JSON.stringify(m2));
  assert.equal(m3.status, "matched", JSON.stringify(m3));
});

test("Core matchEnvironmentNode resolves sibling MDN prose <p> and <pre> blocks in offline simulation via structural prose labels", () => {
  const savedP = nodeOf("nfpvj", {
    tag: "p",
    label: "hdSyntax main1section1div1p1 hdsyntaxdiv1p1 Returns the decoded value",
    selector: "main > section > div > p:nth-of-type(1)",
    xpath: "/html[1]/body[1]/main[1]/section[1]/div[1]/p[1]"
  });
  const siblingP = nodeOf("other-p", {
    tag: "p",
    label: "hdSyntax main1section1div1p2 hdsyntaxdiv1p2 Throws TypeError when malformed",
    selector: "main > section > div > p:nth-of-type(2)",
    xpath: "/html[1]/body[1]/main[1]/section[1]/div[1]/p[2]"
  });
  const laterSectionP = nodeOf("later-p", {
    tag: "p",
    label: "hdParameters main1section2div1p1 hdparametersdiv1p1 A string encoding name",
    selector: "main > section:nth-of-type(2) > div > p:nth-of-type(1)",
    xpath: "/html[1]/body[1]/main[1]/section[2]/div[1]/p[1]"
  });
  const res = matchEnvironmentNode(rules, savedP, [savedP, siblingP, laterSectionP]);
  assert.equal(res.status, "matched", JSON.stringify(res));
  if (res.status === "matched") assert.equal(res.node.ref, "nfpvj");

  const savedPre = nodeOf("pre-1", {
    tag: "pre",
    label: "hdExamples main1section3div1pre1 hdexamplesdiv1pre1 const result decode",
    selector: "main > section:nth-of-type(3) > div > pre:nth-of-type(1)",
    xpath: "/html[1]/body[1]/main[1]/section[3]/div[1]/pre[1]"
  });
  const siblingPre = nodeOf("pre-2", {
    tag: "pre",
    label: "hdExamples main1section3div1pre2 hdexamplesdiv1pre2 try decodeURIComponent value",
    selector: "main > section:nth-of-type(3) > div > pre:nth-of-type(2)",
    xpath: "/html[1]/body[1]/main[1]/section[3]/div[1]/pre[2]"
  });
  const preRes = matchEnvironmentNode(rules, savedPre, [savedPre, siblingPre]);
  assert.equal(preRes.status, "matched", JSON.stringify(preRes));
  if (preRes.status === "matched") assert.equal(preRes.node.ref, "pre-1");
});
