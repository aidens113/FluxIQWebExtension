// Coverage of the debounce every told wait goes through (t1099): a wait is told
// only once it has lasted 400 ms, or at once with its seconds when it is known to
// last that long; a short one is never told; a told wait that ends is followed by
// `acting`; nothing is told after the command's result; humanness is told once.
// The timers are a manual clock, so nothing here waits.

import assert from "node:assert/strict";
import test from "node:test";
import type { ClientGatewayActionProgress } from "@fluxiq/contracts/client-gateway";
import { ActionProgressWaits, NOTICEABLE_WAIT_MS, reportedWait, type ActionProgressTimers } from "..";

type ManualClock = ActionProgressTimers & { advance(ms: number): void; pending(): number };

function manualClock(): ManualClock {
  let now = 0;
  let next = 0;
  const timers = new Map<number, { at: number; run: () => void }>();
  return {
    set(run, ms) {
      next += 1;
      timers.set(next, { at: now + ms, run });
      return next;
    },
    clear(handle) {
      timers.delete(handle as number);
    },
    advance(ms) {
      now += ms;
      for (const [id, timer] of [...timers]) {
        if (timer.at > now) continue;
        timers.delete(id);
        timer.run();
      }
    },
    pending: () => timers.size
  };
}

function recorder(): { told: ClientGatewayActionProgress[]; waits: ActionProgressWaits; clock: ManualClock } {
  const told: ClientGatewayActionProgress[] = [];
  const clock = manualClock();
  return { told, waits: new ActionProgressWaits("cmd-1", (progress) => told.push(progress), clock), clock };
}

test("a wait still going after 400 ms is told, and acting follows when it ends", () => {
  const { told, waits, clock } = recorder();
  const end = waits.wait("page_loading", "loading");
  clock.advance(NOTICEABLE_WAIT_MS - 1);
  assert.deepEqual(told, []);
  clock.advance(1);
  assert.deepEqual(told, [{ commandId: "cmd-1", kind: "page_loading", reason: "loading" }]);
  end();
  assert.deepEqual(told.at(-1), { commandId: "cmd-1", kind: "acting" });
  end();
  assert.equal(told.length, 2, "ending twice tells nothing more");
});

test("a wait that ends before 400 ms tells nothing, then or later", () => {
  const { told, waits, clock } = recorder();
  const end = waits.wait("retrying", "page_changed");
  clock.advance(399);
  end();
  clock.advance(5_000);
  assert.deepEqual(told, []);
  assert.equal(clock.pending(), 0);
});

test("a wait known to last 400 ms or more is told at once with whole seconds; a shorter known one never", () => {
  const { told, waits, clock } = recorder();
  waits.wait("site_pace", "loads_spaced", 300)();
  clock.advance(1_000);
  assert.deepEqual(told, []);
  const end = waits.wait("site_pace", "loads_spaced", 5_600);
  assert.deepEqual(told, [{ commandId: "cmd-1", kind: "site_pace", reason: "loads_spaced", seconds: 6 }]);
  end();
  assert.deepEqual(told.at(-1), { commandId: "cmd-1", kind: "acting" });
  waits.wait("retrying", "target_missing", 400);
  assert.deepEqual(told.at(-1), { commandId: "cmd-1", kind: "retrying", reason: "target_missing", seconds: 1 });
});

test("nothing is told after the result: open waits and their timers are dropped", () => {
  const { told, waits, clock } = recorder();
  const told1 = waits.wait("page_loading", "navigation", 2_000);
  const untold = waits.wait("retrying", "in_the_way");
  waits.close();
  told1();
  untold();
  clock.advance(10_000);
  waits.wait("site_pace", "rate_limited", 9_000)();
  assert.deepEqual(told, [{ commandId: "cmd-1", kind: "page_loading", reason: "navigation", seconds: 2 }]);
  assert.equal(clock.pending(), 0);
});

test("an inner told wait that ends hands back to the outer one still open, not to acting", () => {
  const { told, waits, clock } = recorder();
  const outer = waits.wait("page_loading", "new_tab");
  clock.advance(400);
  const inner = waits.wait("retrying", "control_disabled", 1_100);
  inner();
  assert.deepEqual(told.at(-1), { commandId: "cmd-1", kind: "page_loading", reason: "new_tab" });
  outer();
  assert.deepEqual(told.at(-1), { commandId: "cmd-1", kind: "acting" });
});

test("humanness is told once per command, and only for planned pauses of 400 ms or more", () => {
  const { told, waits } = recorder();
  waits.humanness(399)();
  assert.equal(told.length, 0);
  const end = waits.humanness(1_300);
  assert.deepEqual(told, [{ commandId: "cmd-1", kind: "humanness", seconds: 1 }]);
  end();
  waits.humanness(2_000)();
  assert.deepEqual(told.map((progress) => progress.kind), ["humanness", "acting"], "a second humanness plan in the same command is not told");
});

test("a sender that throws costs the waiting code nothing", async () => {
  const waits = new ActionProgressWaits("cmd-2", () => { throw new Error("socket gone"); }, manualClock());
  assert.equal(await reportedWait(waits, "site_pace", "loads_spaced", async () => "done", 3_000), "done");
});

test("reportedWait ends the wait however the wait ends, and runs alone with no port", async () => {
  const { told, waits } = recorder();
  await assert.rejects(reportedWait(waits, "page_loading", "loading", async () => { throw new Error("tab closed"); }, 1_000));
  assert.deepEqual(told.map((progress) => progress.kind), ["page_loading", "acting"]);
  assert.equal(await reportedWait(undefined, "page_loading", "loading", async () => 7), 7);
});
