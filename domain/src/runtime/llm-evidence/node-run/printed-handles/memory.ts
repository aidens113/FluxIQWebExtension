// Which handles a build's model was shown, and what each one names, kept across a host restart (t1122).
//
// **The problem.** Since t1103 (`4eab11a3a`) a handle resolves only once a result this process answered printed it
// (`../../plan-resolution/target-packets.ts`, explicit publication). That set lived in this process alone, so a host
// restarted mid-build refused the first press of every handle its model had been shown, `target_unobserved`, and
// answered with the page, which cost a call (t1120's sweep).
//
// **Why the printed set alone is not enough.** A handle is a number the Flow's numbering gave one control
// (`../../stable-handles.ts`), and that numbering lived in this process too. A restarted host numbered the page
// afresh from `t1`, so a printed `t1` read back on its own would name whatever the new numbering calls `t1` -- the
// control that took a removed one's place -- and a press would land on it with no refusal. Before t1103 every look
// counted as printed, and a restarted host could do exactly that.
//
// **What is kept.** So the printed set travels with the numbering of every printed handle (its exact addresses
// and how its control last looked: what `rebound` matches a new capture against), and, as its own small value, the
// highest number the Flow has spent. Read back, the numbering finds each printed control again by the same tiers a
// recapture in this process uses, a control it cannot find again keeps its number unissued, and a new control gets
// a number above every one spent before the restart. So a printed handle either names its own control or is
// refused; it never names another.
//
// **Where, and its bound.** Like what a build was shown (`../shown-addresses.ts`, t728/t743), in Core's durable
// domain build state, keyed by the build without its brief's call scope, read back by the first call after a
// restart. Core bounds that store (`fluxiq` `runtime/flow-authoring/domain-build-state/limits.ts`,
// `AUTOMATION_STUDIO_DOMAIN_BUILD_STATE_LIMITS`): one value at most 64 KiB, one build's values together at most
// 256 KiB and 64 keys, and 16 builds per Flow, the oldest dropped. A write past a bound is refused whole and the
// copy before it stays (`../build-state/persistence.ts` keeps going). Nothing here trims to fit: a numbering past
// the bound is not stored, a restarted host then knows only the spent count from the earlier small value, and
// every pre-restart handle is refused as before -- safely, never pressing another control. Lifting that is
// Core's bound to change.

import type { JsonValue } from "fluxiq/core";
import { canonicalWebLlmTargetHandle } from "../../handle-spelling";
import type { WebLlmTargetPackets, WebLlmTargetScope } from "../../plan-resolution";
import type { WebLlmStableHandleEntry, WebLlmStableHandlesHeld, WebLlmStableTargetHandles } from "../../stable-handles";
import { createWebNodeBuildMemory, type WebNodeBuildKey, type WebNodeBuildStatePersistence } from "../build-state";

/** How many builds this process remembers at once, as the other build memories do. */
const REMEMBERED_BUILDS = 16;

type Printed = { held: WebLlmStableHandlesHeld; printed: string[] };
type Floor = { spent: number };

export type WebNodePrintedHandles = {
  /** Read a restarted build's printed handles and numbering back into this process's stores, when it holds none for the Flow. */
  restore(build: WebNodeBuildKey, scope: WebLlmTargetScope): Promise<void>;
  /** After a call: write through what the build has now printed and spent, when it changed. */
  saw(build: WebNodeBuildKey, scope: WebLlmTargetScope): void;
};

export function createWebNodePrintedHandles(persistence: WebNodeBuildStatePersistence | undefined, stores: { stable: WebLlmStableTargetHandles; targets: WebLlmTargetPackets }): WebNodePrintedHandles {
  const handles = createWebNodeBuildMemory<Printed>({ name: "web.printed-handles", bound: REMEMBERED_BUILDS, encode: encodedPrinted, decode: decodedPrinted, persistence });
  const floors = createWebNodeBuildMemory<Floor>({ name: "web.handle-floor", bound: REMEMBERED_BUILDS, encode: (floor) => ({ spent: floor.spent }), decode: decodedFloor, persistence });
  return {
    async restore(build, scope) {
      const flowBuild = shared(build);
      await Promise.all([handles.restore(flowBuild), floors.restore(flowBuild)]);
      const printed = stores.targets.printedOf(scope);
      const stored = handles.get(flowBuild);
      if (stored !== undefined && printed.size === 0) {
        stores.stable.restore(scope, stored.held);
        const numbered = new Set(stored.held.entries.map((entry) => entry.number));
        for (const handle of stored.printed) if (numbered.has(numberOf(handle) ?? 0)) printed.add(handle);
      }
      const floor = floors.get(flowBuild);
      if (floor !== undefined) stores.stable.restore(scope, { spent: floor.spent, entries: [] });
    },
    saw(build, scope) {
      const flowBuild = shared(build);
      const printed = [...stores.targets.printedOf(scope)];
      const numbers = new Set(printed.flatMap((handle) => numberOf(handle) ?? []));
      const held = stores.stable.held(scope, numbers);
      if (held === undefined) return;
      const floor = floors.entry(flowBuild, () => ({ spent: 0 }));
      if (floor.spent !== held.spent) {
        floor.spent = held.spent;
        floors.saved(flowBuild);
      }
      // Written through whenever what it would store changed: a new handle printed, or a printed control seen anew.
      const kept = handles.entry(flowBuild, () => ({ held: { spent: 0, entries: [] }, printed: [] }));
      const next = { held, printed };
      if (JSON.stringify(encodedPrinted(next)) === JSON.stringify(encodedPrinted(kept))) return;
      kept.held = held;
      kept.printed = printed;
      handles.saved(flowBuild);
    }
  };
}

/** The key every brief of `build` shares: what a build's model was shown belongs to the build (t743). */
function shared(build: WebNodeBuildKey): WebNodeBuildKey {
  return build.callScope === undefined ? build : { ...build, callScope: undefined };
}

function numberOf(handle: string): number | undefined {
  const canonical = canonicalWebLlmTargetHandle(handle);
  const number = canonical === undefined ? Number.NaN : Number(canonical.slice(1));
  return Number.isSafeInteger(number) && number > 0 ? number : undefined;
}

/** `{ spent, entries: [[number, addresses, loose, words, place, at, document, node, identity]], printed }`. */
function encodedPrinted(memory: Printed): JsonValue {
  const entries = memory.held.entries.map(({ number, addresses, seen }) => [number, addresses, seen.loose, seen.words, seen.place, seen.at, seen.document ?? null, seen.node ?? null, seen.identity ?? null]);
  return { spent: memory.held.spent, entries, printed: memory.printed };
}

/** The memory a stored value holds; an entry that is not one is skipped, and a value that is not one at all is none. */
function decodedPrinted(stored: JsonValue): Printed | undefined {
  if (stored === null || typeof stored !== "object" || Array.isArray(stored) || !count(stored.spent) || !Array.isArray(stored.entries) || !Array.isArray(stored.printed)) return undefined;
  const entries = stored.entries.flatMap((entry): WebLlmStableHandleEntry[] => {
    if (!Array.isArray(entry) || entry.length !== 9) return [];
    const [number, addresses, loose, words, place, at, document, node, identity] = entry;
    if (!count(number) || !Array.isArray(addresses) || !addresses.every((address) => typeof address === "string")) return [];
    if (typeof loose !== "string" || typeof words !== "string" || typeof place !== "string" || typeof at !== "string") return [];
    const seen: WebLlmStableHandleEntry["seen"] = { loose, words, place, at };
    if (typeof document === "number") seen.document = document;
    if (count(node)) seen.node = node;
    if (count(identity)) seen.identity = identity;
    return [{ number, addresses: addresses as string[], seen }];
  });
  return { held: { spent: stored.spent, entries }, printed: stored.printed.filter((handle): handle is string => typeof handle === "string") };
}

function decodedFloor(stored: JsonValue): Floor | undefined {
  return stored !== null && typeof stored === "object" && !Array.isArray(stored) && count(stored.spent) ? { spent: stored.spent } : undefined;
}

function count(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}
