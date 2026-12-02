// Writing a build's memories through to Core's durable domain build state
// (t728, audit finding 8).
//
// Each memory a build keeps across calls (`../arrival.ts`,
// `../shown-addresses.ts`, `../held-literals/`, `../own-layers/`,
// `../printed-handles/`) lived in this process alone, so a restarted host
// forgot them mid-build. Core owns durable state
// (`automationStudioDomainBuildState`), so each memory is written there as it
// changes, under its build (`buildId`), with the brief's `callScope` in its key
// when briefs run side by side, and read back when this process has none for
// that build. Core keeps every value whole, of any size, until the build ends
// (t1124), so nothing here trims a memory to fit.
//
// **Ordered and coalesced.** Writes of one key go out one at a time in the
// order they were made, and a write queued behind a running one is replaced by
// a newer one: what reaches the store last is the memory as it last stood. A
// value is encoded when it goes out, not when it is queued.
//
// **A failure is recorded, never swallowed** (t1124). The in-process memory
// stays the authority while the process lives, so a write Core refuses (a
// name outside its format) or a store that fails leaves this process answering
// as before, and the stored copy as it was: what a restarted host then knows is
// less, and it refuses rather than guesses (`../printed-handles/`). Until t1124
// that was all, and nobody was told. Now each failed write, and each stored
// copy Core refuses to read, is recorded with its reason under its build, and
// the call that settles the build's writes takes the record (`failed`) and
// carries it where the run's record of that call is kept (`../../tools.ts`).
// Values are opaque, so a reason is the refusal's or the error's code, never
// its message. Any other failure to read is the call's own, never taken for an
// empty memory.
//
// A call with no build (`./build-key.ts`) keeps nothing durable.
//
// **When Core ends a build** (t1125) it removes the build's values and then
// tells this domain (`buildEnded`, `../../tools.ts`), which tells this
// persistence (`ended`). Every memory written through it hears that
// (`onEnded`, `./memory.ts`) and lets go of the build in this process, so the
// memories need no count of builds to bound them: each is held while its build
// runs, and anything asked for afterwards is read from the store again. The
// build's failures nobody has taken go too: no call of it is left to carry
// them.

import { AutomationStudioDomainBuildStateRefusal, type AutomationStudioDomainBuildState, type AutomationStudioDomainBuildStateScope } from "fluxiq/automation";
import type { JsonValue } from "fluxiq/core";
import { webNodeBuildSlot, type WebNodeBuildKey } from "./build-key";
import type { WebNodeEndedBuild } from "./ended-build";

/** Where the store comes from: asked when first needed, since a host registers the domain after it builds the runtime. */
export type WebNodeBuildStateSource = () => AutomationStudioDomainBuildState | undefined;

/** One memory the store did not keep, or would not give back: its key in the store, and why, as a code. */
export type WebNodeBuildStateFailure = { name: string; reason: string };

export type WebNodeBuildStatePersistence = {
  /** The stored value of memory `name` for `build`, or undefined when none is stored or Core refuses to read it (recorded). */
  read(build: WebNodeBuildKey, name: string): Promise<JsonValue | undefined>;
  /** Queue memory `name` of `build` to be stored as `encode` gives it when the write goes out. */
  write(build: WebNodeBuildKey, name: string, encode: () => JsonValue): void;
  /** Queue memory `name` of `build` to be removed from the store. */
  drop(build: WebNodeBuildKey, name: string): void;
  /** Resolves once every queued write has gone out. Never rejects: a write that failed is recorded (`failed`). */
  settled(): Promise<void>;
  /** The failures recorded for `build` (every brief of it) since they were last taken, each once; taking them clears them. */
  failed(build: WebNodeBuildKey): WebNodeBuildStateFailure[];
  /** Core ended `build` (header): its untaken failures go, and every memory listening lets go of it in this process. */
  ended(build: WebNodeEndedBuild): void;
  /** `listener` hears every build Core ends, as `ended` is told it. */
  onEnded(listener: (build: WebNodeEndedBuild) => void): void;
};

type Queue = { next: (() => Promise<unknown>) | undefined; running: Promise<void> | undefined };

export function createWebNodeBuildStatePersistence(source: WebNodeBuildStateSource): WebNodeBuildStatePersistence {
  const queues = new Map<string, Queue>();
  // Failures by build, whichever brief's write met them: the build is what a run records them under.
  const failures = new Map<string, WebNodeBuildStateFailure[]>();
  const endedListeners: Array<(build: WebNodeEndedBuild) => void> = [];
  const recorded =(build: WebNodeBuildKey, name: string, error: unknown): void => {
    const slot = buildOf(build);
    const held = failures.get(slot) ?? [];
    const reason = reasonOf(error);
    if (!held.some((failure) => failure.name === name && failure.reason === reason)) held.push({ name, reason });
    failures.set(slot, held);
  };
  const scopeOf = (build: WebNodeBuildKey): AutomationStudioDomainBuildStateScope | undefined =>
    build.buildId === undefined ? undefined : { projectId: build.projectId, flowId: build.flowId, buildId: build.buildId };
  const keyOf = (build: WebNodeBuildKey, name: string): string => (build.callScope === undefined ? name : `${name}:${build.callScope}`);
  const enqueue = (build: WebNodeBuildKey, name: string, step: (store: AutomationStudioDomainBuildState, scope: AutomationStudioDomainBuildStateScope, key: string) => Promise<unknown>): void => {
    const scope = scopeOf(build);
    if (scope === undefined) return;
    const store = source();
    if (store === undefined) return;
    const key = keyOf(build, name);
    const slot = `${webNodeBuildSlot(build)}\u0000${key}`;
    const queue = queues.get(slot) ?? { next: undefined, running: undefined };
    queues.set(slot, queue);
    queue.next = () => step(store, scope, key);
    if (queue.running !== undefined) return;
    queue.running = (async () => {
      while (queue.next !== undefined) {
        const next = queue.next;
        queue.next = undefined;
        try {
          await next();
        } catch (error) {
          // The in-process memory stays the authority; the failure is recorded for the call that settles this build (header).
          recorded(build, key, error);
        }
      }
      queue.running = undefined;
      if (queues.get(slot) === queue) queues.delete(slot);
    })();
  };
  return {
    async read(build, name) {
      const scope = scopeOf(build);
      const store = scope === undefined ? undefined : source();
      if (scope === undefined || store === undefined) return undefined;
      const key = keyOf(build, name);
      // A write of this key still going out is waited for, so a read never sees the store behind this process.
      await queues.get(`${webNodeBuildSlot(build)}\u0000${key}`)?.running;
      try {
        return await store.get(scope, key);
      } catch (error) {
        // A stored copy Core refuses to read (`document_invalid`) is none to restore, and is recorded as a failure.
        // Any other failure is a fault of the store, and is the call's.
        if (error instanceof AutomationStudioDomainBuildStateRefusal) {
          recorded(build, key, error);
          return undefined;
        }
        throw error;
      }
    },
    write(build, name, encode) {
      enqueue(build, name, (store, scope, key) => store.put(scope, key, encode()));
    },
    drop(build, name) {
      enqueue(build, name, (store, scope, key) => store.drop(scope, key));
    },
    async settled() {
      while (true) {
        const running = [...queues.values()].flatMap((queue) => (queue.running === undefined ? [] : [queue.running]));
        if (running.length === 0) return;
        await Promise.all(running);
      }
    },
    failed(build) {
      const slot = buildOf(build);
      const held = failures.get(slot) ?? [];
      failures.delete(slot);
      return held;
    },
    ended(build) {
      failures.delete(buildOf({ projectId: build.projectId, flowId: build.flowId, buildId: build.buildId, callScope: undefined }));
      for (const listener of endedListeners) listener(build);
    },
    onEnded(listener) {
      endedListeners.push(listener);
    }
  };
}

/** One build, whichever brief of it: what failures are recorded under. */
function buildOf(build: WebNodeBuildKey): string {
  return [build.projectId, build.flowId, build.buildId ?? ""].join("\u0000");
}

/** Why a store call failed, as a code: a refusal's own, an error's system code, or else the kind of error it was. Never its message. */
function reasonOf(error: unknown): string {
  const code = typeof error === "object" && error !== null ? (error as { code?: unknown }).code : undefined;
  if (typeof code === "string" && code.length > 0) return code;
  if (error instanceof Error) return error.name;
  return typeof error;
}
