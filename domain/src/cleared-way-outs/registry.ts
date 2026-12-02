// The ways out a client pressed, kept on this domain's server half under an
// opaque reference (t470).
//
// The clearing reports each layer it closed with the control it pressed
// (`../actions/cleared-layers.ts` `wayOut`): a page address and an element
// descriptor. Core keeps a run's trace and must never hold page structure it
// did not ask for, so the dispatcher keeps the descriptor here and hands Core a
// reference (`../io/gateway-output-dispatcher.ts`). A candidate trial gives the
// reference back, and the evidence runtime looks the way out up to name it by a
// handle the model may write (`../runtime/llm-evidence/way-out-handles/`).
// A reference is random, so it says nothing of the page and cannot be guessed.
//
// **Kept with the Flow** (t728). A way out pressed during one build is named
// again in that build's trials and in later runs of the Flow, so when the
// dispatch names its Flow each way out is also written through to Core's
// durable domain build state, Flow-scoped (no build id), and a lookup that
// misses here -- after a restart -- reads it there.
//
// **Every one, for as long as the Flow** (t1124). Until t1124 this process
// kept the newest 256 and the Flow's record kept the newest 256 within 60 KiB,
// all in one value rewritten on every press, so a Flow whose later attempts
// named an older way out, or a large one, found nothing. A way out has no
// ending of its own short of its Flow's: any later run may name it. So each is
// now kept whole, in this process and as a record of its own in the Flow's
// state (`web.cleared-way-out:<reference>`), and goes only with the Flow.
// Records written before t1124 as one list (`web.cleared-way-outs`) are still
// read when a reference has no record of its own.
//
// **This process lets its copy go when the build ends** (t1125). A way out
// outlives the build that pressed it, but this process needs its own copy only
// while that build runs. When Core ends a build (the evidence runtime's
// `buildEnded`, `../runtime/llm-evidence/tools.ts`), every way out of that
// build's Flow that the Flow's record holds is let go here (`ended`), and the
// Flow's next lookup reads the record (`find`). One the record failed to take,
// or one kept with no Flow, has nowhere else to come back from, so it stays.
//
// **A failure is recorded, never swallowed** (t1124). This process's copy
// still answers when a write fails or a stored copy is refused, but each such
// failure is recorded under its Flow with its reason, as the build memories
// record theirs (`../runtime/llm-evidence/node-run/build-state/persistence.ts`),
// and the evidence runtime's next call of that Flow carries it on its
// diagnostic (`failed`, read by `../runtime/llm-evidence/tools.ts`).

import { randomUUID } from "node:crypto";
import { AutomationStudioDomainBuildStateRefusal, type AutomationStudioDomainBuildState } from "fluxiq/automation";
import type { JsonValue } from "fluxiq/core";
import type { WebAutomationClearedWayOut } from "../actions/cleared-layers";

/** The key of one way out in a Flow's durable build state. */
const KEY_PREFIX = "web.cleared-way-out:";
/** The one list a Flow's way outs were stored as before t1124, read where a reference has no record of its own. */
const LEGACY_KEY = "web.cleared-way-outs";
/** The name a failure of this registry is recorded under, beside the build memories' names. */
const MEMORY_NAME = "web.cleared-way-outs";

/** The Flow a way out was pressed for. */
export type WebAutomationClearedWayOutFlow = { projectId: string; flowId: string };

/** A write or read of a Flow's way outs that failed, and why, as a code (the build memories' shape). */
export type WebAutomationClearedWayOutFailure = { name: string; reason: string };

export type WebAutomationClearedWayOuts = {
  /** Keeps `wayOut` and answers the reference Core may carry for it; with `flow`, also in that Flow's durable state. */
  keep(wayOut: WebAutomationClearedWayOut, flow?: WebAutomationClearedWayOutFlow): string;
  /** The way out this process kept under `reference`, or undefined when it never kept one. */
  get(reference: string): WebAutomationClearedWayOut | undefined;
  /** As `get`, and on a miss the way out `flow`'s durable state keeps under `reference`. */
  find(reference: string, flow?: WebAutomationClearedWayOutFlow): Promise<WebAutomationClearedWayOut | undefined>;
  /** Resolves once every write to a Flow's state has gone out. Never rejects: a write that failed is recorded (`failed`). */
  settled(): Promise<void>;
  /** The failures recorded for `flow` since they were last taken, each once; taking them clears them. */
  failed(flow: WebAutomationClearedWayOutFlow): WebAutomationClearedWayOutFailure[];
  /** Core ended `build`: once every write has gone out, each way out its Flow's record holds is let go here (header). */
  ended(build: WebAutomationClearedWayOutFlow & { buildId: string }): Promise<void>;
};

export function createWebAutomationClearedWayOuts(buildState: () => AutomationStudioDomainBuildState | undefined = () => undefined): WebAutomationClearedWayOuts {
  const kept = new Map<string, WebAutomationClearedWayOut>();
  const writes = new Set<Promise<void>>();
  const failures = new Map<string, WebAutomationClearedWayOutFailure[]>();
  // The references each Flow's record took, by Flow: what this process may let go when a build of that Flow ends.
  const stored = new Map<string, Set<string>>();
  const recorded =(flow: WebAutomationClearedWayOutFlow, error: unknown): void => {
    const slot = flowSlot(flow);
    const held = failures.get(slot) ?? [];
    const reason = reasonOf(error);
    if (!held.some((failure) => failure.reason === reason)) held.push({ name: MEMORY_NAME, reason });
    failures.set(slot, held);
  };
  return {
    keep(wayOut, flow) {
      const reference = `way-out.${randomUUID().replace(/-/gu, "")}`;
      kept.set(reference, structuredClone(wayOut));
      const store = flow === undefined ? undefined : buildState();
      if (flow !== undefined && store !== undefined) {
        const write = store.put({ projectId: flow.projectId, flowId: flow.flowId }, `${KEY_PREFIX}${reference}`, structuredClone(wayOut) as unknown as JsonValue)
          .then(
            () => { stored.set(flowSlot(flow), (stored.get(flowSlot(flow)) ?? new Set<string>()).add(reference)); },
            // This process's copy still answers; the failure is recorded for the Flow's next call (header).
            (error: unknown) => recorded(flow, error)
          );
        writes.add(write);
        void write.finally(() => writes.delete(write));
      }
      return reference;
    },
    get(reference) {
      const wayOut = kept.get(reference);
      return wayOut === undefined ? undefined : structuredClone(wayOut);
    },
    async find(reference, flow) {
      const here = kept.get(reference);
      if (here !== undefined) return structuredClone(here);
      const store = flow === undefined ? undefined : buildState();
      if (flow === undefined || store === undefined) return undefined;
      const scope = { projectId: flow.projectId, flowId: flow.flowId };
      try {
        const own = storedWayOut(await store.get(scope, `${KEY_PREFIX}${reference}`));
        return own ?? storedWayOuts(await store.get(scope, LEGACY_KEY)).get(reference);
      } catch (error) {
        // A record Core refuses to read names no way out, and is recorded; any other failure is a fault, and the caller's.
        if (error instanceof AutomationStudioDomainBuildStateRefusal) {
          recorded(flow, error);
          return undefined;
        }
        throw error;
      }
    },
    async settled() {
      while (writes.size > 0) await Promise.all([...writes]);
    },
    failed(flow) {
      const slot = flowSlot(flow);
      const held = failures.get(slot) ?? [];
      failures.delete(slot);
      return held;
    },
    async ended(build) {
      while (writes.size > 0) await Promise.all([...writes]);
      const slot = flowSlot(build);
      for (const reference of stored.get(slot) ?? []) kept.delete(reference);
      stored.delete(slot);
    }
  };
}

function flowSlot(flow: WebAutomationClearedWayOutFlow): string {
  return `${flow.projectId}\u0000${flow.flowId}`;
}

/** Why a store call failed, as a code: a refusal's own, an error's system code, or else the kind of error it was. Never its message. */
function reasonOf(error: unknown): string {
  const code = typeof error === "object" && error !== null ? (error as { code?: unknown }).code : undefined;
  if (typeof code === "string" && code.length > 0) return code;
  if (error instanceof Error) return error.name;
  return typeof error;
}

/** The way out one stored record holds, or undefined for a value that is not one. */
function storedWayOut(stored: JsonValue | undefined): WebAutomationClearedWayOut | undefined {
  if (stored === null || typeof stored !== "object" || Array.isArray(stored) || typeof stored.url !== "string") return undefined;
  const element = stored.element;
  if (element === null || typeof element !== "object" || Array.isArray(element)) return undefined;
  return { url: stored.url, element: element as Record<string, unknown> };
}

/** The way outs a list stored before t1124 holds; an entry that is not one is skipped, and a value that is not a list holds none. */
function storedWayOuts(stored: JsonValue | undefined): Map<string, WebAutomationClearedWayOut> {
  const found = new Map<string, WebAutomationClearedWayOut>();
  if (!Array.isArray(stored)) return found;
  for (const entry of stored) {
    if (!Array.isArray(entry) || entry.length !== 2 || typeof entry[0] !== "string") continue;
    const wayOut = storedWayOut(entry[1]);
    if (wayOut !== undefined) found.set(entry[0], wayOut);
  }
  return found;
}
