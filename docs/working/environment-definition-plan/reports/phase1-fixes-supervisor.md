Status: Report of the phase 1 sub-supervisor for the t1113 fix round, 2026-11-30. Not to be committed until the fixes land (lead's instruction). Contains no exploit steps.

# Phase 1 Fix Round: Supervisor Report

## Outcome

Done. All 4 blockers, the 7 should-fix items in scope (S1 stays with t1114), the calibration point and every nit are fixed at their root, each from a test that failed on the code before it. The structural guard for B2 and B3 passes through the real engine. All acceptance checks pass, and all six of the review's probes now fail on their defect assertions. Two pre-existing items need an owner outside this round (open questions 1 and 7).

## Per finding: what now holds, and where

| Finding | Fixed by | Now |
| --- | --- | --- |
| B1 | FA (Opus) | Within one identity key, leftovers pair by occurrence only when the scorer does not reject them in either direction; a rejected node gets a new id and its predecessor's id is retired (`identity/ids/continuity.ts`, brute-force reference kept equal). `EnvironmentRunViews.resolve` refuses with `environment.node.changed` and the fresh rendering when the node under an id no longer reads as shown. |
| N4 | FA | The model passes only ids; an identity record is accepted only where the host wrote it (a saved Flow's replay), refused as `environment.target_unsaved` otherwise (`plan-parameters.ts`, `run-node/written-step.ts`). |
| S3 | FA | After the permission wait every target is resolved again against the newest view; a gone or changed target is refused, an unchanged one is sent its current ref (`run-node/live-call.ts`). |
| S2 | FA | The session keeps the id map of each rendering, so `core.show_more` after a newer view answers (`view/session.ts`, `run-views.ts`). |
| S6 | FA (Core), FB (contract, client) | Client text copied into evidence is filtered against every view the call saw: refs and secret values become `[withheld]`, other non-shown values too unless the model sees the same spelling. Contract issue messages and the test client name nodes by tree path, never by ref. |
| B2 | FB (Opus), me | The client drops secret values from every view, action result and recorded act; `checkEnvironmentView` refuses a secret name carrying a value (`environment.secret_value_sent`; a name without its value is valid). Core drops them again at the one door every client message passes (`client-gateway/service/inbound.ts`, before trace, snapshot, command ledger and event bus), in the recording bridge and IO recorder, in the domain IO, and (my integration edit) in `framework/environments/views/view-store.ts` before its check, including recorded events. Portable helper: `withoutEnvironmentSecretValues` / `environmentViewWithoutSecrets` in `@fluxiq/contracts/environment-nodes`. |
| B3 | FC (Opus) | One projection port, `projectForModel`, on the evidence binding, applied by a provider wrapper at the service's model resolvers (`runtime/llm/model-projection/`, `domain-instructions/resolver.ts`); it fails closed. The environment cuts every saved identity record in model text to its `showToModel` attributes minus secrets. Paths covered: the judge trail of a Flow run (the live one, `run-trail/of/attempts.ts`), the draft seeded from a saved Flow, the Answer First repair seed, the flow-less judge, offline feedback. The web binds no projection, so its model input is unchanged in phase 1. The draft data itself keeps the whole record for replay. |
| Guard | FC | `framework/tests/environment-model-text-guard.test.ts` + `sentinel-world.ts`: a real-engine kiosk FluxNode with a secret, a declared hidden and an undeclared attribute carrying markers; exploration, judged replay, a break and repair, and a recording. No marker in any model request, event or result; no secret in the stored recording or any file under the instance root. Hidden non-secret values stay in the saved Flow by design (replay needs them). |
| B4 | FD (Sonnet) | An act class outside `FLUXNODE_ACT_CLASSES`, from `lastingAct` or `lasting`, refuses the call (`environment.invalid_lasting`) and nothing is dispatched; the temporary `act-consequences.ts` copy fails closed and keeps its T2 comment. `registerEnvironment` re-runs `defineEnvironment` on whatever it is given, default exports included. |
| N3 | FD | The replay path refuses unreadable consequences as the live path does (`core.replay.failed`, `environment.consequences_unreadable`). |
| S4 | FD | `server/host-module/import-registration.ts` threads the instance `registerFluxIQHost` returns, refuses a thenable, and registers the environment on the returned instance. |
| S5 | FB | `environment_client.insecure_url` for plain `ws://` to anything but this machine (FB refuses it whatever the credential, because a paired client resends its server-issued token on every reconnect); the error says `panel-session` carries no cookies outside the panel's own app. |
| S7 | FE (Opus) | Ids are HMAC-SHA256 over the environment id and `idFrom` values, keyed with 32 random bytes held in a private field of `EnvironmentRunViews`, made at registration, never stored, logged, sent or shown. Ids repeat across runs while the process lives; a restart changes them. Consumers that need cross-run stability (saved Flows, replay, recordings, the offline engine) use identity records, not ids; the list and the choice are in `docs/architecture/environments.md`, "The id key". |
| S8 | FF (Sonnet) | `createElementMatcher` scores exactly as at fd9386baf: a differential test against a test-only copy of the old matcher over random inputs including `> [ ] ( ) = :` compares every score field. The generic `path` comparison splits at whitespace, `/` and `.` by default; an attribute may declare `separators`; the downstream web declaration declares the web's and agrees on 8 of 8. |
| N1 | FF, FC | No Core file cites the web repository; provenance comments say "calibrated defaults". |
| N2 | FF | U+2028, U+2029 and U+0085 are escaped in `value` and `quoted`. |
| N5 | FG (Opus), FE | The client no longer keeps a private map: it takes part in Core's command reconciliation (C8) with the stock in-flight and seen-command stores (`answersReconcile: true`, `server.reconcile_command` answered, a repeated id answered from the record, never performed twice, across reconnects and restarts of the client). `EnvironmentRunViews` per-run state is released when the run ends, through a run-end frame Core now opens around every evidence loop (`runtime/llm/run-end/`, `attempt-loop/run.ts`), counted per Flow. No count caps added, no timers. |
| S1 | t1114 (T1) | Not touched, as instructed. |

## Workers

| Worker | Tier | Brief (`briefs/phase1-fixes/`) | Outcome | Verified by me |
| --- | --- | --- | --- | --- |
| FA | worker-heavy | `fa-targets.md` | Partial (N5 caller missing -> FE; 18 failures from the shared fixture -> my fix) | sweep below |
| FB | worker-heavy | `fb-secrets-wire.md` | Partial (same fixture -> my fix) | sweep below |
| FC | worker-heavy | `fc-model-text.md` | Done | sweep below |
| FD | worker (Sonnet) | `fd-fail-closed.md` | Partial (evidence tests blocked by the fixture) | sweep below; I fixed its test helper |
| FF | worker (Sonnet) | `ff-matcher-calibration.md` | Done (downstream needed a rebuilt dist) | sweep below, after rebuild |
| FE | worker-heavy | `fe-keyed-ids-docs.md` (S7, N5 wiring, docs) | Partial (one failing test in FD's file) -> my fix | sweep below |
| FG | worker-heavy | `fg-client-reconcile.md` (added: FB's per-session release made a repeated command run twice after a reconnect) | Done | sweep below |

## Integration changes I made

- `framework/environments/views/view-store.ts`: drops secret values before the definition check and stores the screened view; recorded events' target and payload screened too (FB's recommendation (a); every ingress strips).
- `framework/environments/tests/made-up-environment.ts`: the PIN node no longer carries a value (the fixture follows the contract).
- `contracts/src/environment-nodes/node/type.ts`: the `secret` comment states the new rule.
- `framework/environments/evidence/run-node/tests/fail-closed.test.ts`: its helper read ids from JSON-escaped text and could never match; it now reads the rendered view string (narrowed to `JsonObject` for the typecheck).

## Commands run and observed results (final sweep)

All run by me after every worker finished, on a fresh build (`--filter <pkg> build` for contracts, client-gateway-websocket, sdk, fluxiq and ui-components: exit 0 each).

- Contracts: `pnpm.cmd exec vitest run src/environment-nodes` -> 8 files, 37 tests passed.
- WebSocket client: `pnpm.cmd exec vitest run src/environment-client src/environment-test-client src/reconcile` -> 8 files, 75 tests passed.
- fluxiq, round-1 suites, the new tests and the matcher callers: `pnpm.cmd exec vitest run src/runtime/environment-nodes src/framework/environments src/framework/tests src/tests/environment-host-module.test.ts src/platform/panel/host-modules src/server/host-module src/runtime/recording src/runtime/llm/model-projection src/runtime/llm/domain-instructions src/runtime/llm/run-end src/runtime/llm/attempt-loop src/client-gateway/service src/runtime/target-matching src/runtime/output-dispatch src/runtime/native-nodes src/framework/automation-service/tests/{native-node-runtime,io-bridge,io-policy}.test.ts` -> 136 files, 966 tests passed. I then fixed a type error in a test helper (below) and reran that file: 3 passed.
- `src/runtime/llm/node-tools src/runtime/flow-authoring/draft` -> 1 failed, 869 passed. The failure is the For Each test in open question 7. Its sources are unchanged from HEAD in this tree (`git status` clean there).
- Existing target-matching tests: `git diff --stat HEAD` and `git log origin/dev..HEAD` over `target-matching/tests` and `fingerprinting/tests` -> no t1113 change. The new files there are FF's differential test and its test-only legacy copy.
- `FLUXIQ_BUILD_FORCE=1 pnpm.cmd --filter <pkg> check`: contracts exit 0, client-gateway-websocket exit 0. fluxiq exit 2 on the first run (TS2339 in my helper edit); after the fix, exit 0.
- Core `node scripts/structure-audit.mjs` -> "passed (591 warning(s), 1747 baselined)"; `git diff --stat -- .structure-baseline.json` -> empty.
- Downstream: `pnpm.cmd --filter @fluxiq-web-extension/domain check` -> exit 0. `DOMAIN_TEST_BUILD_LABEL=t1113-fixes node scripts/test-domain.mjs element-fingerprint/tests` -> pass 35, fail 0 (equivalence 8 of 8, with the web declaring its own separators). Audit -> "passed (267 warning(s), 579 baselined)".

## Probes

I reran the review's six probe tests from the scratchpad against the fixed source tree (a copy, never in the repository). The only change to the copy passes the now-required id key to `new EnvironmentNodeIds(rules, key)`. All six fail on their defect assertion, so each defect is gone:
- P1: Bread gets a new id, not Milk's.
- P1 through the views: `resolve` refuses (`ok: false`).
- P2: `show_more` no longer throws.
- P3: the unknown class is refused with `environment.invalid_lasting`.
- P4: the old and new matcher give the same score (8.667 / 0.667).
- P5: the inversion search finds no candidate (`[]`).

## Not verified

- A real client over a real WebSocket against Core's gateway and reconciler; a durable client storage across a real process restart.
- Whether any model call reaches a provider outside the service's wrapped resolvers (FC); step logs and traces record requests before the wrapper.
- Release of per-run state through a real loop calling the environment end to end beyond the parity and guard runs; a tool call still running after an aborted loop.
- Action `data` and `failure` records copied to the model are not filtered by the S6 redaction (FA).
- No full suites, Lab, browser, panel, provider or paid runs.

## Open questions for the lead

1. FG: the stock seen-command store keeps the newest 64 received ids. A repeated `server.execute_action` for an id older than that cannot be told from a new one and would run. Closing it needs a change in `client-gateway-websocket/src/reconcile/` (keep a seen id while Core can still ask about it, not by count). Pre-existing Core C8 limit, not added here; also, the store's limits (16 answers, 64 ids) are count limits, which your "no count caps" rule may want removed.
2. FG: an interrupted act that makes no lasting change is reported `unknown`, not "failed, safe to retry", because the client cannot evaluate a per-call lasting act without Core.
3. FE: ids change on a server restart (the key is never stored). A carried-on attempt after a restart may count a repeat of an older call as new; old ids are refused as unknown.
4. FA: a key held by exactly one node in each view keeps its id with no score check (scoring it would break environments whose `idFrom` is a stable handle); if only unshown attributes changed, the id still names the new node.
5. FC: the "current id" form of a projected record was not built (it needs the run scope on model requests); every record is shown as its shown attributes, the other option the decision allows.
6. FB/FG: the client's new `storage` option is not yet in W7's API description; the docs describe the client from its code.
7. `runtime/llm/node-tools/tests/draft-from-flow.test.ts` "For Each stop-after" fails at a986d9f26 with no change to its sources (FC); it arrived with the dev merge and needs an owner outside t1113.
