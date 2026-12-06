// Identity parity scenarios ported from `apps/extension/src/content/identity/tests/*`,
// `domain/src/runtime/llm-evidence/tests/stable-handles/tests/same-element.test.ts`,
// and `domain/src/runtime/llm-evidence/plan-resolution/tests/*` onto `webEnvironment`
// + Core's `matchEnvironmentNode`, `scoreEnvironmentNode`, `EnvironmentNodeIds`,
// and `renderEnvironmentView` so they survive Step 5 deletion.
import assert from "node:assert/strict";
import test from "node:test";
import type { EnvironmentNode, EnvironmentNodeAttributeMap, EnvironmentView } from "@fluxiq/contracts/environment-nodes";
import {
  EnvironmentNodeIds,
  matchEnvironmentNode,
  renderEnvironmentView,
  scoreEnvironmentNode,
  type EnvironmentNodeRules
} from "fluxiq/automation";
import { webEnvironment } from "..";

const KEY = new Uint8Array(32).fill(11);
const rules: EnvironmentNodeRules = {
  environmentId: webEnvironment.id,
  attributes: webEnvironment.attributes,
  identity: webEnvironment.identity
};

const viewOf = (nodes: EnvironmentNode[], context?: Record<string, string>): EnvironmentView => ({
  settled: true,
  nodes,
  ...(context === undefined ? {} : { context })
});

const control = (
  ref: string,
  attributes: EnvironmentNodeAttributeMap,
  actions: string[] = ["click"],
  secret?: string[]
): EnvironmentNode => ({
  ref,
  attributes,
  actions,
  ...(secret === undefined ? {} : { secret })
});

// --- 1. Record identity & repeated rows (record, record-veto, record-repeated-row, record-subject, record-identity) ---

const rowAction = (ref: string, recordKey?: string): EnvironmentNode =>
  control(ref, {
    kind: "button",
    tag: "button",
    role: "button",
    classNames: ["x1f4a"],
    text: "Row actions",
    accessibleName: "Row actions",
    ...(recordKey === undefined ? {} : { recordKey })
  });

test("record identity separates identical row buttons, tracks them across reordering, and never hands a gone row's id to another row", () => {
  const priyaA = rowAction("a", "usr_a91");
  const priyaB = rowAction("b", "usr_b17");
  const matched = matchEnvironmentNode(rules, priyaA, [priyaB, priyaA]);
  assert.equal(matched.status, "matched");
  assert.equal(matched.status === "matched" ? matched.node.ref : undefined, "a");
  assert.equal(scoreEnvironmentNode(rules, priyaA, priyaB).contradicted, true);
  assert.equal(scoreEnvironmentNode(rules, priyaA, priyaA).contradicted, false);

  const ids = new EnvironmentNodeIds(rules, KEY);
  const first = ids.assign(viewOf([priyaA, priyaB]));
  const idA = first.get(priyaA)!;
  const idB = first.get(priyaB)!;
  assert.notEqual(idA, idB);

  // Rows reorder: each keeps its own id.
  const reorderedA = rowAction("a2", "usr_a91");
  const reorderedB = rowAction("b2", "usr_b17");
  const second = ids.assign(viewOf([reorderedB, reorderedA]));
  assert.equal(second.get(reorderedA), idA);
  assert.equal(second.get(reorderedB), idB);

  // Recorded row leaves, leaving only the twin row: idA is retired, never given to priyaB.
  const onlyB = rowAction("b3", "usr_b17");
  const third = ids.assign(viewOf([onlyB]));
  assert.equal(third.get(onlyB), idB);
  assert.deepEqual(ids.lookup(idA), { status: "retired" });

  // A brand-new third row never inherits retired idA either.
  const priyaC = rowAction("c1", "usr_c44");
  const fourth = ids.assign(viewOf([priyaC]));
  assert.notEqual(fourth.get(priyaC), idA);
  assert.notEqual(fourth.get(priyaC), idB);
});

test("keyless repeated cards are told apart by card words in recordKey, and recordKey never leaks into model text", () => {
  const millbrook = control("m", {
    kind: "button",
    tag: "button",
    role: "button",
    text: "Set as my store",
    accessibleName: "Set as my store",
    recordKey: "Millbrook Crossing Supercenter 88 Ferris Rd"
  });
  const carden = control("c", {
    kind: "button",
    tag: "button",
    role: "button",
    text: "Set as my store",
    accessibleName: "Set as my store",
    recordKey: "Carden Falls Neighborhood Market 212 W Mill St"
  });
  const chosen = matchEnvironmentNode(rules, millbrook, [carden, millbrook]);
  assert.equal(chosen.status, "matched");
  assert.equal(chosen.status === "matched" ? chosen.node.ref : undefined, "m");
  assert.equal(scoreEnvironmentNode(rules, millbrook, carden).contradicted, true);

  const view = viewOf([carden, millbrook]);
  const ids = new EnvironmentNodeIds(rules, KEY);
  const assigned = ids.assign(view);
  const rendered = renderEnvironmentView(view, assigned, { attributes: webEnvironment.attributes }).text;
  assert.equal(rendered.includes("88 Ferris Rd"), false);
  assert.equal(rendered.includes("212 W Mill St"), false);
});

test("a control in no record carries no recordKey and matches normally", () => {
  const save = control("save", { kind: "button", tag: "button", role: "button", elementId: "save", text: "Save changes", accessibleName: "Save changes" });
  const matched = matchEnvironmentNode(rules, save, [save]);
  assert.equal(matched.status, "matched");
  assert.equal(matched.status === "matched" ? matched.score.normalizedScore : 0, 1);
});

// --- 2. Dialog identity (dialog, dialog-identity) ---

const closeInDialog = (ref: string, accessibleName: string, dialogName?: string): EnvironmentNode =>
  control(ref, {
    kind: "button",
    tag: "div",
    role: "button",
    text: "✕",
    accessibleName,
    classNames: ["x1pycuky", "xu37y6r"],
    ...(dialogName === undefined ? {} : { dialogName })
  });

test("dialogName separates look-alike close buttons across dialogs and retires the closed dialog's id", () => {
  const chatClose = closeInDialog("chat", "Close chat", "Chat with Elena Sokolova");
  const promptClose = closeInDialog("prompt", "Close", "Turn on notifications?");

  const chosen = matchEnvironmentNode(rules, chatClose, [promptClose, chatClose]);
  assert.equal(chosen.status, "matched");
  assert.equal(chosen.status === "matched" ? chosen.node.ref : undefined, "chat");
  assert.equal(scoreEnvironmentNode(rules, chatClose, promptClose).contradicted, true);

  const ids = new EnvironmentNodeIds(rules, KEY);
  const withChat = ids.assign(viewOf([chatClose]));
  const chatId = withChat.get(chatClose)!;

  // Chat dialog re-renders fresh: keeps its id.
  const chatAgain = closeInDialog("chat-2", "Close chat", "Chat with Elena Sokolova");
  assert.equal(ids.assign(viewOf([chatAgain])).get(chatAgain), chatId);

  // Chat closes, notifications prompt opens: chatId is retired and never handed to promptClose.
  const promptOnly = ids.assign(viewOf([promptClose]));
  assert.notEqual(promptOnly.get(promptClose), chatId);
  assert.deepEqual(ids.lookup(chatId), { status: "retired" });

  // dialogName is hidden from the model text.
  const view = viewOf([chatClose]);
  const rendered = renderEnvironmentView(view, new EnvironmentNodeIds(rules, KEY).assign(view), { attributes: webEnvironment.attributes }).text;
  assert.equal(rendered.includes("Chat with Elena Sokolova"), false);
});

// --- 3. Drifted controls vs impostors, ambiguity, and created type/click nodes (veto, score, created-node-identity) ---

const RECORDED_SAVE = control("recorded", {
  kind: "button",
  tag: "button",
  role: "button",
  elementId: "save-settings",
  testId: "save-changes",
  selector: "#save-settings",
  classNames: ["btn", "btn-primary"],
  text: "Save changes",
  accessibleName: "Save changes"
});

const DISCARD_BUTTON = control("discard", {
  kind: "button",
  tag: "button",
  role: "button",
  elementId: "discard-settings",
  testId: "discard-changes",
  selector: "#discard-settings",
  classNames: ["btn", "btn-secondary"],
  text: "Discard changes",
  accessibleName: "Discard changes"
});

test("drifted controls clear the match floor while impostors wearing the same classes are refused", () => {
  const drifted = [
    control("reworded-with-ids", {
      kind: "button",
      tag: "button",
      role: "button",
      elementId: "save-settings",
      testId: "save-changes",
      selector: "#save-settings",
      classNames: ["btn", "btn-primary"],
      text: "Apply changes",
      accessibleName: "Apply changes"
    }),
    control("no-testid", {
      kind: "button",
      tag: "button",
      role: "button",
      elementId: "save-settings",
      selector: "#save-settings",
      classNames: ["btn", "btn-primary"],
      text: "Save changes",
      accessibleName: "Save changes"
    }),
    control("shortened-text", {
      kind: "button",
      tag: "button",
      role: "button",
      classNames: ["btn", "btn-primary"],
      text: "Save",
      accessibleName: "Save changes"
    })
  ];
  const tightDrift = control("text-only-no-testid", {
    kind: "button",
    tag: "button",
    role: "button",
    elementId: "save-settings",
    selector: "#save-settings",
    classNames: ["btn", "btn-primary"],
    text: "Apply changes",
    accessibleName: "Apply changes"
  });
  const impostors = [
    control("delete", {
      kind: "button",
      tag: "button",
      role: "button",
      classNames: ["btn", "btn-primary"],
      text: "Delete workspace",
      accessibleName: "Delete workspace"
    }),
    control("invite", {
      kind: "button",
      tag: "button",
      role: "button",
      classNames: ["btn", "btn-primary"],
      text: "Invite members",
      accessibleName: "Invite members"
    }),
    control("nameless", {
      kind: "button",
      tag: "button",
      role: "button",
      classNames: ["btn", "btn-primary"]
    }),
    DISCARD_BUTTON
  ];

  const driftScores = drifted.map((candidate) => {
    const found = matchEnvironmentNode(rules, RECORDED_SAVE, [DISCARD_BUTTON, candidate]);
    assert.equal(found.status, "matched", candidate.ref);
    assert.equal(found.status === "matched" ? found.node.ref : undefined, candidate.ref);
    return found.status === "matched" ? found.score.normalizedScore : -1;
  });
  const impostorScores = impostors.map((candidate) => {
    const refused = matchEnvironmentNode(rules, RECORDED_SAVE, [candidate]);
    assert.equal(refused.status, "none", `impostor ${candidate.ref} must be refused`);
    return scoreEnvironmentNode(rules, RECORDED_SAVE, candidate).normalizedScore;
  });
  const tightScore = scoreEnvironmentNode(rules, RECORDED_SAVE, tightDrift).normalizedScore;
  assert.ok(Math.max(...impostorScores) < tightScore, `tight drift (${tightScore}) stays above every impostor`);
  assert.ok(Math.max(...impostorScores) < Math.min(...driftScores), "impostors and drifted controls stay strictly separated");
});

test("identical twins are reported ambiguous, thin family-only queries never guess, and an empty pool is none", () => {
  const primary = control("primary", { kind: "button", tag: "button", role: "button", testId: "choice-primary", selector: '[data-testid="choice-primary"]', text: "Continue", accessibleName: "Continue" });
  const secondary = control("secondary", { kind: "button", tag: "button", role: "button", testId: "choice-secondary", selector: '[data-testid="choice-secondary"]', text: "Continue", accessibleName: "Continue" });

  // Distinguishing testId picks secondary cleanly.
  const resolved = matchEnvironmentNode(rules, secondary, [primary, secondary]);
  assert.equal(resolved.status, "matched");
  assert.equal(resolved.status === "matched" ? resolved.node.ref : undefined, "secondary");

  // Without distinguishing identity, twins tie as ambiguous.
  const bare = control("saved", { tag: "button", text: "Continue" });
  assert.equal(matchEnvironmentNode(rules, bare, [primary, secondary]).status, "ambiguous");
  assert.equal(matchEnvironmentNode(rules, control("family", { tag: "button", role: "button" }), [primary, secondary]).status, "ambiguous");
  assert.equal(matchEnvironmentNode(rules, RECORDED_SAVE, []).status, "none");
});

test("a created type node's identity matches its own input regardless of typed value and refuses other fields", () => {
  const nameInput = control("name", { kind: "field", tag: "input", role: "textbox", testId: "instruction-name", selector: '[data-testid="instruction-name"]', accessibleName: "Name", label: "Name", value: "" }, ["click", "type", "clear"]);
  const nameTyped = control("name-typed", { ...nameInput.attributes, value: "Ada Lovelace" }, ["click", "type", "clear"]);
  const emailInput = control("email", { kind: "field", tag: "input", role: "textbox", testId: "instruction-email", selector: '[data-testid="instruction-email"]', accessibleName: "Email", label: "Email" }, ["click", "type", "clear"]);
  const planSelect = control("plan", { kind: "select", tag: "select", role: "combobox", testId: "instruction-plan", selector: '[data-testid="instruction-plan"]', accessibleName: "Plan", label: "Plan" }, ["click", "select"]);

  const matched = matchEnvironmentNode(rules, nameInput, [emailInput, planSelect, nameTyped]);
  assert.equal(matched.status, "matched");
  assert.equal(matched.status === "matched" ? matched.node.ref : undefined, "name-typed");
  assert.equal(matched.status === "matched" ? matched.score.normalizedScore : 0, 1);

  for (const wrong of [emailInput, planSelect]) {
    assert.equal(matchEnvironmentNode(rules, nameInput, [wrong]).status, "none", wrong.ref);
  }
});

// --- 4. Wordless icon drawings (drawing, score, identity-guard) ---

test("wordless icon controls are separated by drawing, keep their id when repainted, and hide drawing from the model", () => {
  const saveIcon = control("save", { kind: "button", tag: "span", classNames: ["q8f2"], selector: "li:nth-of-type(2) > div > span:nth-of-type(1)", drawing: "d1.1x9kq3" });
  const shareIcon = control("share", { kind: "button", tag: "span", classNames: ["q8f2"], selector: "li:nth-of-type(2) > div > span:nth-of-type(1)", drawing: "d1.7m2p0a" });

  const matched = matchEnvironmentNode(rules, saveIcon, [shareIcon, saveIcon]);
  assert.equal(matched.status, "matched");
  assert.equal(matched.status === "matched" ? matched.node.ref : undefined, "save");
  assert.equal(scoreEnvironmentNode(rules, saveIcon, shareIcon).contradicted, true);

  // Without drawing, two identical wordless spans are ambiguous.
  const bare = control("bare", { kind: "button", tag: "span", classNames: ["q8f2"], selector: "li:nth-of-type(2) > div > span:nth-of-type(1)" });
  assert.equal(matchEnvironmentNode(rules, bare, [shareIcon, saveIcon]).status, "ambiguous");

  // Repainted icon (pressed state flipped) keeps its id; different drawing retires it.
  const ids = new EnvironmentNodeIds(rules, KEY);
  const firstId = ids.assign(viewOf([saveIcon])).get(saveIcon)!;
  const repainted = control("save-on", { ...saveIcon.attributes, pressed: true });
  assert.equal(ids.assign(viewOf([repainted])).get(repainted), firstId);
  assert.notEqual(ids.assign(viewOf([shareIcon])).get(shareIcon), firstId);
  assert.deepEqual(ids.lookup(firstId), { status: "retired" });

  const view = viewOf([saveIcon]);
  const rendered = renderEnvironmentView(view, new EnvironmentNodeIds(rules, KEY).assign(view), { attributes: webEnvironment.attributes }).text;
  assert.equal(rendered.includes("d1.1x9kq3"), false);
});

// --- 5. Stable facts, read targets, and state invariance (identity-stable-facts, veto-read-target, read-words, stable-name) ---

test("a quantity box survives per-load id and class drift by its label and role, and hides its fingerprint from model text", () => {
  const savedQty = control("qty", {
    kind: "field",
    tag: "input",
    role: "textbox",
    label: "Quantity",
    elementId: "fb1l6ufkg",
    selector: "#fb1l6ufkg",
    classNames: ["q7k2-qty"],
    value: "1"
  }, ["click", "type"]);
  const nextVisitQty = control("qty-new", {
    kind: "field",
    tag: "input",
    role: "textbox",
    label: "Quantity",
    classNames: ["q7k2-qty", "is-focused"],
    value: "3"
  }, ["click", "type"]);
  const search = control("search", {
    kind: "field",
    tag: "input",
    role: "searchbox",
    accessibleName: "Search",
    selector: 'input[name="q"]',
    testId: "search-box",
    attributes: { name: "q", placeholder: "Search Farbazaar" }
  }, ["click", "type"]);

  const matched = matchEnvironmentNode(rules, savedQty, [search, nextVisitQty]);
  assert.equal(matched.status, "matched");
  assert.equal(matched.status === "matched" ? matched.node.ref : undefined, "qty-new");

  const view = viewOf([search, savedQty]);
  const rendered = renderEnvironmentView(view, new EnvironmentNodeIds(rules, KEY).assign(view), { attributes: webEnvironment.attributes }).text;
  for (const hidden of ["fb1l6ufkg", "q7k2-qty", "#fb1l6ufkg", "search-box"]) {
    assert.equal(rendered.includes(hidden), false, `${hidden} must not appear in rendered view`);
  }
});

test("a labelled read target still matches after its displayed words change, while an unlabelled press with changed words is refused", () => {
  const savedRead = control("total", {
    kind: "text",
    tag: "p",
    role: "paragraph",
    selector: "#summary > p:nth-of-type(2)",
    label: "Amount due",
    accessibleName: "Amount due",
    text: "Total 40.00"
  }, ["read"]);
  const afterDiscount = control("total-after", {
    kind: "text",
    tag: "p",
    role: "paragraph",
    selector: "#summary > p:nth-of-type(2)",
    label: "Amount due",
    accessibleName: "Amount due",
    text: "Total 36.00"
  }, ["read"]);
  const sibling = control("fines", {
    kind: "text",
    tag: "p",
    role: "paragraph",
    selector: "#summary > p:nth-of-type(3)",
    label: "Fines",
    accessibleName: "Fines",
    text: "Fines 0.00"
  }, ["read"]);

  const matched = matchEnvironmentNode(rules, savedRead, [sibling, afterDiscount]);
  assert.equal(matched.status, "matched");
  assert.equal(matched.status === "matched" ? matched.node.ref : undefined, "total-after");

  // A press target known only by its old words and tag is refused when words change to an unrelated label.
  const barePress = control("press", { kind: "button", tag: "button", text: "Confirm payment", accessibleName: "Confirm payment" });
  const otherPress = control("other", { kind: "button", tag: "button", text: "Cancel request", accessibleName: "Cancel request" });
  assert.equal(matchEnvironmentNode(rules, barePress, [otherPress]).status, "none");
});

// --- 6. Stable handles across view updates & shadow-host/secret isolation (same-element, shadow-host-identity) ---

const productCard = (ref: string, sku: string, title: string, position: number): EnvironmentNode =>
  control(ref, {
    kind: "link",
    tag: "a",
    role: "link",
    text: title,
    selector: `main > ul > li:nth-of-type(${position}) > a`,
    recordKey: sku
  });

test("stable ids survive insertions above and list reordering, retire recycled slots, and never conflate different element kinds or frames", () => {
  const ids = new EnvironmentNodeIds(rules, KEY);
  const soft = productCard("c1", "a", "Soft towel", 1);
  const bath = productCard("c2", "b", "Bath towel", 2);
  const hand = productCard("c3", "c", "Hand towel", 3);
  const first = ids.assign(viewOf([soft, bath, hand]));
  const idSoft = first.get(soft)!;
  const idBath = first.get(bath)!;
  const idHand = first.get(hand)!;

  // Banner inserted above: cards below keep their ids, banner gets a fresh id.
  const banner = productCard("ad", "ad", "Sponsored towel", 1);
  const softShifted = productCard("c1b", "a", "Soft towel", 2);
  const bathShifted = productCard("c2b", "b", "Bath towel", 3);
  const handShifted = productCard("c3b", "c", "Hand towel", 4);
  const second = ids.assign(viewOf([banner, softShifted, bathShifted, handShifted]));
  assert.equal(second.get(softShifted), idSoft);
  assert.equal(second.get(bathShifted), idBath);
  assert.equal(second.get(handShifted), idHand);
  assert.equal([idSoft, idBath, idHand].includes(second.get(banner)!), false);

  // Filtered and reordered view drops Bath towel: Hand and Soft keep ids; Bath is retired.
  const handTop = productCard("c3c", "c", "Hand towel", 1);
  const softSecond = productCard("c1c", "a", "Soft towel", 2);
  const third = ids.assign(viewOf([handTop, softSecond]));
  assert.equal(third.get(handTop), idHand);
  assert.equal(third.get(softSecond), idSoft);
  assert.deepEqual(ids.lookup(idBath), { status: "retired" });

  // Recycled slot at position 1 for another item ("Beach towel", sku "z"): gets a new id, never idSoft or idHand.
  const recycled = productCard("c1d", "z", "Beach towel", 1);
  const fourth = ids.assign(viewOf([recycled]));
  assert.equal([idSoft, idBath, idHand].includes(fourth.get(recycled)!), false);

  // Different tag/role with identical words ("Soft towel" as h2 heading) never takes the link's id.
  const heading = control("h", { kind: "h2", tag: "h2", role: "heading", text: "Soft towel", selector: "main > h2" }, []);
  const fifth = ids.assign(viewOf([heading]));
  assert.notEqual(fifth.get(heading), idSoft);

  // Across frames, identical controls never share an id.
  const frameIds = new EnvironmentNodeIds(rules, KEY);
  const inFrame1 = control("f1", { kind: "button", tag: "button", role: "button", text: "Search", frame: 1 });
  const inFrame2 = control("f2", { kind: "button", tag: "button", role: "button", text: "Search", frame: 2 });
  const assignedFrames = frameIds.assign(viewOf([inFrame1, inFrame2]));
  assert.notEqual(assignedFrames.get(inFrame1), assignedFrames.get(inFrame2));
});

test("two shadow-hosted widgets with distinct host-qualified selectors match distinctly and never leak selectors or secret values", () => {
  const consentAccept = control("w1", {
    kind: "button",
    tag: "button",
    role: "button",
    text: "Accept all",
    accessibleName: "Accept all",
    selector: "body > rf-consent >> button.primary"
  });
  const assistantSend = control("w2", {
    kind: "button",
    tag: "button",
    role: "button",
    text: "Send",
    accessibleName: "Send",
    selector: "body > rf-assistant >> button.primary"
  });
  const secretCard = control(
    "card",
    {
      kind: "field",
      tag: "input",
      role: "textbox",
      label: "Card number",
      elementId: "card",
      selector: "#card",
      classNames: ["card-field"],
      attributes: { name: "cardnumber" },
      value: "4111-1111-1111-1111"
    },
    ["click", "type"],
    ["value"]
  );

  const matched = matchEnvironmentNode(rules, consentAccept, [assistantSend, consentAccept]);
  assert.equal(matched.status, "matched");
  assert.equal(matched.status === "matched" ? matched.node.ref : undefined, "w1");

  const view = viewOf([consentAccept, assistantSend, secretCard]);
  const rendered = renderEnvironmentView(view, new EnvironmentNodeIds(rules, KEY).assign(view), { attributes: webEnvironment.attributes }).text;
  assert.equal(rendered.includes("rf-consent"), false);
  assert.equal(rendered.includes("rf-assistant"), false);
  assert.equal(rendered.includes("4111-1111-1111-1111"), false);
});
