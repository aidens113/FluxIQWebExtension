# Brief h-starting-screen (t1125 item 5)

Tier: worker (Sonnet). Read `briefs/t1125/_rules.md` (this folder) first; it holds the trees, rules and commands.

**Goal.** t1114 (phase B2, lane c7) made every environment command carry the screen its targets were found in, on the wire, as `metadata.environmentView`, so Core's offline engine can replay an environment's recording. Instead, record the starting screen in Core's own recording (Core already sees every screen it shows the model, and the trace that records the run's steps), and take `metadata.environmentView` off the wire. Recordings made before this have no starting screen: when the engine replays one, say so plainly in the run's note and carry on as the offline-engine rule says ("while off, or with nothing to run it on, the run says so plainly and carries on"; downstream `AGENTS.md`, "HARD RULE: the offline engine is never left out"). Never guess a screen.

**Context.** Downstream `docs/working/fluxnode-only-plan/reports/phase-b2/c7-*.md` (what c7 added and why). Core files that name `environmentView`: `framework/environments/{domain/domain-io.ts,evidence/**,offline/trace-state-domain.ts,targets/**,views/**}`, `runtime/environment-nodes/identity/ids/ids.ts`, and `packages/client-gateway-websocket/src/environment-client/**`. Grep both packages for every reader and writer first.

**Steps.**
1. Map where c7 writes the screen onto the command and where the engine reads it. Decide where Core's recording keeps the starting screen per step (name the record and the file).
2. Tests first: an environment FluxNode run's recording carries each step's starting screen with no `metadata.environmentView` on any command sent to the client; the engine replays it; an older recording with no screen replays with a plain note and the run carries on. Use the kiosk environment test `framework/environments/offline/tests/engine-in-fluxnode-runs.test.ts` as the model; its call counts must not rise.
3. Remove the wire field and its writers and readers; update Core's `docs/fluxnodes/guides/replay-and-offline-building.md` environment paragraph.

**Owned:** Core `framework/environments/**`, `runtime/environment-nodes/**`, `packages/client-gateway-websocket/src/**`, `docs/fluxnodes/guides/replay-and-offline-building.md`.

**Must not touch:** `framework/automation-service/service.ts`, `service/answer-first/**` (lane c owns the engine; report a needed change there), `service/fluxnode/**`, `runtime/llm/**`, `runtime/recording/**`, `runtime/flow-authoring/**`, `packages/contracts` (report if a contract type must change), anything under `domain/`, versions, baselines.

**Acceptance (quote command and output):**
- Core `npx vitest run src/framework/environments src/runtime/environment-nodes` -> all pass; in `packages/client-gateway-websocket`, `npx vitest run src/environment-client` -> all pass;
- typecheck of fluxiq and client-gateway-websocket -> no errors in your files;
- `grep -rn "environmentView" packages/*/src` -> only what your report justifies;
- Core structure audit -> no new violation.

**Report:** `docs/working/fluxnode-only-plan/reports/t1125/h-starting-screen.md`. Name the public API change for `@fluxiq/client-gateway-websocket` (for versions).
