# t1138 FluxNode follow-ups, round 3: supervisor report

Core `fxwork/t1138/!FluxIQ`, downstream `fxwork/t1138/!FluxIQWebExtension`, branch `task/t1138-followups-round3`. First round is
committed by the lead (c4e7cbab9, 7a07b6283); everything since is uncommitted. Stopped on the lead's order with part of the
acceptance run not done.

## Outcome by item (worker reports in `reports/t1138/`)

1. **No client connected: done** (`a-no-client.md`). One `waiting_for_person`, reason `client`, handle, 0 model calls; start, mid-run, replay, web runtime. Follow-on `f-recordings-of-a-resumed-run.md`: an attempt has one joined recording. `environment.client_ambiguous` still reaches the model (own wait reason needed; left for environment phase 2). t1134 must keep `clients: environmentClients(environment, store)` in its evidence runtime.
2. **One `fluxiq` command: done** (`e2-one-command.md`). `@fluxiq/sdk/cli`; `fluxiq` now depends on `@fluxiq/sdk` (publish sdk first).
3. **`clientId` required: done** (`e-client-id.md`). `environment-test-client` still has it optional (test harness).
4. **Secret inputs: done** (`c-secret-inputs.md`). No browser run. Also fixed: extension Carry on used the attempt id as a run id.
5. **Trace and stop: done** (`d-...md`, `h-stopped-run-cost.md`, and my `run-control/open.ts` edit with `tests/ending.test.ts`). A run stopped at any traced point keeps its attempt, real cost and words.
6. **Failed press: done** (`b-run-detail-and-record.md`). Cause: `engine/automation/composite/child-bounds.ts` answered an overtaken run with no attempts. Lines changed for the t1131 merge: `composite/{child-bounds,boundary}.ts`, `contracts/graph-execution-options.ts`, `graph-run.ts`, `framework/automation-service/composite-execution/owner.ts`, new `composite/tests/child-bounds.test.ts`.
7. **`outcome-of-record`: done** (`provenWhole` on the row).
8. **Dead code: done** (`d-...md`, `d2-rerun-chain.md`): `prior-nodes`, `execution-authority`, `rerun-provenance`, `node-reruns`, downstream `frozen-execution`, `person-needed.ts` and others. `refused-words.ts` no longer names `core.full_page`; test `completion/tests/refused-words-tools.test.ts` covers those words only. It was first written over source text and flagged 85 evidence-entry names, so I narrowed it. `draft-amendment-feedback/did-not-work.ts:28` and `evidence-loop/answered-request.ts:109` still name the tool here; t1134 removes both.
9. **Cache miss: done.** The guide is in the constant head; `request-prefix.test.ts` asserts none.

Also: the extension's Run again (`g-run-again.md`, `i-words-and-names.md`): Core's task row carries `fluxNodeName`.

## Workers

Opus: a, b, c, d2, f, h. Sonnet: d, e, e2, g, i. No escalation; no Fable agent was dispatched. b asked three times and I could not answer while blocked in the foreground.

## Integration changes I made

Contract fields (`result.ts`, both wait-reason lists); b's engine patch; `open.ts`, `dispatch-watch.ts` comment, `AutomationRuntimeClients` export; `provider-task/decision-schema-drafts.ts` split out; the evidence-decision instruction and `refused-words.ts` say "listing" / no "site" (the audit's web-wording rule; model text changed, pins and snapshot updated); barrel imports; baseline lowered (2 lowered, 4 removed).

## Acceptance, observed

| Step | Result |
| --- | --- |
| dist builds contracts, sdk, fluxiq, client-gateway-websocket, ui-components | rc 0 each |
| `tsc` fluxiq (8 GB), contracts, sdk, ui-components, apps/web | rc 0 each |
| fluxiq `service/fluxnode`, `server/{fluxnode-api,cli}`, `flow-recordings`, `attempt-recording`, readme quick start | 45 files / 270 and 49 / 229 passed |
| fluxiq `service/answer-first`, `runtime/answer-first`, project-task routes | 181 / 1493 and 82 / 520 passed |
| fluxiq `runtime/llm`, conversations, parking, judge-evidence, engine composite and tests, environments, runtime-session, bootstrap-commands | parallel 392 files / 3355 passed, 1 failed; real-sql 7 / 20 passed |
| contracts `src/fluxnode src/task-attempts` | 326 passed, 1 failed |
| sdk whole | rc 0 |
| red proof of the new words test | 1 failed of 7, file restored |

The fluxiq `tsc` rc 0 predates the last test edits (`refused-words-tools`, `judged-no-found`); the build after them was rc 0, but a build may not cover tests.

**Failures.**
- `client-gateway-websocket` tsc: `environment-client/tests/client-id.test.ts(16,90)` TS2352. Fixed (`as unknown as`), not re-run.
- contracts `task-attempt.test.ts:158` lacked `client_not_connected`. My contract change; fixed in the test, not re-run.
- `runtime/llm/provider-retry/tests/stalled-provider.test.ts` "ends at its deadline even when the signal does not reach...": ENOENT on `meta.json`. No file under `provider-retry` is changed on this branch. **Not fixed, not re-run, cause not traced.**

**Not run (or cut off by the stop).** client-gateway-websocket tests after the edit, ui-components and apps/web tests, all downstream: domain tests and provider-free proofs on the final build, extension tests, `domain check`, `apps/extension check`, downstream audit; Core audit after the last edits (it passed before, baseline written). Worker i's extension tests and `check-extension` were never run; nor was the red proof of `fluxNodeName`. No browser, no live run. d2 saw the provider-free counts unchanged on the earlier build (exploring 4, engine 0, replay 0).

## Exact next commands

1. `bash <scratchpad>/accept.sh small down` (session scratchpad `43a5d5e1-.../scratchpad`; each step gated), or by hand, each through `heavy-slot.mjs run t1138 --need-gb <n> --`:
   - Core `packages/client-gateway-websocket`: `node node_modules/typescript/bin/tsc --noEmit`; `npx vitest run src/environment-client`
   - Core `packages/contracts`: `npx vitest run src/fluxnode src/task-attempts`
   - Core `packages/ui-components`: `npx vitest run src/secret-inputs src/chat src/screens/tasks`
   - Core `apps/web`: `npx vitest run src/features/automation-studio/fluxnode-runs src/features/automation-studio/runtime src/features/flows/editor src/features/runs`
   - Core `packages/fluxiq`: `npx vitest run src/runtime/llm/provider-retry/tests/stalled-provider.test.ts`; `node --max-old-space-size=8192 node_modules/typescript/bin/tsc --noEmit`; root `node scripts/structure-audit.mjs`
   - downstream `domain`: `node scripts/test-domain.mjs llm-evidence/node-run llm-evidence/tests/tools web-sessions host-runtime toggle-offline-proof ten-scenario-offline-proof judged-lasting-act`; root `pnpm --filter @fluxiq-web-extension/domain check`
   - downstream `apps/extension`: `node scripts/test-extension.mjs background/panel panel/chat/transport panel/tasks`; `pnpm check`; root `node scripts/structure-audit.mjs`

## Versions and open questions for the lead

- Bump contracts, sdk, fluxiq, ui-components, client-gateway-websocket (`clientId` required: breaking below 1.0, so minor).
- Migration `0045_flow_recordings_way` (f) reads recordings saved before it as `whole`, so an old partial one still counts as whole. Decide: keep, or drop old rows under the no-old-data rule.
- Open, found not fixed: `payload-screen.ts` takes some random UUIDs for card numbers (can wrongly cut a recording); a run that fails by a throw that is not a Stop still reports cost 0 and no attempt id; `answer-first/attempt/rounds.ts:129-132` throws a setup step after work was done (h). `trace-state/recorded-calls.ts` (t1134's) reads a gateway-refused answer as answered (f). A provider error is retried with no wait (t1136, t1134). A carried-on run keeps its own ending in Core, so the panel infers its successor (c). By-hand presses have no `actionAttempts` in any run detail (b). `defineEnvironment` still cannot return rows (t1136; t1134).
- Scratch: `scratchpad/t1138b` has junctions to real `node_modules`; never delete it recursively.
