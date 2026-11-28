// What the type verb tells a person of its humanness (t1099): a typed text's gaps
// are one humanness pause, handed to the command's progress as their total and
// ended when the typing is done -- never one wait per keystroke. At humanness 0
// nothing is told. The page is faked as in `type.test.ts`.

import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import type { BrowserActionCommand, BrowserActionResult, BrowserActionValidation } from "../../../../types";
import type { ContentActionDependencies } from "../../../types";

class FakeInputElement {}
class FakeTextAreaElement {}
class FakeHTMLElement {}

async function installPlatform(t: TestContext) {
  const scope = globalThis as unknown as Record<string, unknown>;
  const names = ["HTMLInputElement", "HTMLTextAreaElement", "HTMLElement", "window"] as const;
  const before = Object.fromEntries(names.map((name) => [name, scope[name]]));
  const view: Record<string, unknown> = { innerWidth: 1280, innerHeight: 800, addEventListener: () => undefined };
  view.top = view;
  Object.assign(scope, { HTMLInputElement: FakeInputElement, HTMLTextAreaElement: FakeTextAreaElement, HTMLElement: FakeHTMLElement, window: view });
  t.after(() => Object.assign(scope, before));
  return (await import("../../../type")).typeAction;
}

function field(): Element {
  return Object.assign(Object.create(FakeInputElement.prototype as object) as object, { tagName: "INPUT", type: "text", isConnected: true, value: "", form: null, getAttribute: () => null }) as unknown as Element;
}

async function typeTold(typeAction: Awaited<ReturnType<typeof installPlatform>>, humanness: number | undefined) {
  const events: string[] = [];
  const planned: number[] = [];
  let gapsTyped: readonly number[] = [];
  const deps = {
    resolveTarget: () => ({ element: field(), resolution: {} }),
    checkActionability: () => ({ actionable: true, point: { x: 4, y: 4 }, detail: "the point 4,4 landed on the target" }),
    describeElement: () => ({}),
    captureSnapshot: () => ({}),
    keyboard: {
      typeText(target: { value: string }, text: string, gaps?: readonly number[]) {
        events.push("typing");
        target.value = text;
        gapsTyped = gaps ?? [];
        return gaps ? Promise.resolve() : undefined;
      },
      pressKey: () => ({ dispatched: true, defaultAction: "none", expected: "", detail: "", held: true })
    },
    progress: {
      wait: () => () => undefined,
      humanness: (plannedMs: number) => {
        planned.push(plannedMs);
        events.push("told");
        return () => events.push("ended");
      }
    },
    success: (action: BrowserActionCommand, startedAt: number, _message: string, validation: BrowserActionValidation): BrowserActionResult =>
      ({ commandId: action.commandId, actionType: action.actionType, status: "succeeded", validation, startedAt, finishedAt: startedAt })
  } as unknown as ContentActionDependencies;
  const command = { commandId: "cmd-type-told", actionType: "web.dom.type", text: "napkins and plates", ...(humanness === undefined ? {} : { humanness }) };
  await typeAction(command as BrowserActionCommand, deps, Date.now());
  return { events, planned, gapsTyped };
}

test("a typed text's gaps are told once, as their total, from before the typing until it is done", async (t) => {
  const typeAction = await installPlatform(t);
  const { events, planned, gapsTyped } = await typeTold(typeAction, 100);
  assert.deepEqual(events, ["told", "typing", "ended"]);
  assert.equal(planned.length, 1);
  assert.equal(planned[0], gapsTyped.reduce((sum, gap) => sum + gap, 0));
});

test("at humanness 0 nothing is told", async (t) => {
  const typeAction = await installPlatform(t);
  const { events } = await typeTold(typeAction, undefined);
  assert.deepEqual(events, ["typing"]);
});
