import assert from "node:assert/strict";
import test from "node:test";
import { checkEnvironmentView, defineEnvironment, environmentActionInputSchema, environmentActionNodeParams, type EnvironmentNode, type EnvironmentView } from "@fluxiq/contracts/environment-nodes";
import { EnvironmentNodeIds, matchEnvironmentNode, renderEnvironmentView, type EnvironmentNodeRules } from "fluxiq/automation";
import { webEnvironment } from "..";
import { WEB_ENVIRONMENT_ACTION_NAMES, webEnvironmentActionRequiresDeclaration } from "../action-names";

const KEY = new Uint8Array(32).fill(7);
const rules: EnvironmentNodeRules = { environmentId: webEnvironment.id, attributes: webEnvironment.attributes, identity: webEnvironment.identity };

const page = (nodes: EnvironmentNode[], context?: Record<string, string>): EnvironmentView => ({ settled: true, nodes, ...(context === undefined ? {} : { context }) });
const button = (ref: string, attributes: EnvironmentNode["attributes"]): EnvironmentNode => ({ ref, attributes: { kind: "button", role: "button", tag: "button", ...attributes }, actions: ["click"] });

test("only what a person reads of a node is shown, and nothing that only tells nodes apart", () => {
  const shown = Object.entries(webEnvironment.attributes).filter(([, declaration]) => declaration.showToModel !== false).map(([name]) => name);
  for (const hidden of [
    "accessibleName",
    "stableName",
    "label",
    "testId",
    "elementId",
    "role",
    "tag",
    "selector",
    "xpath",
    "href",
    "classNames",
    "attributes",
    "drawing",
    "recordKey",
    "dialogName",
    "wayOut",
    "offer"
  ]) {
    assert.ok(Object.hasOwn(webEnvironment.attributes, hidden), hidden);
    assert.equal(webEnvironment.attributes[hidden]?.showToModel, false, hidden);
    assert.ok(!shown.includes(hidden), hidden);
  }
  assert.deepEqual(shown.slice(0, 2), ["kind", "text"]);
});

test("an attribute that omits showToModel is shown, while showToModel: false stays hidden", () => {
  const defaulted = defineEnvironment({ ...webEnvironment, attributes: { ...webEnvironment.attributes, badge: { weight: 2 }, hiddenTag: { showToModel: false } } });
  const shown = Object.entries(defaulted.attributes).filter(([, declaration]) => declaration.showToModel !== false).map(([name]) => name);
  assert.ok(shown.includes("badge"));
  assert.ok(!shown.includes("hiddenTag"));
});

test("no state a step changes counts toward identity", () => {
  for (const state of ["value", "options", "checked", "unchecked", "open", "closed", "selected", "pressed", "current", "marked", "disabled", "focused", "covered", "coveredBy"]) {
    assert.equal(webEnvironment.attributes[state]?.weight ?? 0, 0, state);
    assert.ok(!webEnvironment.identity.idFrom.includes(state), state);
  }
});

test("a line reads as a person reads the control, with no hidden attribute in it", () => {
  const view = page(
    [
      { ref: "0:1", attributes: { kind: "link", text: "Harbour tours", link: "/tours", href: "https://example.test/tours?session=zq81", role: "link", tag: "a", elementId: "nav-tours", classNames: ["nav-item"], selector: "nav > a" }, actions: ["click"] },
      { ref: "0:2", attributes: { kind: "field", text: "Email", value: "", required: true, role: "textbox", tag: "input" }, actions: ["click", "type", "clear"] },
      { ref: "0:3", attributes: { kind: "checkbox", text: "Remember me", checked: false, unchecked: true, role: "checkbox", tag: "input" }, actions: ["click", "check"] }
    ],
    { title: "Tours", url: "https://example.test/" }
  );
  assert.deepEqual(checkEnvironmentView(webEnvironment, view), { ok: true });
  const ids = new EnvironmentNodeIds(rules, KEY).assign(view);
  const id = (index: number): string => ids.get(view.nodes[index]!)!;
  assert.deepEqual(renderEnvironmentView(view, ids, { attributes: webEnvironment.attributes }).text.split("\n"), [
    "title: Tours",
    "url: https://example.test/",
    `[${id(0)}] link "Harbour tours" /tours · click`,
    `[${id(1)}] field "Email" value="" required · click, type, clear`,
    `[${id(2)}] checkbox "Remember me" unchecked · click, check`
  ]);
});

test("a control found again after its state, place and class changed is the same one, and another frame's is not", () => {
  const saved = button("a", { text: "Save draft", accessibleName: "Save draft", elementId: "save", classNames: ["btn", "idle"], selector: "form > button", frame: 1 });
  const moved = button("b", { text: "Save draft", accessibleName: "Save draft", elementId: "save", classNames: ["btn", "busy"], selector: "main > div > button", disabled: true, frame: 1 });
  const other = button("c", { text: "Discard", accessibleName: "Discard", elementId: "discard", classNames: ["btn", "idle"], selector: "form > button", frame: 1 });
  const found = matchEnvironmentNode(rules, saved, [other, moved]);
  assert.equal(found.status, "matched");
  assert.equal(found.status === "matched" ? found.node.ref : undefined, "b");
  const ids = new EnvironmentNodeIds(rules, KEY);
  const first = page([saved]);
  const before = ids.assign(first).get(saved);
  const elsewhere = { ...saved, attributes: { ...saved.attributes, frame: 2 } };
  assert.notEqual(ids.assign(page([elsewhere])).get(elsewhere), before);
});

test("two wordless controls that draw different pictures are never one control", () => {
  const ids = new EnvironmentNodeIds(rules, KEY);
  const heart = button("a", { drawing: "d1:heart", classNames: ["icon"] });
  const share = button("b", { drawing: "d1:share", classNames: ["icon"] });
  const before = ids.assign(page([heart])).get(heart);
  assert.notEqual(ids.assign(page([share])).get(share), before);
});

test("every action's parameters are ones a model tool can take, and each action on a control names it by id", () => {
  for (const [name, action] of Object.entries(webEnvironment.actions)) {
    assert.doesNotThrow(() => environmentActionInputSchema(action), name);
    assert.doesNotMatch(action.description, /\u2014/u, name);
  }
  assert.deepEqual([...environmentActionNodeParams(webEnvironment.actions.click)], ["target"]);
  assert.deepEqual([...environmentActionNodeParams(webEnvironment.actions.read)], ["target", "fields.*.target"]);
  assert.deepEqual([...environmentActionNodeParams(webEnvironment.actions.next_page)], ["list", "control"]);
  assert.deepEqual([...environmentActionNodeParams(webEnvironment.actions.keypress)], ["target"]);
  assert.deepEqual([...environmentActionNodeParams(webEnvironment.actions.navigate)], []);
  assert.deepEqual([...environmentActionNodeParams(webEnvironment.actions.back)], []);
  assert.deepEqual(Object.keys(webEnvironment.actions), [...WEB_ENVIRONMENT_ACTION_NAMES]);
  for (const [name, action] of Object.entries(webEnvironment.actions)) {
    const consequences = "consequences" in action ? action.consequences : undefined;
    assert.equal(webEnvironmentActionRequiresDeclaration(name, {}), consequences === "declared", name);
    assert.equal(
      webEnvironmentActionRequiresDeclaration(name, { submit: true }),
      consequences === "declared" || (typeof consequences === "object" && consequences !== null && "declaredWhen" in consequences && consequences.declaredWhen === "submit"),
      `${name}.submit`
    );
  }
});

test("the definition judges no press by its words: what lasts is the model's declaration", () => {
  assert.equal(webEnvironment.lastingAct, undefined);
  assert.ok(Object.values(webEnvironment.actions).every((action) => !Object.hasOwn(action, "lasting")));
});

test("a start is a whole web address", () => {
  const start = webEnvironment.scope?.start;
  assert.equal(start?.("https://example.test/tours"), true);
  for (const refused of ["example.test", "ftp://example.test", "javascript:alert(1)", "file:///c:/x", ""]) assert.equal(typeof start?.(refused), "string", refused);
});

test("a scope of sites allows its own pages and refuses the rest, a page with no address and an app's scope", () => {
  const allows = webEnvironment.scope?.allows;
  const at = (url?: string): EnvironmentView => page([], url === undefined ? undefined : { url });
  const scope = { sites: ["example.test"], acts: [] };
  assert.equal(allows?.(at("https://example.test/tours"), scope), true);
  assert.equal(allows?.(at("https://shop.example.test/"), scope), true);
  assert.equal(allows?.(at("https://other.test/"), scope), false);
  assert.equal(allows?.(at("https://notexample.test/"), scope), false);
  assert.equal(allows?.(at("about:blank"), scope), false);
  assert.equal(allows?.(at(), scope), false);
  assert.equal(allows?.(at("https://example.test/"), { apps: ["notepad.exe"], acts: [] }), false);
  assert.equal(allows?.(at("https://other.test/"), { acts: ["send"] }), true);
});

test("webEnvironment.result normalizes prose timeout errors to closed codes", () => {
  const timedOutProse = webEnvironment.result({
    status: "failed",
    payload: {},
    message: "Timed out waiting for text: packages",
    error: "Timed out waiting for text: packages"
  });
  assert.equal(timedOutProse.status, "failed");
  assert.equal(timedOutProse.error, "web.action.timeout");
  assert.equal(timedOutProse.message, "Timed out waiting for text: packages");

  const timedOutStatus = webEnvironment.result({
    status: "timed_out",
    payload: {},
    message: "Timed out waiting for text: results",
    error: "Timed out waiting for text: results"
  });
  assert.equal(timedOutStatus.error, "web.action.timeout");

  const closedCode = webEnvironment.result({
    status: "failed",
    payload: {},
    message: "Not found",
    error: "web.target.not_found"
  });
  assert.equal(closedCode.error, "web.target.not_found");
});

test("saved HN-style tbody list container matches across live front-page story updates and row shifts", () => {
  const saved: EnvironmentNode = {
    ref: "0:42",
    attributes: {
      kind: "list",
      tag: "tbody",
      role: "rowgroup",
      selector: "#hnmain > tbody > tr:nth-of-type(3) > td > table > tbody",
      xpath: "//*[@id=\"hnmain\"]/tbody[1]/tr[3]/td[1]/table[1]/tbody[1]"
    },
    actions: ["read_list"]
  };
  const headerLinksList: EnvironmentNode = {
    ref: "0:2",
    attributes: {
      kind: "list",
      tag: "ul",
      role: "list",
      selector: "#hnmain > tbody > tr:nth-of-type(1) ul",
      xpath: "//*[@id=\"hnmain\"]/tbody[1]/tr[1]/td[1]/ul[1]"
    },
    actions: ["read_list"]
  };
  const liveStoryTbody: EnvironmentNode = {
    ref: "0:88",
    attributes: {
      kind: "list",
      tag: "tbody",
      role: "rowgroup",
      selector: "#hnmain > tbody > tr:nth-of-type(4) > td > table > tbody",
      xpath: "//*[@id=\"hnmain\"]/tbody[1]/tr[4]/td[1]/table[1]/tbody[1]"
    },
    actions: ["read_list"]
  };
  const matched = matchEnvironmentNode(rules, saved, [headerLinksList, liveStoryTbody]);
  assert.equal(matched.status, "matched");
  if (matched.status === "matched") {
    assert.equal(matched.node.ref, "0:88");
  }

  // Contrast: before Fix #5, enclosingRecord stamped live story text as `recordKey`
  // (`compare: "exact"`), causing Core to reject the live tbody when stories changed.
  const staleSavedWithRecordKey: EnvironmentNode = {
    ...saved,
    attributes: { ...saved.attributes, recordKey: "1. Old HN Story 152 points by user1" }
  };
  const staleLiveWithRecordKey: EnvironmentNode = {
    ...liveStoryTbody,
    attributes: { ...liveStoryTbody.attributes, recordKey: "1. New HN Story 12 points by user9" }
  };
  assert.equal(matchEnvironmentNode(rules, staleSavedWithRecordKey, [staleLiveWithRecordKey]).status, "none");
});

test("Auction [nvjvr] and HN [nvowd] next controls advertise next_page alongside list so Core allows next_page({ list, control })", () => {
  const view = page([
    { ref: "0:nk2x4", attributes: { kind: "list", role: "list", tag: "ul", selector: "#results-list" }, actions: ["read_list", "next_page"] },
    { ref: "0:nvjvr", attributes: { kind: "link", text: "›", accessibleName: "Go to next search page", link: "/sch/i.html?_pgn=2", tag: "a" }, actions: ["click", "next_page"] },
    { ref: "0:tbody", attributes: { kind: "list", role: "rowgroup", tag: "tbody", selector: "#hnmain tbody" }, actions: ["read_list", "next_page"] },
    { ref: "0:nvowd", attributes: { kind: "link", text: "More", link: "/news?p=2", tag: "a" }, actions: ["click", "next_page"] }
  ], { url: "https://news.ycombinator.com/" });
  assert.deepEqual(checkEnvironmentView(webEnvironment, view), { ok: true });
  const nodeParams = [...environmentActionNodeParams(webEnvironment.actions.next_page)];
  assert.deepEqual(nodeParams, ["list", "control"]);
  const byRef = new Map(view.nodes.map((node) => [node.ref, node]));
  for (const call of [
    { list: "0:nk2x4", control: "0:nvjvr" },
    { list: "0:tbody", control: "0:nvowd" }
  ]) {
    for (const param of nodeParams) {
      const ref = call[param as keyof typeof call];
      const node = byRef.get(ref);
      assert.ok(node?.actions?.includes("next_page"), `${param}=${ref} missing next_page offer`);
    }
  }
});
