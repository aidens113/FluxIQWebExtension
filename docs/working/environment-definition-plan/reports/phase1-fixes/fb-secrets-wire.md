# FB secrets on the wire: report

Worker: worker-heavy (Opus), task t1113 phase 1 fix round, brief `briefs/phase1-fixes/fb-secrets-wire.md`.
CORE = `C:/Users/osrs_/FluxStuff/fxwork/t1113/!FluxIQ`. Paths below are under CORE/packages.

## Outcome

Partial. B2, S5, S6 (contract and client side) and N5 (client map) are built, each with a test that failed first and passes now. Acceptance checks 1 and 2 pass. Check 3 does not: 4 files in `fluxiq/src/framework/environments` fail. Some of those failures come from the new contract meeting a shared test fixture I may not edit. Others come from another worker's in-flight change. See "Open questions" for the one-line fixes. Check 4 (`fluxiq` typecheck) and check 5 (structure audit): see the commands section.

## Core ingress points found (named before editing)

All under `fluxiq/src/`:

1. `client-gateway/service/inbound.ts` (`receiveRaw`, `receive`): the one door for every client message. **Strips here.** Every message is passed through `withoutEnvironmentSecretValues` before anything reads it. A message that had something dropped is recorded under a trace as the JSON text of what Core handled. No redaction is declared for that: nothing Core does depends on a secret value, so a replay of the screened message behaves the same. Declaring a redaction would make replay call the message a gap. A message with nothing to drop is recorded byte for byte as before.
2. The gateway trace's inbound capture (`trace-tap/tap.ts`, `inboundText` and `inboundMessage`). It is called from point 1 after screening. Not edited.
3. The gateway snapshot (`session.stateUpdate`, set in point 1). It is covered by point 1.
4. The command ledger, and the result a command's caller awaits (`commands.settle`, called from point 1). Covered by point 1.
5. The gateway event bus, which point 1 emits on. Its readers are the recording bridge, the environment view store, the recordings timeline, the runtime gateway transport and the recording normalizer. All are covered by point 1.
6. `runtime/recording/client-gateway/bridge.ts`. **Strips again here.** `handleGatewayEvent` screens every event (state updates, recording events and entries, snapshots, client errors), and `appendActionResult` screens the answer. The bridge stays domain-neutral: the rule applies to any object shaped like an environment node, meaning one with an `attributes` object and a `secret` name list.
7. `runtime/recording/io-bridge.ts`, `AutomationStudioIoRecorder.recordInput`. **Strips again here**, on the envelope, before the binding projects parameters or keeps the input payload.
8. `framework/environments/domain/domain-io.ts`. The view stream already screened. The recorded-act stream now screens the event before the environment's own mapper reads it.
9. `framework/environments/views/view-store.ts` reads `client.state_update` and `client.recording_event` off the bus, and `accept` takes action-reply views. It is outside my paths. Point 1 covers it in production. See the open questions for the test-fixture consequence.

## What changed and why

- **New portable helper** in `contracts/src/environment-nodes/secrets/`:
  - `withoutEnvironmentSecretValues(value)` (`value-without-secrets.ts`) deep-walks any value. On every object with an `attributes` object and a `secret` list, it drops the named attributes and keeps the names.
  - It never mutates its input, and it returns the same reference when nothing is dropped, so clean payloads cost no copy.
  - It builds copies with `Object.fromEntries`, so a `__proto__` key stays plain data.
  - An object held in two places is screened once.
  - `environmentViewWithoutSecrets(view)` (`view-without-secrets.ts`) is the typed view form.
  - Both are exported from `@fluxiq/contracts/environment-nodes`, through one new line in `environment-nodes/index.ts`.
- **B2, contract.** `checkEnvironmentView` now raises `environment.secret_value_sent` when a secret name carries a value. A secret name without its value is valid. The old `environment.secret_not_on_node` is gone.
- **S6, contract.** The duplicate-ref message names the first node by tree path (`this node has the same ref as the node at nodes[0].`) and never quotes a ref.
- **B2, client.**
  - `createEnvironmentClient` screens every view (on connect, on `refresh`, and in action results) before it checks or sends it.
  - It screens action-result `data` and every recorded act (`target`, `payload`, `metadata`).
  - `environmentClientViewIssues` checks the view as it will leave, with secret values already dropped.
- **B2, test client.** The test client screens its screens at creation, so a test client never sends a secret value either.
- **S5.** New `environment-client/server-url.ts`, `environmentClientServerUrl`, exported:
  - A plain `ws://` address is refused with `environment_client.insecure_url` unless it names localhost, 127.x.x.x or [::1].
  - It is refused whatever the credential, because pairing ends with a server-issued token that the client sends again on every reconnect.
  - The message says a panel-session credential does not avoid this, because it carries no cookies except inside the panel's own app. I avoided the word "browser" so the new Core file holds no web term.
  - An unreadable address is refused with `environment_client.invalid_url`.
- **S6, test client.** `target_not_found` names the parameter. `action_not_offered` names the node's tree path; `findViewNode` now returns `{ node, path }`.
- **N5.**
  - The client's answered-command map now lives for one gateway session. Any connection state other than `connected` replaces it, which covers a drop, an error or a stop, and `stop()` releases it too.
  - An answer that lands after its session ended goes to that session's map, which nothing holds.
  - There are no count caps.
- **Core strips again** in `inbound.ts`, `bridge.ts` (797 lines, under the 800 limit), `io-bridge.ts` and `domain-io.ts`.
- `framework/environments/views/without-secrets.ts` now re-exports the contracts helper, so `view-digest.ts` and the views barrel are unchanged.

## Failing-then-passing tests

Each was run before its fix and failed, then passed after it.

| Finding | Test | Before the fix | After |
| --- | --- | --- | --- |
| B2, S6 contract | `contracts/.../definition/tests/check-view.test.ts` (3 tests) | 3 failed: the clean view was refused; `secret_value_sent` missing; message `ref "client-pointer-7" is used by more than one node.` | 3 passed |
| helper | `contracts/.../secrets/tests/without-secrets.test.ts` (7) | failed to load (module missing) | 7 passed |
| B2, S5, S6, N5 client | `client-gateway-websocket/src/environment-client/tests/create-environment-client.test.ts`, `view-check.test.ts`, `environment-test-client/tests/create-test-environment-client.test.ts` | 18 failed, 21 passed (named: drops a secret value from data and a recorded act; refuses a plain ws:// address; refuses an address it cannot read; keeps answered commands only for its session; releases what it answered when it stops; names no ref in the message of a refused command; the secret-dropping view expectations) | 39 passed |
| B2 inbound | `fluxiq/src/client-gateway/service/tests/inbound-secrets.test.ts` (3) | 2 failed: value found in emitted events and in the trace | 3 passed |
| B2 bridge | `fluxiq/src/runtime/recording/client-gateway/tests/bridge-secrets.test.ts` (1; it calls the bridge's own listener and a leaky answer, bypassing the inbound door) | failed: value found in the recording timeline | passed |
| B2 IO recorder | `fluxiq/src/runtime/recording/tests/io-bridge-secrets.test.ts` (1) | failed: value found in the timeline | passed |
| B2 domain IO | `fluxiq/src/framework/environments/domain/tests/domain-io.test.ts` (1; a mapper that copies the value into a plain parameter) | failed: value found in the recorded-act envelope | passed |

## Commands run and observed results

1. `cd CORE/packages/contracts && pnpm.cmd exec vitest run src/environment-nodes` -> 8 files, 34 tests passed.
2. `cd CORE/packages/client-gateway-websocket && pnpm.cmd exec vitest run src/environment-client src/environment-test-client` -> 3 files, 39 tests passed.
3. `cd CORE/packages/fluxiq && pnpm.cmd exec vitest run src/runtime/recording src/framework/environments` -> **3 files failed, 29 passed; 18 tests failed, 162 passed (180).**
   - The failing files are `dispatch/tests/dispatcher.test.ts` (4 tests), `evidence/tests/evidence-runtime.test.ts` (11) and `evidence/run-node/tests/fail-closed.test.ts` (3).
   - Every failure is `no id for "<label>" in:` or `environment.no_client`. The view store holds no view.
   - Cause, shown by a throwaway probe that I then deleted: the shared fixture `framework/environments/tests/made-up-environment.ts` `paymentScreen()` sends the PIN node with its value (`pin: "4321"`, `secret: ["pin"]`). The fake client (`tests/fake-client.ts`) bypasses the gateway's inbound door. Under the new contract, `EnvironmentViewStore.accept` therefore refuses the view, with `[{"path":"nodes[2].secret","code":"environment.secret_value_sent",...}]`.
   - Both files are outside my paths. See "Open questions" for the fix.
   - An earlier run of the same command also showed `binding(...).projectForModel is not a function` in `evidence/tests/model-projection.test.ts`. That came from another worker's in-flight change, and it was gone in the later run.
4. Typechecks:
   - `pnpm.cmd --filter @fluxiq/contracts check` answered from the build cache ("inputs and outputs match the stamp"). I then ran `tsc --noEmit` directly in `packages/contracts`: exit 0.
   - `pnpm.cmd --filter @fluxiq/client-gateway-websocket check`: the cache rebuilt it, with no error printed.
   - `pnpm.cmd --filter fluxiq check` timed out at 595 s on the loaded machine (exit 143). I then ran `tsc --noEmit` directly in `packages/fluxiq`:
     - First run: 3 errors. One was mine, `domain/tests/domain-io.test.ts(42,22) TS18048 'io.inputs' is possibly 'undefined'`, which I fixed. The other two were in other workers' paths at that moment: `permission/tests/fail-closed.test.ts(10,81)` and `runtime/environment-nodes/view/tests/session.test.ts(114,128)`.
     - Second run: **exit 0, no errors.**
5. `cd CORE && node scripts/structure-audit.mjs` -> `structure-audit: passed (591 warning(s), 1747 baselined).` No warning names any of my files, and `.structure-baseline.json` is unchanged.
6. Web words (page, site, dom, selector, click, browser, tab, scroll, element, xpath) in my new files: none.
   - An earlier draft of the S5 message said "outside a browser". I reworded it to "carries no cookies except inside the panel's own app".
7. Regression around the inbound change: `vitest run src/client-gateway/tests/trace-tap.test.ts trace-tap-replay.test.ts trace-tap-references.test.ts service.test.ts late-action-result.test.ts src/client-gateway/service/tests/inbound-secrets.test.ts` -> 6 files, 49 tests passed.

I did not build `@fluxiq/contracts`. Both vitest and tsc resolve it from source, so no build was needed.

## Not verified

- The whole `src/client-gateway` suite. Only the six files above were run.
- Other `fluxiq` suites, and a real end-to-end recording through a live client.
- `pnpm check` through the build-cache wrapper for `fluxiq`. It timed out under load; plain `tsc --noEmit` passed instead.
- The panel-session cookie claim against a real panel, and any web-extension client of `client.*` messages. The screen only touches objects that have both an `attributes` object and a `secret` list. A grep of the downstream domain and extension found no such shape.
- Gateway behaviour when a server sends one command id again after a reconnect. The client now acts on it again, by design (N5). Core's reconciler asks instead of resending, but I did not prove that every path does.
- An in-process message containing a reference loop. The screen leaves the looping object as it found it.

## Open questions or contradictions found

1. **Check 3 is blocked outside my paths.** Two fixes would clear it; I recommend both:
   - (a) In `framework/environments/views/view-store.ts` `accept`, screen before checking: `const view = environmentViewWithoutSecrets(value as EnvironmentView);`, then `checkEnvironmentView(this.environment, view)`, and store the screened `view`. This makes the store an ingress that strips, as the brief asks of every ingress, and it also clears the 18 failures.
   - (b) In `framework/environments/tests/made-up-environment.ts`, drop `pin: "4321"` from the `r-pin` node so the fixture matches the new contract. `recording/tests/recording-mapper.test.ts:13` also carries a PIN value; it passes, because it does not use the store.
   - Both files are under "other framework/environments/**", so I left them alone.
2. **Docs are now stale.** `docs/architecture/environments.md:76-77` says each secret name "must be an attribute the node has", and line 86 describes the old arrival check. The new rule: send the name, never the value; a value present is `environment.secret_value_sent`. Core and the client both strip.
3. **Type comment out of date.** The `secret` field's comment in `contracts/src/environment-nodes/node/type.ts` should say the value is left out of what the client sends. That file is not mine.
4. **Shared barrel edit.** I added one line to `contracts/src/environment-nodes/index.ts` (`export * from "./secrets/index.ts";`) to export the helper from the subpath. Another worker may also edit that barrel.
5. **Scope of S5.** I refuse every non-loopback `ws://` address, not only those used with a token credential, because pairing always ends with a token the client sends again on reconnect. Say if the lead wants it narrower.
