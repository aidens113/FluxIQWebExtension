// The structured packets behind the pages a build's model was shown, kept so a
// repair that names a handle from one of those pages is checked against the
// elements behind exactly that page (`../tools.ts`, `validateTargetOverrideEvidence`
// and a repair step's `handleEvidence`).
//
// **Retention follows the build, never a count of packets (t1114).** Until
// t1114 one window of 24 entries held every build's packets at once, its number
// taken from Core's default exploration budget of 24 actions. That budget is
// gone (no count of calls ends a loop, t1056), Core carries every packet an
// exploration gathered to the repair (`runtime/llm/harness/explored-evidence.ts`),
// and one capture was kept under two keys -- the page as published and the page
// as the model read it -- so 24 entries held twelve pages, and a recovery that
// went past twelve could no longer name the first. So:
//
// - A packet is one capture, however many ways the model read it: a page view, a
//   shown-more range, a projected view with its source line. Each read is a key
//   that points at the capture, never a copy of it.
// - A page re-visited and captured exactly as before replaces its own older
//   packet: every read of the older one now finds the newer, which is the same
//   page with the elements the page holds now.
// - Nothing a repair may still name is let go. A build's packets go when its
//   build starts over (`startOver`: Core's fresh opening of a round, whose model
//   has been shown nothing earlier) or when the owner says so (`forget`). A
//   run's failure pages are another store, kept for the whole run, so a fresh
//   round of its exploration never takes the failure it explores. What one
//   build keeps never pushes out another's.
// - The process holds the packets of the builds it served most recently, as
//   every build memory in this domain does (`../node-run/build-state/memory.ts`,
//   `REMEMBERED_BUILDS`): a bound on how many builds one process serves at once,
//   never on how much of one build is kept.
//
// Keys are stored as digests: a key is a whole page's text, and holding it twice
// would cost what the packet costs.

import { createHash } from "node:crypto";
import type { WebLlmSnapshotBinding } from "../sanitize";

/** How many builds' packets one process holds at once, as every build memory here (header). */
const REMEMBERED_BUILDS = 16;

type Held = {
  /** Each capture, by what it captured. */
  readonly captures: Map<string, WebLlmSnapshotBinding>;
  /** Each read of a capture, by its key's digest, to the capture it read. */
  readonly reads: Map<string, string>;
};

export type WebLlmShownPackets = {
  /** Keep `binding` for `build`, found again by `key`: the page, search or range as the model read it. */
  keep(build: string, binding: WebLlmSnapshotBinding, key: string): void;
  /** The packet behind `key`, from whichever build read it; the most recent build first. */
  find(key: string): WebLlmSnapshotBinding | undefined;
  /** Let `build`'s packets go once for `call`, however many packets that call keeps (Core's fresh opening). */
  startOver(build: string, call: object): void;
  /** Let `build`'s packets go. */
  forget(build: string): void;
};

export function createWebLlmShownPackets(): WebLlmShownPackets {
  const builds = new Map<string, Held>();
  const startedOver = new WeakSet<object>();
  const captureIds = new WeakMap<WebLlmSnapshotBinding, string>();
  const captureOf = (binding: WebLlmSnapshotBinding): string => {
    let id = captureIds.get(binding);
    if (id === undefined) {
      id = digest(JSON.stringify(binding.evidence));
      captureIds.set(binding, id);
    }
    return id;
  };
  const forget = (build: string): void => { builds.delete(build); };
  return {
    keep(build, binding, key) {
      const held = builds.get(build) ?? { captures: new Map(), reads: new Map() };
      const capture = captureOf(binding);
      held.captures.set(capture, binding);
      held.reads.set(digest(key), capture);
      // The build just kept is the newest; the builds served least recently go past the bound.
      builds.delete(build);
      builds.set(build, held);
      for (const oldest of builds.keys()) {
        if (builds.size <= REMEMBERED_BUILDS) break;
        builds.delete(oldest);
      }
    },
    find(key) {
      const read = digest(key);
      for (const held of [...builds.values()].reverse()) {
        const capture = held.reads.get(read);
        if (capture !== undefined) return held.captures.get(capture);
      }
      return undefined;
    },
    startOver(build, call) {
      if (startedOver.has(call)) return;
      startedOver.add(call);
      forget(build);
    },
    forget
  };
}

function digest(text: string): string {
  return createHash("sha256").update(text).digest("hex");
}
