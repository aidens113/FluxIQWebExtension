# D1: the extension's chat reaches FluxNodes only through the SDK client (t1114 phase B, downstream)

## Outcome
Done for the chat. Three adjacent items were left on purpose (see Open questions): the automations list "Run", the library "Run part" and the tasks screen's Run again now answer a plain refusal.

## What changed and why

**Where the SDK client runs, and how the token stays out of the panel.** The client lives in the background worker: `connectPairedFluxNodeClient` (`background/panel/fluxnode-run/connect-paired-client.ts`) is `FluxIQ.connect({url: paired Core url, credential: {kind: "paired-client", token}})` from `@fluxiq/sdk/client`, made per call from `connection.coreApiCredentials()` so a rotated token is the one sent; undefined while not paired. The panel never holds the token. It reaches the client through one message, `panelFluxNodeRun` with `op` (start, events, answer, stop, control, read), handled by `relay-fluxnode-run.ts` (only the panel may send it, like the other panel messages). Each op sends the SDK exactly its named fields. `events` is a batch long-poll (`collect-events.ts`: first event, 150 ms gather, 20 s wait, ends on `ended`).

**Panel side.** `panel/chat/transport/ports/fluxnodes/`: `sdkClientOverMessages` is the SDK client's shape (`FluxNodeSdkClient`) over those messages, `pollRunEvents` is `follow` over the batches (asks again from the last sequence until a batch says ended), `fluxNodesPort` = `fluxNodeRunPortOverSdk(sdkClientOverMessages(request))`. `createExtensionChatTransport` now supplies `fluxNodes`.

**Following the run.** `conversationPort.send` and `.answer` lift the run Core names (`response.run`, or `run`) into the value as `run: {runId, name?}` (`reply/run-of.ts`), which is what the wrapper's controller follows. A bad `run` is dropped.

**Removed (the wrapper or the FluxNode port owns it):**
- `background/panel/run-control.ts` and its test: replaced by `fluxnode-run/run-control.ts`, now SDK calls (`stop`, listing `running` runs, `control`). The panel's `panelStopRun`, `panelTakeOverRun`, `panelHandBackRun` messages stay (the automations list and unfollowed runs use them) but no longer touch Core program endpoints.
- `automation-relay`: `run-runtime-session` (runAutomation), `run-task-again`, `carry-on-task-attempt` relays and the constants/protocol entries `runTaskAgain`, `carryOnTaskAttempt`; `parts-relay` `run-project-part`.
- `panel/chat/transport/ports/results`: `outcome-of-run`, `dataset-rows`, `finished-run*`, `merged-outcomes`, `create-thread-outcomes`, `thread-outcomes`, `conversation-of-push`, `column-label`, `carry-on-attempt`, `run-task-again`, and the held-run logic and the activity-feed listener in `results-port.ts`. The wrapper tells followed runs from their own `ended` result.
- `protocol.ts`/`constants.ts`: legacy endpoint names removed from comments; added `PanelFluxNodeRunRequest`, `panelFluxNodeRun`.

**Kept:** conversation read/send/answer relays, thread memory, host status, ask presentation (`present-ask`), page URL for `onScreen`, task settings, `taskOutcomes` reads, `export-run-dataset`, `get-flow-run-detail` for opening a run in FluxIQ.

**Run again / Carry on for attempts Core keeps** (`results/run-again.ts`): Run again = `fluxNodes.start({name: taskId})` (the wrapper uses the same name convention); Carry on = read the attempt, `fluxNodes.read(attempt.runId)` for `result.resumeHandle`, then `start({resumeHandle, addBudgetUsd})` (none at 0). Followed runs use the wrapper's own results port.

**Outside my owned paths (one line):** `panel/tasks/tasks-port.ts` calls the new `resultsPort(request, download, fluxNodesPort(request))`; its `listen` parameter is kept as `_listen` so its test and callers compile.

## Commands run and observed results
- `pnpm --filter @fluxiq-web-extension/extension exec tsc -p tsconfig.json --noEmit` -> no output (clean). One earlier run showed two errors in `domain/src/web-panel-host.ts`, another lane's file mid-edit; they were gone on re-run.
- `node scripts/test-extension.mjs src/background/panel src/background/automation-relay src/panel/chat src/tests/no-legacy src/panel/tasks src/panel/automations src/panel/library` -> `tests 400, pass 400, fail 0`. After the last edits: `src/background/panel src/panel/chat src/tests/no-legacy` -> `tests 211, pass 211`.
- A wider run including `src/shared` failed one test, `no-url-can-parse` (`src/content/identity/destination/verdict.ts` uses `URL.canParse`): not my file, not touched.
- `node scripts/structure-audit.mjs` -> only FAIL is `packages/test-runner/src/commands.ts` (another lane's). No FAIL in my files (earlier: a barrel-import and a statement-packing FAIL in my new files, both fixed). Advisory warnings only: `background/panel/` 16 files, `shared/protocol.ts` 784 lines (was longer before).
- esbuild bundle of `connect-paired-client.ts` for `platform: browser` -> 250200 bytes, no error (the SDK client entry is browser-safe).
- New tests (all provider-free, fake SDK client): `fluxnode-run/tests/{run-control,relay-fluxnode-run}.test.ts`, `ports/fluxnodes/tests/fluxnodes-port.test.ts`, `transport/tests/run-of-turn.test.ts`, rewritten `results/tests/{results-port,core-attempts}.test.ts`, updated `panel-control.test.ts`, `automation-relay.test.ts`, `parts-relay.test.ts`; and `src/tests/no-legacy-run-endpoints.test.ts`, which reads `panel/chat`, `background/panel`, `background/automation-relay`, `shared/protocol.ts`, `shared/constants.ts` and fails on any of the ten endpoint names (passes).

## Not verified
- No real browser, service worker, or real Core: nothing exercised `@fluxiq/sdk/client` from the worker against a live server, SSE through the 20 s batch, the worker's idle limit during a long wait, or the 5 s-long panel poll cadence.
- Whether Core's mount accepts the paired-client token on `/api/fluxnode/v1/*` (B5's job) and CORS/`Origin` handling for an extension worker.
- The SDK refuses plain http to a non-loopback address; an extension paired to a LAN `http://` Core will fail with the SDK's sentence. Not tested.
- e2e specs under `apps/extension/e2e/content` that script `fluxiq.panel.stopRun` / `runAutomation` were not run (they send message names that still exist).

## Open questions or contradictions found
1. **Automations list Run and library Run part** now answer "Ask for it in the chat and FluxIQ runs it there, where you can follow it." (a FluxNode run has no finished-summary reply that those screens await). They are outside my paths; proper fix is making those screens start and follow a run through the chat's port.
2. **Tasks screen Run again** (`panel/tasks/core-tasks-results.ts`) still routes a listed task through `runAutomation`, so it now hits that refusal. It should delegate to the base results port (`runAgain` by task name). Its test (`tasks-port.test.ts`) pins `runAutomation`; not mine to change.
3. **Start by name needs the project**: the relay adds `context.home.projectId` from the held project; the wrapper's `start({name})` carries none. If Core's mount infers the project from the paired client, this is redundant.
4. **Run again from an attempt** starts a run the chat does not follow (only the wrapper's followed runs are); the chat shows it on the next thread read as a Core attempt.
5. **Stop with a Flow named** (build stop) stops every running run: FluxNode has no build-by-Flow stop.
6. Stop with nothing named lists `state: "running"` runs only (not waiting ones).
