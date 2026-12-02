# Brief j1-start-screen-rework (t1125 item 5, second round)

Tier: worker (Sonnet). Read `briefs/t1125/_rules.md` (this folder) first, then lane h's report `docs/working/fluxnode-only-plan/reports/t1125/h-starting-screen.md` (whole file).

**Why a second round.** Lane h took `metadata.environmentView` off the wire, but replaced it with a new wire round trip: Core asks the client for its screen before every act (`server.capture_snapshot`, kind `environment.view`, capability `answersViewRequest`) and waits, with no end if a client advertises it and never answers. The lead's decision was to record the starting screen from what Core already holds. Core's view store already keeps the latest view each client sent (that is what the model is shown). The gap h found: a trace claims a session at its first outbound command, so the view sent before it is not in the recording.

**Goal.**
1. When a run's trace claims a session, record the view Core already holds for that session as the recording's starting screen (in the trace, as a record the engine reads), with no message to the client. Every later view arrives as today. Remove the snapshot request, the capability, `refresh`, `refreshed-client-session`, `requestSnapshot` on the port, and the client package's answer to it (`packages/client-gateway-websocket`), so that package's public API returns to its state before lane h (check with `git diff`).
2. An older recording with no starting screen: the engine says so plainly in the run's note and carries on (not covered, never a failure of the run), per downstream `AGENTS.md` "HARD RULE: the offline engine is never left out" ("with nothing to run it on, the run says so plainly and carries on"). Today it is refused `environment.recording_has_no_start_screen` and `after-draft.ts` counts it failed.
3. `framework/environments/offline/tests/engine-in-fluxnode-runs.test.ts` "repairs a second exploration's draft until both recordings, in two layouts, pass" now passes the engine first time because lane b fixed explore-mode drafts paying twice (`service/answer-first/draft-assembly/known-start.ts`). Give it a premise that still forces a repair across two recordings in two layouts (for example, a second layout where a saved step's target differs), keeping what it proves. Call counts in that file must not rise elsewhere.

**Tests first** for 1 and 2; show each fail, then pass.

**Owned:** Core `framework/environments/**`, the trace recorder's session-claim code (find it; likely `client-gateway/**` trace files; name them), `service/answer-first/offline-engine/**`, `packages/client-gateway-websocket/src/**`, `docs/fluxnodes/guides/replay-and-offline-building.md` (environment paragraph only).

**Must not touch:** `service.ts`, `service/answer-first/{attempt,attempt-in-flight,attempt-store,draft-assembly,witnesses,result}/**`, `service/end-view/**`, `runtime/llm/**`, `runtime/flow-authoring/**`, `packages/sdk`, `packages/contracts`, anything under `domain/`, versions, baselines.

**Acceptance (quote command and output):**
- Core `npx vitest run src/framework/environments src/runtime/environment-nodes src/framework/automation-service/service/answer-first/offline-engine` plus the trace directory you changed -> all pass;
- `packages/client-gateway-websocket`: `npx vitest run src/environment-client src/environment-test-client` -> pass; `npx tsc --noEmit -p .` -> clean;
- `grep -rn "environmentView\|answersViewRequest\|environment.view" packages/*/src` -> only what your report justifies;
- Core typecheck -> no errors in your files; Core structure audit -> no new violation.

**Report:** `docs/working/fluxnode-only-plan/reports/t1125/j1-start-screen-rework.md`.
