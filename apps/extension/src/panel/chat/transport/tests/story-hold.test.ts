// The story of the work from the background that tells it in parts to the panel
// that holds it whole (t1131 finding 15): every event of the work being shown,
// whichever part it came in, whenever the panel opened, and whatever was missed.

import assert from "node:assert/strict";
import test from "node:test";
import { WorkStory } from "../../../../background/activity/index";
import { ACTIVITY_MESSAGES, type ClientGatewayActivity } from "../../../../shared/activity/index";
import type { PanelStore } from "../../../state";
import { activityPort, createStoryHold } from "../ports/index";

let sequence = 0;
function row(title: string, fields: Partial<ClientGatewayActivity> = {}): ClientGatewayActivity {
  sequence += 1;
  return {
    activityId: "build:b1", sequence, subject: { kind: "build", id: "b1", projectId: "p" }, conversationId: "c1", phase: "exploring", label: "Working",
    at: "2026-12-02T12:00:00.000Z", detail: { kind: "note", title }, ...fields
  };
}

const titles = (events: readonly ClientGatewayActivity[] | undefined): string[] => (events ?? []).map((event) => event.detail?.title ?? event.phase);
const numbered = (count: number, from = 1): string[] => Array.from({ length: count }, (_, index) => `n${index + from}`);

/** A background with a story, a panel's port to it, and what the port was told. */
function wired(partChars?: number) {
  const story = new WorkStory(partChars);
  const listeners = new Set<(message: unknown) => void>();
  const heard: Array<{ history?: ClientGatewayActivity[] }> = [];
  const state = { current: null, display: null, recent: [], overlay: "expanded", live: true };
  let reads = 0;
  const request: PanelStore["request"] = async <T>() => {
    reads += 1;
    return { ok: true as const, value: { ok: true, state: { ...state, story: story.start() } } as unknown as T };
  };
  const port = activityPort(request, (listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  });
  const broadcast = (): void => {
    const message = JSON.parse(JSON.stringify({ type: ACTIVITY_MESSAGES.changed, state: { ...state, story: story.next() } })) as unknown;
    for (const listener of [...listeners]) listener(message);
  };
  const open = (): void => { port.subscribe((told) => heard.push(told as { history?: ClientGatewayActivity[] })); };
  const read = async (): Promise<string[]> => {
    const result = await port.read();
    return titles(result.ok ? (result.value.state as { history?: ClientGatewayActivity[] }).history : undefined);
  };
  return { story, port, broadcast, open, read, heard, reads: () => reads };
}

const settle = async (): Promise<void> => { for (let round = 0; round < 5; round += 1) await new Promise((resolve) => setImmediate(resolve)); };

test("t1131 finding 15: a panel open from the start holds every event, and a push after that is only what is new", async () => {
  const h = wired();
  h.open();
  assert.deepEqual(await h.read(), []);
  for (let index = 1; index <= 3_000; index += 1) {
    h.story.accept(row(`n${index}`));
    if (index % 100 === 0) h.broadcast();
  }
  assert.deepEqual(titles(h.heard.at(-1)?.history), numbered(3_000));
  assert.equal(h.reads(), 1);
});

test("t1131 finding 15: a panel opened after the work ended reads all of it, however many parts it takes", async () => {
  const h = wired(20_000);
  for (const title of numbered(1_500)) h.story.accept(row(title));
  h.story.accept(row("end", { phase: "done", final: true }));
  h.open();
  const first = await h.read();
  assert.ok(first.length > 0 && first.length < 1_501, "the read answers the start");
  while (h.story.untold()) h.broadcast();
  assert.deepEqual(titles(h.heard.at(-1)?.history), [...numbered(1_500), "end"]);
  assert.equal(h.reads(), 1, "the rest is heard, not read again");
});

test("t1131 finding 15: a second panel's opening tells the first nothing twice", async () => {
  const h = wired(5_000);
  h.open();
  await h.read();
  for (const title of numbered(400)) h.story.accept(row(title));
  while (h.story.untold()) h.broadcast();
  h.story.start();
  while (h.story.untold()) h.broadcast();
  assert.deepEqual(titles(h.heard.at(-1)?.history), numbered(400));
});

test("t1131 finding 15: a panel that missed a part reads the story again and misses nothing", async () => {
  const h = wired(5_000);
  h.open();
  await h.read();
  for (const title of numbered(50)) h.story.accept(row(title));
  while (h.story.untold()) h.broadcast();
  for (const title of numbered(50, 51)) h.story.accept(row(title));
  h.story.next();
  for (const title of numbered(50, 101)) h.story.accept(row(title));
  h.broadcast();
  await settle();
  while (h.story.untold()) h.broadcast();
  await settle();
  assert.deepEqual(titles(h.heard.at(-1)?.history), numbered(150));
  assert.equal(h.reads(), 2);
});

test("t1131 finding 15: a push that arrives while the story is being read is told again with its start", async () => {
  const h = wired();
  for (const title of numbered(20)) h.story.accept(row(title));
  h.story.next();
  h.open();
  const reading = h.port.read();
  h.story.accept(row("n21"));
  h.broadcast();
  await reading;
  await settle();
  assert.deepEqual(titles(h.heard.at(-1)?.history), numbered(21));
});

test("t1131 finding 15: work that ended and gave way before it could be told is told to the panel watching it, whoever opened meanwhile", async () => {
  const h = wired(400);
  h.open();
  await h.read();
  for (const title of numbered(6)) h.story.accept(row(title));
  h.story.accept(row("end", { phase: "done", final: true }));
  h.story.accept(row("after", { activityId: "build:b2" }));
  h.story.start();
  while (h.story.untold()) h.broadcast();
  assert.deepEqual(titles(h.heard.at(-1)?.history), [...numbered(6), "end", "after"]);
  assert.equal(h.reads(), 1);
});

test("t1131 finding 15: a conversation's earlier work stays in the panel reading it; a schedule's runs do not gather, and a worker that restarted tells another story", () => {
  const story = new WorkStory();
  const hold = createStoryHold();
  for (let index = 0; index < 500; index += 1) {
    const unit = { activityId: `run:r${index}`, subject: { kind: "run" as const, id: `r${index}`, projectId: "p", flowId: "f" } };
    const { conversationId: _none, ...scheduled } = row(`r${index}`, unit);
    story.accept(scheduled);
    story.accept({ ...scheduled, sequence: sequence += 1, final: true, phase: "done" });
    if (index % 3 === 0 || index === 499) hold.take(story.next());
  }
  assert.deepEqual(titles(hold.history()), ["r499", "r499"]);
  story.accept(row("asked", { final: true }));
  story.accept(row("asked again", { activityId: "build:b2" }));
  hold.take(story.next());
  assert.deepEqual(titles(hold.history()).slice(-2), ["asked", "asked again"]);
  const restarted = new WorkStory();
  restarted.accept(row("after the restart"));
  assert.equal(hold.take(restarted.next()), true);
  assert.deepEqual(titles(hold.history()), ["after the restart"]);
});

test("a state that tells no story, or carries its own, is handed on as it is", async () => {
  const listeners: Array<(message: unknown) => void> = [];
  const own = { current: null, display: null, recent: [], history: [row("own")], overlay: "expanded", live: true };
  const request: PanelStore["request"] = async <T>() => ({ ok: true as const, value: { ok: true, state: own } as unknown as T });
  const port = activityPort(request, (listener) => {
    listeners.push(listener);
    return () => undefined;
  });
  const heard: unknown[] = [];
  port.subscribe((state) => heard.push(state));
  listeners[0]?.({ type: ACTIVITY_MESSAGES.changed, state: own });
  assert.deepEqual(heard, [own]);
  assert.deepEqual(await port.read(), { ok: true, value: { state: own } });
});
