import assert from "node:assert/strict";
import test from "node:test";
import { accountFor, tally } from "../check/account.mjs";
import { loadCore } from "../load-core.mjs";
import { buildView } from "../node-tree/build-view.mjs";
import { provePage } from "../prove-page.mjs";

const core = await loadCore("dist");
const rules = { environment: core.webEnvironment, isSensitiveFieldSignature: core.isSensitiveFieldSignature };

let sequence = 0;
const text = (words) => ({ text: words });
const element = (tag, attributes = {}, children = [], more = {}) => ({ tag, handle: `t${(sequence += 1)}`, attributes, children, ...more });
const capture = (...children) => ({ tree: element("body", {}, children), metadata: { title: "Ferry times", finalUrl: "https://ferry.test/times?day=2" }, coverage: { hiddenElements: 0, inaccessibleFrames: 0 } });
const prove = (page) => provePage(core, page, { all: "", first5: "" });
/** A page's lines without their ids, which are Core's to choose. */
const lines = (page) => prove(page).texts.whole.split("\n").slice(2).map((line) => line.replace(/\[[^\]]+\] /u, ""));

test("a link around one element is one line, and around several it keeps each of them", () => {
  assert.deepEqual(lines(capture(element("a", { href: "/fares" }, [element("span", {}, [text("Fares")])]))), ['link "Fares" /fares · click']);
  assert.deepEqual(lines(capture(element("a", { href: "/fares" }, [element("span", {}, [text("Fares")]), element("b", {}, [text("from 4")])]))), ["link /fares · click", '  "Fares"', '  "from 4"']);
});

test("a field says its label and its state, the label says nothing, and a checkbox says which way it is", () => {
  const page = capture(
    element("label", { for: "email" }, [text("Email")]),
    element("input", { id: "email", type: "email", required: "" }, [], { value: "a@b.test" }),
    element("label", {}, [element("input", { type: "checkbox" }, [], { checked: false, value: "on" }), element("span", {}, [text("Return trip")])])
  );
  assert.deepEqual(lines(page), ['field:email "Email" value="a@b.test" required · click, type, clear', 'checkbox "Return trip" unchecked · click, check']);
  const { account } = prove(page);
  assert.deepEqual([tally(account.texts), tally(account.authored), tally(account.controls)], [{ shown: 2 }, { shown: 1 }, { shown: 2 }]);
});

test("a select says its options and the chosen one's words", () => {
  const page = capture(element("select", {}, [element("option", { value: "1" }, [text("Morning")], { selected: true }), element("option", { value: "2" }, [text("Evening")], { selected: false })], { value: ["1"] }));
  assert.deepEqual(lines(page), ['select value="Morning" options=["Morning","Evening"] · select']);
  assert.deepEqual(tally(prove(page).account.controls), { shown: 1, "an option of its select": 2 });
});

test("a secret field's value is never in the view, and is accounted for as withheld", () => {
  const page = capture(element("input", { type: "password", "aria-label": "Password" }, [], { value: "hunter2" }));
  const proof = prove(page);
  assert.ok(!JSON.stringify(proof.built.view).includes("hunter2"));
  assert.deepEqual(proof.built.view.nodes[0].secret, ["value"]);
  assert.deepEqual(tally(proof.account.authored), { shown: 1, withheld: 1 });
});

test("a value shaped like a card number is withheld by Core and accounted for, not lost", () => {
  const proof = prove(capture(element("p", {}, [text("Paid with 4111 1111 1111 1111 today")])));
  assert.ok(!proof.texts.whole.includes("4111 1111"));
  assert.deepEqual(tally(proof.account.texts), { withheld: 1 });
});

test("a repeated record is a node of its own, so its parts stand under it", () => {
  const record = (name, fare) => element("div", {}, [element("h3", {}, [text(name)]), element("p", {}, [text(fare)])]);
  const page = capture(element("div", {}, ["Harbour", "Island", "North", "South", "East", "West"].map((name, index) => record(`${name} line`, `Fare ${index + 10}.00`))));
  assert.deepEqual(lines(page).slice(0, 4), ["list · read_list", "  item", '    h3 "Harbour line"', '    "Fare 10.00"']);
  const { view } = buildView(page, rules);
  assert.equal(view.nodes[0].children.length, 6);
});

test("the address the model reads is relative on the page's own site, and the whole one is never shown", () => {
  const page = capture(element("a", { href: "https://ferry.test/book?line=3" }, [text("Book")]), element("a", { href: "https://other.test/x" }, [text("Other")]));
  assert.deepEqual(lines(page), ['link "Book" /book?line=3 · click', 'link "Other" https://other.test/x · click']);
});

test("a text the view does not say is missing, each time the page holds it", () => {
  const page = capture(element("p", {}, [text("Departs 9:00")]), element("p", {}, [text("Departs 9:00")]));
  const built = buildView(page, rules);
  const accountOf = (view, rendered) => {
    const ids = new core.EnvironmentNodeIds(core.environmentNodeRules(core.webEnvironment), new Uint8Array(32)).assign(view);
    const whole = core.renderEnvironmentView(view, ids, { attributes: core.webEnvironment.attributes }).text;
    return accountFor({ ...built, view, ids, text: rendered(whole), more: [], screened: core.screenedEnvironmentViewText });
  };
  assert.deepEqual(tally(accountOf(built.view, (whole) => whole).texts), { shown: 2 });
  const withoutLast = accountOf(built.view, (whole) => whole.split("\n").slice(0, -1).join("\n"));
  assert.deepEqual(tally(withoutLast.texts), { shown: 1, missing: 1 });
  const once = { ...built.view, nodes: [{ ...built.view.nodes[0], children: [] }] };
  assert.deepEqual(tally(accountOf(once, (whole) => whole).texts), { shown: 1, missing: 1 });
});

test("a control whose line is gone is missing, and one only a script can focus is not a control", () => {
  const page = capture(element("button", {}, [text("Search")]), element("div", { tabindex: "-1" }, [text("Results")]));
  const built = buildView(page, rules);
  const ids = new core.EnvironmentNodeIds(core.environmentNodeRules(core.webEnvironment), new Uint8Array(32)).assign(built.view);
  const whole = core.renderEnvironmentView(built.view, ids, { attributes: core.webEnvironment.attributes }).text;
  const account = (shown) => tally(accountFor({ ...built, ids, text: shown, more: [], screened: core.screenedEnvironmentViewText }).controls);
  assert.deepEqual(account(whole), { shown: 1, "not a control": 1 });
  assert.deepEqual(account(whole.split("\n").filter((line) => !line.includes("button")).join("\n")), { missing: 1, "not a control": 1 });
});

test("two controls that read the same have ids of their own, kept when the page is reported again", () => {
  const { identity } = prove(capture(...Array.from({ length: 5 }, () => element("button", {}, [text("Add")]))));
  assert.deepEqual({ ...identity, again: 0 }, { nodes: 5, shared: 0, changedAgain: 0, changedInAnotherRun: 0, again: 0 });
});
