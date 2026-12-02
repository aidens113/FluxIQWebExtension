# D1b: the screens next to the chat run through FluxNode runs (t1114 phase B, downstream)

## Outcome
Partial. All four items are built and tested provider-free. The automations list Run cannot start a Flow today, because the extension has no way to learn a Flow's FluxNode name (item 1). Until that lands it refuses in plain words.

## What changed and why

1. **Automations list Run.**
   - New relay op `startFlow` on `panelFluxNodeRun`, in `background/panel/fluxnode-run/` (new `start-flow.ts`, plus `relay-fluxnode-run.ts`).
   - It reads `list-flow-summaries` and takes the Flow's name from `metadata.fluxNode.spec.name`, `fluxNode.spec.name` or `fluxNode.name`. It then starts that FluxNode through the SDK client with the project as home.
   - **Case to report:** the paired client cannot read a Flow's metadata. `get-flow` is not in `PAIRED_CLIENT_ENDPOINTS`, `get-flow-metadata-detail` is projected to id and humanness, and the summary has no `fluxNode` field in Core. So in practice every list Run is refused with: "FluxIQ doesn't know which FluxNode this automation is yet, so it can't start it from here. Ask for it in the chat and FluxIQ runs it there, where you can follow it." It needs a Core change, one of: summaries carry `fluxNode.name`, a paired-client-safe projection of it, or `start` accepting a `flowId` (the Core Flow-binding route).
   - `panel/automations/controller.ts` `run` now sends `panelFluxNodeRun` / `startFlow`, not `runAutomation`. On success the row says "Started. FluxIQ is running it now; ask in the chat to follow it." and the list is re-read, so Stop appears. The old finished-summary/detail reading after a run is gone, because a start has no summary. A relay failure shows in the row in Core's words.
   - **Following in the chat:** not done. The chat widget handle only has `followRun(ClientGatewayActivity)`, with no way to follow a FluxNode run id. That is a one-method addition in Core's `@fluxiq/ui-components`. Until then the run shows in the chat on the next thread read.
2. **Tasks Run again.** `panel/tasks/core-tasks-results.ts` is deleted, and `tasks-port.ts` uses the chat results port directly (D1's `runAgain` = `fluxNodes.start({name: taskId})`). Nothing calls `runAutomation` any more. Same following limit as above.
3. **Library Run part.** The button is Core's UI, so it cannot be removed from here. `port.run` now sends nothing and answers a refusal value (`parts.unavailable`): "Saved parts no longer run from here. Ask for it in the chat and FluxIQ runs it there, where you can follow it." That matches the library's other refusals (a plain value with words). The now-unused `readOutcome` import is dropped.
4. **`context.clientSessionId`.** Every `start` and `startFlow` body is built by one function (`runBody`) and carries `context.clientSessionId`, which is the client gateway session id when known. A carry-on (resume handle) carries none, as before. The id comes from `connection.status().sessionId`, the `session.sessionId` set from `session.ready`. It is wired as `clientSessionId` in `PanelControlDeps`.

**Outside my owned paths (one-liners):**
- `shared/protocol.ts`: `PanelFluxNodeRunRequest` gains `op: "startFlow"` and `flowId`.
- `background/panel/panel-control.ts`: passes `call` and `clientSessionId` to the relay.
- `background/panel/panel-control-deps.ts`: the `clientSessionId` wiring.
- I first added a `gatewaySessionId()` method to `background/connection.ts`, but it broke the 40-method class limit. I removed it and used `status().sessionId` instead.
- No edits to `panel/chat/**` or `automation-relay/**`. The relay's `runAutomation` and `runPart` refusals stay, now unreachable from the screens.

## Commands run and observed results
- `pnpm --filter @fluxiq-web-extension/extension exec tsc -p tsconfig.json --noEmit` -> no output (clean).
- `node scripts/test-extension.mjs src/panel/automations src/panel/library src/panel/tasks src/background/panel src/background/connection src/tests/no-legacy` (run in `apps/extension`) -> `tests 675, pass 675, fail 0`. This includes `no-legacy-run-endpoints`.
- `node scripts/structure-audit.mjs` -> the only non-docs FAIL is `packages/test-runner/src/commands.ts` (another lane's). The `docs-links` FAILs are in `b12-keys-iam-cli.md`, also not mine. My `connection.ts` method-count FAIL was fixed. No FAIL in my files.
- New and changed tests (fake SDK client, provider-free):
  - `relay-fluxnode-run.test.ts`: session id on start, none on carry-on; list Run starts the named FluxNode; refusal when the name is unknown or the Flow is gone.
  - `panel-control.test.ts`: session id reaches the client.
  - `controller.test.ts`, `controller-stop.test.ts`, `controller-owner-recovery.test.ts`: Run uses `startFlow`, never `runAutomation`; started and refused rows.
  - `tasks-port.test.ts`: Run again is a `panelFluxNodeRun` start by task name.
  - `library-port.test.ts`: Run sends nothing and answers the words.

## Not verified
- No real browser, worker or Core. Whether Core's start accepts `context.clientSessionId` from a paired client was not exercised; it is B2's contract.
- Whether any Core summary ever carries `fluxNode.name`. Not checked beyond reading the paired endpoint list and the summary builder.
- The e2e specs that script `fluxiq.panel.runAutomation` / `runPart` were not run.

## Open questions or contradictions found
1. List Run needs Core to expose a Flow's FluxNode name (or accept a `flowId`) to a paired client. Until then it always refuses in words.
2. The chat cannot follow a run started from the automations list or the tasks screen. This needs a `followFluxNodeRun` on the widget handle in `@fluxiq/ui-components`.
3. The library Run button is still drawn (Core UI); removing it needs a port capability flag, as `save?` has.

---

# Follow-up: Flow runs and following (Core's `startFlowRun` and `followRun` landed)

## Outcome
Done. Both blockers above are closed. The Core dist was stale, so I rebuilt it first: `node scripts/build-cache/cli.mjs contracts:build sdk:build ui-components:build` in `!FluxIQ` (contracts and sdk reused their stamps, ui-components rebuilt).

## What changed
1. **List Run** now calls the SDK's `startFlowRun(flowId, projectId, {context: {clientSessionId}})` through `panelFluxNodeRun` / `startFlow`. Core resolves which FluxNode the Flow is. The plain-words refusal and its Flow-list reading (`start-flow.ts`, the relay's `call` dep) are deleted. `FluxNodeRunClient` gained `startFlowRun`, and `connect-paired-client.ts` adapts it. A refused start shows the SDK's sentence in the row. The session id still comes from `connection.status().sessionId`.
2. **Following.**
   - The automations controller takes an optional `followRun` hook, called with `{runId, name}` once a start succeeds. The row says "Started. You can follow it in the chat."
   - `AutomationsTabHooks.followRun` carries it. The tasks screen gets `TasksPanelHost.followRun`, applied by the new `panel/tasks/follow-run-again.ts` around the results port's `runAgain`. A refused Run again is not followed.
   - The seam in the shell is `panel/shell/mount-panel.ts`. Both hooks call `chat.followRun(runId, { name })`, the new overload on the chat handle.

## Commands run and observed results
- `npx tsc -p tsconfig.json --noEmit` (in `apps/extension`) -> clean. Before the rebuild it showed 2 errors in `mount-panel.ts` (old `followRun` types).
- `node scripts/test-extension.mjs src/panel/automations src/panel/library src/panel/tasks src/panel/shell src/background/panel src/background/connection src/tests/no-legacy` -> `tests 737, pass 736, fail 1`. The one failure was my own new relay test, where `relay({}, undefined)` fell to the default project. I fixed it. Re-run of `src/background/panel src/tests/no-legacy` -> `tests 106, pass 106, fail 0`. The other directories were not re-run after that one-line test fix, and their earlier pass was in the 737-test run.
- `node scripts/structure-audit.mjs` -> only non-docs FAIL is `packages/test-runner/src/commands.ts` (not mine); the docs-links FAILs are in `b12-keys-iam-cli.md`. No FAIL in my files.
- New tests: relay `startFlow` (session id, project, refused start, missing flow or project); controller follows the started run and does not follow a refused one; `follow-run-again.test.ts`.

## Not verified
- No live Core or browser. Whether the chat opens the right thread for a followed run in the real widget is Core's `followRun` behaviour, not exercised here.
- The mount-panel wiring (`chat.followRun` calls) is only type-checked, with no test.
