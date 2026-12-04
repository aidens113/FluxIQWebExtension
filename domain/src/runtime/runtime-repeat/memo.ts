import { createHash, randomUUID } from "node:crypto";
import type { WebAutomationHostRuntimeBoundary } from "../host-runtime";
import type { WebLlmSnapshotBinding } from "../llm-evidence";
import { webLlmStateDigest } from "../llm-evidence/state-digest";
import { createWebStateRefMemory, type WebStateRefMemory } from "../state-refs";
import { webRuntimeRepeatCapture } from "./capture";
import { webRuntimeRepeatTarget } from "./target";

type Input = Parameters<NonNullable<WebAutomationHostRuntimeBoundary["observeRuntimeRepeat"]>>[0];
type Observation = Awaited<ReturnType<NonNullable<WebAutomationHostRuntimeBoundary["observeRuntimeRepeat"]>>>;
type State = Input["stateRef"];
/** One accepted capture, and what its page was. */
type Saved = { id: string; at: number; capture: ReturnType<typeof webRuntimeRepeatCapture>; digest?: string };
/** The accepted captures of one invocation of a run, each held until its attempt is over (`../state-refs/run-lives.ts`). */
export type WebRuntimeRepeatCaptures = WebStateRefMemory<Saved>;
let hostOrdinal = 0;

/**
 * Private accepted captures, held by the run they were made in, and equality tokens: one identity is one token for
 * this host's whole life, derived from it with a secret of this host's own, so there is no table of them to bound and
 * no token says what it stands for.
 */
export function createWebRuntimeRepeatMemo() {
  const namespace = ++hostOrdinal;
  const secret = randomUUID();
  const token = (identity: string): string => `web-repeat.${namespace}.${createHash("sha256").update(`${secret}\0${identity}`).digest("hex")}`;
  return {
    /** The captures of one more invocation. */
    captures: (): WebRuntimeRepeatCaptures => createWebStateRefMemory<Saved>(),
    keep(captures: WebRuntimeRepeatCaptures, state: State, snapshot: unknown, page: WebLlmSnapshotBinding, sessionId: unknown, sourceId: unknown, succeeded: boolean) {
      try {
        const capture = succeeded ? webRuntimeRepeatCapture(snapshot, page, sessionId, sourceId) : undefined;
        captures.keep(state, { id: state.stateSnapshotId, at: state.capturedAt, capture, ...(capture === undefined ? {} : { digest: webLlmStateDigest(page.evidence) }) });
      } catch {
        // Ordinary state summaries remain available when private proof cannot be read.
        captures.drop(state);
      }
    },
    observe(captures: WebRuntimeRepeatCaptures | undefined, input: Input): Observation {
      try {
        if (input.signal?.aborted) return { kind: "unavailable", reason: "unreadable" };
        const state = input.stateRef;
        if ((input.point !== "before_action" && input.point !== "after_action") || typeof state.stateRef !== "string" || typeof state.stateSnapshotId !== "string" || !Number.isFinite(state.capturedAt)) return { kind: "unavailable", reason: "missing" };
        const saved = captures?.of(state);
        if (saved === undefined || saved.id !== state.stateSnapshotId || saved.at !== state.capturedAt) return { kind: "unavailable", reason: "missing" };
        if (saved.capture === undefined || saved.digest === undefined) return { kind: "unavailable", reason: "partial" };
        const target = webRuntimeRepeatTarget(input.node, saved.capture);
        if (target === undefined) return { kind: "unavailable", reason: "unsupported" };
        // Native row binding rewrites the subject from item at dispatch. Until
        // that transformed binding is observed here, the original is no proof.
        if (target.kind === "identified" && input.inputs.item !== undefined) return { kind: "unavailable", reason: "unsupported" };
        const { scope } = saved.capture;
        const resource = token(JSON.stringify(["resource", scope.sessionId, scope.browserTabId, scope.browserFrameId, scope.location, scope.timeOrigin]));
        return { kind: "observed", coverage: "complete", resource, target: target.kind === "none" ? target : { kind: "identified", key: token(`target:${target.identity}`) }, viewDigest: token(`view:${saved.digest}`) };
      } catch {
        return { kind: "unavailable", reason: "unreadable" };
      }
    }
  };
}
