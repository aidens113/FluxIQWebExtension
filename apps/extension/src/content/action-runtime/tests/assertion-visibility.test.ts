import assert from "node:assert/strict";
import test, { type TestContext } from "node:test";
import { evaluateAssertion } from "../assertion-evaluation";
import { el, installStubDocument, stubDocument, type StubElement } from "../../tests/stub-dom";

const STORE_CARDS = [
  { id: "carden", label: "Carden Falls Supercenter" },
  { id: "oak", label: "Oak Ridge Market" },
  { id: "millbrook", label: "Millbrook Crossing Supercenter" }
] as const;

const HOSTS = ["body > header > div > vr-fulfillment-picker"] as const;
const MILLBROOK_BUTTON = "div > ul > li:nth-of-type(3) > button";
const CARDEN_FALLS = STORE_CARDS[0].id;
const MILLBROOK = STORE_CARDS[2].id;

function plainButton(text: string): StubElement {
  return el("button", { type: "button" }, text);
}

function installStoreChooser(
  t: TestContext,
  options: { chosen: string; open: boolean; beside?: () => StubElement[] }
): { chip: StubElement } {
  const document = stubDocument();
  const host = el("vr-fulfillment-picker", {});
  const root = host.attachShadow();
  const chosenStore = STORE_CARDS.find((store) => store.id === options.chosen) ?? STORE_CARDS[0];
  const chip = el("button", { type: "button", class: "chip" }, chosenStore.label);
  const items = STORE_CARDS.map((store) => {
    const action = store.id === options.chosen
      ? el("span", { class: "chosen" }, "Your store")
      : plainButton("Set as my store");
    return el("li", {}, el("span", {}, store.label), action);
  });
  const flyout = el("div", options.open ? { class: "flyout" } : { class: "flyout", hidden: "" }, el("ul", {}, ...items));
  root.append(chip, flyout, ...(options.beside ? options.beside() : []));
  document.append(el("html", {}, el("body", {}, el("header", {}, el("div", {}, host)))));
  installStubDocument(t, document);
  return { chip };
}

const visible = (target: Parameters<typeof evaluateAssertion>[1]) => evaluateAssertion({ kind: "visible", timeoutMs: 0 }, target);

test("a fresh page with the chooser closed: Millbrook's button is there, hidden by the flyout, and says so", async (t) => {
  installStoreChooser(t, { chosen: CARDEN_FALLS, open: false });
  const outcome = await visible({ selector: MILLBROOK_BUTTON, shadowHosts: HOSTS });
  assert.equal(outcome.held, false);
  assert.equal(outcome.judged, true);
  assert.match(outcome.actual, /^enclosed: /u);
});

test("the same page with the chooser open: the button is visible", async (t) => {
  installStoreChooser(t, { chosen: CARDEN_FALLS, open: true });
  const outcome = await visible({ selector: MILLBROOK_BUTTON, shadowHosts: HOSTS });
  assert.equal(outcome.held, true);
  assert.equal(outcome.actual, "it is visible");
});

test("asked of the light document alone, the widget's selector matches nothing, which is how the closed flyout passed", async (t) => {
  installStoreChooser(t, { chosen: CARDEN_FALLS, open: false });
  const outcome = await visible({ selector: MILLBROOK_BUTTON });
  assert.equal(outcome.held, false);
  assert.equal(outcome.judged, false);
});

test("Millbrook already chosen: the card says Your store in place of the button, flyout open or closed, and nothing matches", async (t) => {
  for (const open of [true, false]) {
    await t.test(open ? "flyout open" : "flyout closed", async (inner) => {
      const page = installStoreChooser(inner, { chosen: MILLBROOK, open });
      assert.match(page.chip.textContent ?? "", /Millbrook Crossing Supercenter/u);
      const outcome = await visible({ selector: MILLBROOK_BUTTON, shadowHosts: HOSTS });
      assert.equal(outcome.held, false);
      assert.equal(outcome.judged, false);
      assert.match(outcome.actual, /^nothing matched /u);
    });
  }
});

test("a control hidden alone, with everything around it shown, says what a hidden control always said", async (t) => {
  installStoreChooser(t, { chosen: CARDEN_FALLS, open: true, beside: () => {
    const follow = plainButton("Follow");
    follow.setAttribute("hidden", "");
    return [follow];
  } });
  const outcome = await visible({ selector: "button:nth-of-type(2)", shadowHosts: HOSTS });
  assert.equal(outcome.held, false);
  assert.equal(outcome.judged, true);
  assert.equal(outcome.actual, "it is present but not visible");
});
