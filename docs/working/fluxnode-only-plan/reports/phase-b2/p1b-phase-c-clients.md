# p1b: phase C through the API, the SDK and the panel (t1114)

## Outcome

Mostly done. I added two test files (nothing else changed) and they pass. What they cover:

- A client sees one run, whichever way it reads it. The raw HTTP event stream and the SDK's `follow` give the same events in the same order, and each offline-engine event comes after the live work and before the end.
- A chat request sent through the panel's sign-in mount saves its Flow in the person's own project. The panel's project and Flow reads show it to that person, and another member of the same workspace sees neither the project, the Flow nor the run.

One part could not be done as the brief asked. **No Core environment can produce a run where the offline engine runs and passes.** In Core, only the web domain (downstream) gives the offline engine a way to read its recordings. The lending library and the kiosk give it none. So:

- **Proof 1a** covers Core as it is today: the offline engine says why it did not run.
- **Proof 1b** gives the library that missing piece, using the offline engine's own example fixture. The engine then starts and ends, but it ends with a failure. The library is not served through the client gateway, so its recording has no trace for the engine to read.

## What changed and why

- `!FluxIQ/packages/fluxiq/src/server/fluxnode-api/tests/client-event-order.test.ts` (new, `real-sql`, 2 tests). It reuses `sdk-lane.ts`: the real API handler on a loopback port, the real `@fluxiq/sdk` client, and the real runner on the lending library with a scripted model. Each run is started with SDK `startRun`. While it runs, it is read two ways at once: the raw `text/event-stream` (fetched and parsed frame by frame) and SDK `follow`.
  - "are one run: live work, then the offline engine's own marker, then the ending; a later run replays with no model call and no offline work" (1a, plus the replay).
  - "carry the offline engine's start and end, after the live work and before the ending, the same both ways" (1b). This test binds `EXAMPLE_DOMAIN` (from `offline-fixture.ts`) through the service's private `slots.nodes.bindTraceStateDomain`, the same call the web domain's host makes.
- `!FluxIQ/apps/web/src/app/api/fluxnode/server/tests/panel-shows-person-flow.test.ts` (new, `real-sql`, 1 test), proof 2. It goes through the panel's real route handlers: the mount `v1/[...path]/route` and the program route `programs/[programId]/[endpoint]/route`. Session and paired-client proof plus IAM come from the `route-runtime` fixture, with tenant-a on the predefined member policy and person-b moved into tenant-a. The tenant's real `GlobalProgramApiRegistry` carries `registerAutomationStudioApi` over the library lane's service, which gives project ownership. The tenant's `fluxNodes` is the lane's real FluxNode service.
  - The person's project is made by `automationStudioPersonProject` (the chat's own lookup). The run body is built by `automationStudioConversationFluxNodeSpecRequest` (the chat's own request builder).
  - The test then asserts through the panel's own reads: `projects` (GET), and `list-flows` and `get-flow` (POST). These are the reads the Projects and Flows pages call.
  - `registerAutomationStudioApi` gets no identity service. It is only used to name a default owner for unowned projects, and the route fixture's identity service is the dist build, which tsc refuses to mix with source types.

## Proofs, event sequences and provider calls

Event kinds below are as the tests see them. `offline:x` is an `offline` event with phase x.

**1a**: library lane as Core binds it. The run explores the "Atlas" loans and ends achieved. HTTP and SDK gave identical lists: `seq` 1..27, all with the same `runId`, exactly one `ended`, and it is last.

- Sequence (seen in the run where I mapped the events, before the test was written):
  - `activity, step` (the run starts)
  - `activity` rows for looking at the page and deciding
  - `activity/tool core.run_node started` and `step core.run_node started/succeeded` (the read)
  - the same pattern for `core.set_result_processing`
  - `activity thought` "Checking whether the Flow is finished", then `activity note` "Checked"
  - **`offline:ended`** (scope `after_draft`, note "This Flow's domain gives the offline engine no way to read its recordings...")
  - `activity step` "Finished", `step`, `activity status` "The task's work ended", `cost`, `ended`
- Result: `status: achieved`, `path: explored`, `offline.ran: false`.
- Provider calls: **3**. These are the read, the data declaration and the completion; there is no judge call (the spec has the judge off). The result's `cost.calls` = 3 = what the model was actually asked.

**Replay** (same request, title "Clock"). HTTP and SDK identical. No `offline` event at all. Ends `cost, ended`, with `path: replayed`, the same `flowId`, and outputs `Clockmaking`. Provider calls: **0** (`cost {0,0,0}`, the model was asked nothing). The engine pressed "Find loans" once, with "Clock".

**1b**: the library given the offline engine's example reader. HTTP and SDK identical.

- Sequence: the same live work as 1a up to "Checked", then **`offline:started`**, then **`offline:ended`** straight after it. The end note is: "The offline engine could not run the Flow on 1 of its recordings: ... the engine refused its recording (incomplete_capture) ...". After that: `activity step` "Finished", `status`, `activity step` "Build failed: what the model wrote could not be used" (failed), `step`, `step fluxnode.run failed`, `cost`, `ended`.
- Provider calls: **3** asked (read, declaration, completion); the offline engine asked none. However, the `ended` result says `status: stopped`, `cost.calls: 0`. See open question 1.

**2**: the panel shows the person's Flow.

- **Ana, signed in to the panel:** the chat-built request explores to `achieved` / `explored`, in `projectId` = her own project. Calls: **3** (2 model decisions, the read and the completion, plus 1 judge call; the chat's data processing came with the request, so nothing was declared). All of it was paid through Ana's panel session.
- **Ana's paired client** (`browser-a-token`), same request: `replayed`, same Flow. 0 decisions and 1 judge call (`cost.calls` **1**, verdict by judge). This is the Flow's one judged whole run.
- **Ana in the panel again:** `replayed`, **0** calls.
- **Panel reads as Ana:** `projects` lists her project with `ownerUserId: person-a`; `list-flows` lists the Flow; `get-flow` opens it, carrying `metadata.fluxNode.name`.
- **Bo, same workspace, member policy:**
  - `projects` does not list Ana's project.
  - `list-flows` and `get-flow` on Ana's project answer **403**.
  - The mount's `/runs` answers `{ runs: [] }`, and reading Ana's run answers **404**.
- Ana's `/runs` lists all three of her runs.

## Commands run and observed results

- `npx vitest run src/server/fluxnode-api` (packages/fluxiq) -> `Test Files 7 passed (7)`, `Tests 64 passed (64)`, exit 0. This includes `client-event-order.test.ts (2 tests)` and `sdk-acceptance.test.ts (9 tests)`.
- `npx vitest run` (packages/sdk) -> `Test Files 24 passed (24)`, `Tests 128 passed | 2 skipped (130)`.
- `apps/web`:
  - The stock config refuses to run: "Core's library build is 165 minute(s) behind its source". As the brief allows, I ran with a scratch source-alias config, `<scratchpad>/p1b-web-vitest.config.mjs`. It maps every `fluxiq/*` export, `@fluxiq/contracts(/*)` and `@fluxiq/sdk` to source, and is otherwise the same as the stock config.
  - `npx vitest run --config <that file> src/app/api/fluxnode/server/tests/panel-shows-person-flow.test.ts` -> `Test Files 1 passed (1)`, `Tests 1 passed (1)`.
  - Stderr printed "Legacy credential recovery was unavailable (TypeError)" several times. This comes from the route fixture having no secret-keys program, and is not a failure.
- `node --max-old-space-size=8192 node_modules/typescript/bin/tsc --noEmit -p .`:
  - in apps/web -> exit 0, no output;
  - in packages/sdk -> exit 0, no output.
- packages/fluxiq typecheck (not asked for): I did not run the full one. Instead I ran tsc on a scratch tsconfig that extends `packages/fluxiq/tsconfig.json` and lists only `client-event-order.test.ts` -> exit 0, 0 errors.
- `node scripts/structure-audit.mjs` (Core root) -> `1 violation(s) across 1 rule(s)`, which is **not in my files**: `[test-placement] packages/fluxiq/src/framework/automation-service/service/fluxnode/tests/phase-c/: 3 test files sit beside their source`. That is another worker's folder.
  - My first run had 3 violations in my web test: `as never` casts, an `@fluxiq/contracts` import, and imports that bypassed folder barrels. I fixed all three, re-ran the typecheck and the test, and they pass.

## Not verified

- Proof 2 under the stock `apps/web` vitest config: the dist is stale and I was told not to rebuild. Once the dist is fresh, the stock config would load Core's dist for `fluxiq/server` and the route fixture, but source for the library lane and the automation-studio handlers. Nothing obvious depends on them being the same module (plain objects and method calls), but I have not run it.
- An offline pass that *passes* in a FluxNode run end to end: no Core environment can produce one (Outcome).
- Live browser or extension behaviour: out of scope.

## Open questions or contradictions found

1. **An offline-engine failure reaches clients as `stopped` with zero cost.** When recordings exist and the engine cannot run the Flow on them, the attempt throws `flow_bootstrap.offline_engine_failed`. `finish()` in `framework/automation-service/service/fluxnode/create-fluxnode-service.ts` (about line 425) catches it and ends the run `stopped`, with `answered: undefined`.
   - So the result reports `cost.calls: 0` although 3 calls were billed, and it has no `offline` block.
   - The chat row reads "Build failed: what the model wrote could not be used", which is not what happened.
   - The cause survives only in the `offline:ended` event's note.
   - The fix is framework source, which I must not touch.
2. **No Core environment can give the offline engine a way to read its recordings.** `defineEnvironment` / `registerEnvironment` bind no trace-state domain, so every FluxNode run on a Core-registered environment (the kiosk included) skips the offline engine and says "no way to read its recordings". Only the web domain's host calls `bindTraceStateDomain`.
   - This seems to conflict with the user's rule that the offline engine is never silently left out, for any environment other than the web.
   - A probe with the example reader on the kiosk did start the engine. It failed on the kiosk recording, the repair turn then ran out of script, and the run never closed its second `offline:started` with an `offline:ended`. That last part is a probe artefact, but it is worth knowing.
3. A `P1A-DEBUG flow_bootstrap.pre_provider_validation_failed` line is printed to stdout from framework source when an attempt fails. It looks like a leftover debug print from another lane.
4. One question about how a run's home project is authorised. I am giving it to the lead in my hand-back message and not here, because the repository is public.
