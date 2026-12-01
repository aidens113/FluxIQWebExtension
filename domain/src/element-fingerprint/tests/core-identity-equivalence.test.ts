// Plan acceptance 3: does Core's environment-node identity engine, given a web
// identity declaration, choose the same candidate as the web scorer on the web
// scorer's own fixtures? This test measures; it changes no matching code and
// no weight is tuned per fixture.
import assert from "node:assert/strict";
import test from "node:test";
import { matchEnvironmentNode, scoreEnvironmentNode, type EnvironmentNodeRules } from "fluxiq/automation";
import { createWebElementMatcher, WEB_ELEMENT_FINGERPRINT_WEIGHTS } from "..";
import { normalizeWebElementTarget } from "../../target-normalization";
import type { WebElementFingerprint, WebElementFingerprintCandidate } from "../matcher-contracts";

type Attributes = EnvironmentNodeRules["attributes"];
type Compare = NonNullable<Attributes[string]["compare"]>;

/** The compare kind that matches how the web scorer compares each signal. */
const WEB_COMPARE: Record<keyof typeof WEB_ELEMENT_FINGERPRINT_WEIGHTS, Compare | null> = {
  visibleText: "text",
  accessibleName: "text",
  label: "text",
  id: "exact",
  testId: "exact",
  automationId: "exact",
  entityId: "exact",
  statePath: "exact",
  role: "loose",
  tagName: "loose",
  entityKind: "loose",
  selector: "path",
  queryPath: "path",
  xpath: "path",
  // The web scorer compares origin then pathname; no compare kind does that, so
  // `path` (segments split on the web's separators) is the nearest.
  url: "path",
  classNames: "set",
  bounds: "bounds",
  attributes: "pairs",
  // The web scorer credits a candidate that is on screen; the saved side never
  // carries it, so the engine (which scores only what the saved side carries)
  // has nothing to compare. Declared for completeness, never fires.
  visibility: null
};

/**
 * What separates the segments of a web path, besides whitespace: the web scorer
 * splits a selector, query path, xpath or URL at `/` and `.` and at the
 * characters of a CSS selector (`> [ ] ( ) = :`). Core's neutral default is only
 * whitespace, `/` and `.`, so the web declares its own on each path attribute.
 */
const WEB_PATH_SEPARATORS = "/.>[]()=:";

const attributes: Attributes = Object.fromEntries(
  (Object.keys(WEB_ELEMENT_FINGERPRINT_WEIGHTS) as Array<keyof typeof WEB_ELEMENT_FINGERPRINT_WEIGHTS>).map((name) => [
    name,
    {
      weight: WEB_ELEMENT_FINGERPRINT_WEIGHTS[name],
      ...(WEB_COMPARE[name] ? { compare: WEB_COMPARE[name] } : {}),
      ...(WEB_COMPARE[name] === "path" ? { separators: WEB_PATH_SEPARATORS } : {})
    }
  ])
);

/** The web declaration under test. Thresholds are the engine defaults (the web resolver's own). */
const rules: EnvironmentNodeRules = {
  environmentId: "web-equivalence",
  attributes,
  identity: { idFrom: ["testId", "automationId", "id", "entityId", "statePath"] }
};

type Source = Parameters<typeof scoreEnvironmentNode>[1];
type Node = Source & { ref: string };
type Value = Source["attributes"][string];

function nodeOf(ref: string, signals: WebElementFingerprint & { isVisibleOnViewport?: boolean }): Node {
  const { statePath, metadata: _metadata, isVisibleOnViewport: _visible, ...rest } = signals as WebElementFingerprint & { isVisibleOnViewport?: boolean };
  const out: Record<string, Value | undefined> = { ...(rest as Record<string, Value>) };
  if (statePath !== undefined) out.statePath = typeof statePath === "string" ? statePath : `${statePath.namespace}.${statePath.path}`;
  for (const key of Object.keys(out)) if (out[key] === undefined) delete out[key];
  return { ref, attributes: out as Source["attributes"] };
}

const SEND: WebElementFingerprint = {"visibleText":"Send report","accessibleName":"Send report","label":"Send","id":"send","testId":"send-report","automationId":"send.command","entityId":"command.send","statePath":{"namespace":"app","path":"commands.send"},"role":"button","tagName":"button","entityKind":"command","selector":"main > button.primary","queryPath":"commands/send","xpath":"/html/body/main/button[2]","url":"https://example.test/reports/42?q=old","classNames":["button","primary"],"bounds":{"x":10,"y":20,"width":100,"height":40},"attributes":{"name":"send","data-kind":"command"}};
const EXACT: WebElementFingerprintCandidate = { ...SEND, candidateId: "exact", isVisibleOnViewport: true };
const ABSENT: WebElementFingerprintCandidate = {"candidateId":"absent","visibleText":"Send report","role":"button","tagName":"button","isVisibleOnViewport":true};
const NEARBY: WebElementFingerprintCandidate = {"candidateId":"nearby","visibleText":"Send a report","accessibleName":"Send summary","label":"Send report","id":"other","testId":"other","automationId":"other","entityId":"other","statePath":{"namespace":"app","path":"commands.other"},"role":"link","tagName":"a","entityKind":"link","selector":"main > a.primary","queryPath":"commands/other","xpath":"/html/body/main/a[1]","url":"https://example.test/reports/99","classNames":["primary","link"],"bounds":{"x":50,"y":30,"width":80,"height":30},"attributes":{"name":"other","data-kind":"command"},"isVisibleOnViewport":false};
const UNRELATED: WebElementFingerprintCandidate = {"candidateId":"unrelated","visibleText":"Cancel","accessibleName":"Close dialog","label":"Quit","id":"x","testId":"x","automationId":"x","entityId":"x","statePath":"other","role":"textbox","tagName":"input","entityKind":"input","selector":".unrelated","queryPath":"other","xpath":"/elsewhere","url":"https://elsewhere.test/reports/42","classNames":["unrelated"],"bounds":{"x":900,"y":900,"width":10,"height":10},"attributes":{"name":"other"},"isVisibleOnViewport":false};

// opaque-target-execution.test.ts: the repaired target as the domain resolves it
// (that test's DOMAIN_RESOLVED_TARGET, verbatim), read by the real
// `normalizeWebElementTarget`, and its two pages.
const RESOLVED_REPAIR = { handles: { element: "target.3" }, handleResolution: "named", tagName: "button", accessibleName: "Place order", visibleText: "Place order", selector: "#place-order-v2", metadata: { browserFrameId: 3, formId: "checkout" } };
const PLACE: WebElementFingerprint = normalizeWebElementTarget(RESOLVED_REPAIR, { source: "runtime" })!.fingerprint;
const WANTED = { candidateId: "wanted", tagName: "button", accessibleName: "Place order", visibleText: "Place order", selector: "#place-order-v2" };
const DECOY = { candidateId: "decoy", tagName: "button", accessibleName: "Cancel order", visibleText: "Cancel order", selector: "#cancel-order" };

type Fixture = { name: string; source: string; saved: WebElementFingerprint; candidates: WebElementFingerprintCandidate[] };
const fixtures: Fixture[] = [
  { name: "matcher.test: exact among all four", source: "tests/matcher.test.ts", saved: SEND, candidates: [EXACT, ABSENT, NEARBY, UNRELATED] },
  { name: "matcher.test: absent vs nearby (no exact)", source: "derived from tests/matcher.test.ts", saved: SEND, candidates: [ABSENT, NEARBY] },
  { name: "matcher.test: absent vs unrelated (no exact)", source: "derived from tests/matcher.test.ts", saved: SEND, candidates: [ABSENT, UNRELATED] },
  { name: "matcher.test: nearby vs unrelated (no exact)", source: "derived from tests/matcher.test.ts", saved: SEND, candidates: [NEARBY, UNRELATED] },
  { name: "matcher.test: exact alone", source: "derived from tests/matcher.test.ts", saved: SEND, candidates: [EXACT] },
  { name: "native-runtime.test: selector only", source: "output-nodes/tests/native-runtime.test.ts", saved: { selector: "#saved-control" }, candidates: [{ candidateId: "wrong", selector: "#other" }, { candidateId: "saved", selector: "#saved-control" }] },
  { name: "opaque-target: decoy and wanted", source: "tests/opaque-target-execution.test.ts", saved: PLACE, candidates: [DECOY, WANTED] },
  { name: "opaque-target: renumbered DOM", source: "tests/opaque-target-execution.test.ts", saved: PLACE, candidates: [{ ...DECOY, selector: "#place-order-v2" }, { ...WANTED, selector: "#checkout-submit-7f31a" }] }
];

type Outcome = { status: "matched" | "ambiguous" | "none"; ref: string | null };

function coreOutcome(fixture: Fixture): Outcome & { top: string } {
  const saved = nodeOf("saved", fixture.saved);
  const candidates = fixture.candidates.map((c) => nodeOf(c.candidateId, c));
  const result = matchEnvironmentNode(rules, saved, candidates);
  const top = [...candidates].map((c) => ({ ref: c.ref, score: scoreEnvironmentNode(rules, saved, c) }))
    .sort((a, b) => b.score.totalScore - a.score.totalScore || a.ref.localeCompare(b.ref))[0]!.ref;
  return { status: result.status, ref: result.status === "matched" ? result.node.ref : null, top };
}

const webMatcher = createWebElementMatcher();
const webBest = (fixture: Fixture): string | null => webMatcher.bestCandidate(fixture.saved, fixture.candidates)?.candidateId ?? null;

/**
 * Expected result per fixture: what the web scorer picks (`none` when it ranks
 * nothing at or above zero, its default floor), what the engine says (`matched:<ref>`,
 * `ambiguous` or `none`), and for any difference its cause. Under lead decision D1
 * (score over the saved side's weights; a missing attribute scores 0) the engine
 * charges a sparse candidate for what it lacks, so no difference remains on these
 * fixtures.
 */
const expected: Record<string, { web: string; core: string; cause?: string }> = {
  "matcher.test: exact among all four": { web: "exact", core: "matched:exact" },
  "matcher.test: absent vs nearby (no exact)": { web: "none", core: "none" },
  "matcher.test: absent vs unrelated (no exact)": { web: "none", core: "none" },
  "matcher.test: nearby vs unrelated (no exact)": { web: "none", core: "none" },
  "matcher.test: exact alone": { web: "exact", core: "matched:exact" },
  "native-runtime.test: selector only": { web: "saved", core: "matched:saved" },
  "opaque-target: decoy and wanted": { web: "wanted", core: "matched:wanted" },
  "opaque-target: renumbered DOM": { web: "wanted", core: "matched:wanted" }
};

test("the web declaration carries every web signal with its web weight", () => {
  for (const [name, weight] of Object.entries(WEB_ELEMENT_FINGERPRINT_WEIGHTS)) assert.equal(attributes[name]?.weight, weight, name);
  assert.equal(Object.keys(attributes).length, Object.keys(WEB_ELEMENT_FINGERPRINT_WEIGHTS).length);
});

test("every web path attribute declares the web's separators, and no other attribute does", () => {
  for (const [name, declaration] of Object.entries(attributes)) {
    assert.equal(declaration.separators, WEB_COMPARE[name as keyof typeof WEB_COMPARE] === "path" ? WEB_PATH_SEPARATORS : undefined, name);
  }
});

test("every fixture has an expected row and no row is stale", () => {
  assert.deepEqual(Object.keys(expected).sort(), fixtures.map((f) => f.name).sort());
});

for (const fixture of fixtures) {
  test(`engine vs web scorer: ${fixture.name}`, () => {
    const row = expected[fixture.name]!;
    const web = webBest(fixture) ?? "none";
    const core = coreOutcome(fixture);
    const coreText = core.status === "matched" ? `matched:${core.ref}` : core.status;
    assert.equal(web, row.web, "web scorer's choice");
    assert.equal(coreText, row.core, "engine's decision");
    const agree = coreText === `matched:${web}` || (web === "none" && core.status === "none");
    assert.equal(agree, row.cause === undefined, agree ? "a recorded difference no longer differs; remove its cause" : "an unrecorded difference");
    if (!agree) assert.ok(row.cause && row.cause.length > 0);
  });
}

test("equivalence tally: agreements and recorded differences", () => {
  const differences = Object.values(expected).filter((row) => row.cause !== undefined).length;
  assert.equal(fixtures.length, 8);
  assert.equal(fixtures.length - differences, 8, "agreements");
  assert.equal(differences, 0, "differences");
  // Signals with no exact counterpart: visibility is never on the saved side, so
  // the engine has nothing to compare, and url is compared as a path rather than
  // by origin then pathname. Neither changed a decision on these fixtures.
  assert.equal(attributes.visibility?.compare, undefined);
  assert.equal(attributes.url?.compare, "path");
});
