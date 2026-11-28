// Coverage of what the pace tells a person (t1099): a navigation's booking and a
// read's paced page loads are told as `site_pace` with their known length --
// `rate_limited` while a refusal's hold lasts, `loads_spaced` after -- and a load
// the pace does not hold tells nothing. The debounce itself is the port's
// (`shared/action-progress/tests/`); here the port only records what it was told.

import assert from "node:assert/strict";
import test from "node:test";
import { recordingPort } from "../../../shared/action-progress/tests/recording-port";
import { PAGE_LOAD_PACE_MESSAGE } from "../../../shared/protocol";
import { paceNavigation } from "../navigation-pace";
import { OriginPace } from "../origin-pace";
import { PAGE_LOAD_PACE_SETTINGS } from "../pace-settings";
import { withPagePace } from "../paced-page-loads";

const STORE = "http://127.0.0.1:4173";
const PAGE = `${STORE}/everything-store/s?k=kettle&page=2`;
const TAB_ID = 9;
const { refusalWaitMs, spacingMs } = PAGE_LOAD_PACE_SETTINGS;

const noPause = async (): Promise<void> => undefined;

test("a navigation held by a refusal is told as the site asking to slow down, the next as loads spaced, with their lengths", async () => {
  const clock = { now: 0 };
  const pace = new OriginPace(PAGE_LOAD_PACE_SETTINGS, () => clock.now);
  const { told, ended, port } = recordingPort();
  pace.noteRefusal(STORE, 429);
  await paceNavigation(pace, PAGE, noPause, port);
  await paceNavigation(pace, PAGE, noPause, port);
  assert.deepEqual(told, [
    { kind: "site_pace", reason: "rate_limited", knownMs: refusalWaitMs },
    { kind: "site_pace", reason: "loads_spaced", knownMs: refusalWaitMs + 2 * spacingMs }
  ]);
  assert.equal(ended.length, 2, "each wait is ended when its pause is over");
});

test("a navigation the pace does not hold tells nothing", async () => {
  const pace = new OriginPace(PAGE_LOAD_PACE_SETTINGS, () => 0);
  const { told, port } = recordingPort();
  await paceNavigation(pace, PAGE, noPause, port);
  await paceNavigation(pace, "about:blank", noPause, port);
  assert.deepEqual(told, []);
});

test("a read's paced page loads are told with the wait the page was answered, and ended when the read returns", async (t) => {
  type Listener = (message: unknown, sender: unknown, sendResponse: (response?: unknown) => void) => boolean;
  const listeners = new Set<Listener>();
  const global = globalThis as { chrome?: unknown };
  const before = global.chrome;
  t.after(() => { global.chrome = before; });
  global.chrome = { runtime: { onMessage: { addListener: (listener: Listener) => void listeners.add(listener), removeListener: (listener: Listener) => void listeners.delete(listener) } } };
  const clock = { now: 0 };
  const pace = new OriginPace(PAGE_LOAD_PACE_SETTINGS, () => clock.now);
  const { told, ended, port } = recordingPort();
  const sender = { tab: { id: TAB_ID }, frameId: 0, url: PAGE };
  const deliver = (message: unknown): void => {
    for (const listener of listeners) listener(message, sender, () => undefined);
  };
  await withPagePace(pace, TAB_ID, 0, async () => {
    deliver({ type: PAGE_LOAD_PACE_MESSAGE, kind: "load" });
    deliver({ type: PAGE_LOAD_PACE_MESSAGE, kind: "refused", status: 429 });
    deliver({ type: PAGE_LOAD_PACE_MESSAGE, kind: "load" });
    deliver({ type: PAGE_LOAD_PACE_MESSAGE, kind: "load" });
  }, port);
  assert.deepEqual(told, [
    { kind: "site_pace", reason: "rate_limited", knownMs: refusalWaitMs },
    { kind: "site_pace", reason: "loads_spaced", knownMs: refusalWaitMs + 2 * spacingMs }
  ], "the first load went at once and told nothing");
  assert.equal(ended.length, 2, "a newer booking ends the one before it, and the read's return ends the last");
});
