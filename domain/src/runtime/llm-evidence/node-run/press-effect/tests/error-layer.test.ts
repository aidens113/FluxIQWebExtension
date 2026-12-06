import assert from "node:assert/strict";
import test from "node:test";
import type { WebLlmPageEvidence, WebLlmSnapshotBinding } from "../../../sanitize";
import { fixturePacket, type FixtureElement } from "../../../page-view/tests/packet-fixture";
import { webRunnableNode } from "../../catalog";
import { webPressErrorLayer } from "../error-layer";
import { webPressSettled } from "../settled";

const CLICK = webRunnableNode("web.output.dom-click")!;

function bound(elements: readonly FixtureElement[], page: Partial<WebLlmPageEvidence> = {}): WebLlmSnapshotBinding {
  return { evidence: fixturePacket(elements, page), selectors: new Map(), records: new Map(), shadowHosts: new Map() } as WebLlmSnapshotBinding;
}

test("a press that leaves the re-rendered control covered by a non-dialog error/retry layer reports noEffect with the retry handle", async () => {
  const before = bound([
    { tag: "span", target: "t1095", role: "button", text: "Save for later" }
  ]);
  const after = bound([
    { tag: "span", target: "t1238", role: "button", text: "Save for later", coveredBy: ["t1243"], focused: true },
    { tag: "div", target: "t1243", covers: 9 },
    { tag: "p", target: "t1244", text: "Something went wrong. We could not save this item.", parent: "t1243" },
    { tag: "button", target: "t1245", text: "Try again", parent: "t1243" }
  ]);
  const note = webPressErrorLayer(CLICK, before, after, "t1095");
  assert.ok(note !== undefined);
  assert.match(note, /covering layer t1243/u);
  assert.match(note, /Something went wrong/u);
  assert.match(note, /t1245 "Try again"/u);

  let clock = 0;
  const settled = await webPressSettled(CLICK, before, after, "t1095", {
    look: async () => after,
    pressAgain: async () => true,
    sleep: async (ms) => { clock += ms; },
    now: () => clock,
    lasting: true
  });
  assert.equal(settled.presses, 1);
  assert.equal(settled.noEffect, note);
});

test("a press that opens a modal confirmation dialog is not treated as an error layer", () => {
  const before = bound([{ tag: "button", target: "t10", text: "Delete" }]);
  const after = bound([
    { tag: "button", target: "t10", text: "Delete", coveredBy: ["t20"], focused: true },
    { tag: "div", target: "t20", name: "Confirm delete", isDialog: { modal: true }, covers: 5 },
    { tag: "p", target: "t21", text: "Something went wrong? Confirm delete.", parent: "t20" }
  ]);
  assert.equal(webPressErrorLayer(CLICK, before, after, "t10"), undefined);
});

test("a press that leaves the control covered by a non-error layer is not treated as an error layer", () => {
  const before = bound([{ tag: "button", target: "t10", text: "Share" }]);
  const after = bound([
    { tag: "button", target: "t10", text: "Share", coveredBy: ["t20"], focused: true },
    { tag: "div", target: "t20", covers: 3 },
    { tag: "p", target: "t21", text: "Link copied to clipboard", parent: "t20" }
  ]);
  assert.equal(webPressErrorLayer(CLICK, before, after, "t10"), undefined);
});
