# FG client reconcile: report

Worker: worker-heavy (Opus), task t1113 phase 1 fix round, brief `briefs/phase1-fixes/fg-client-reconcile.md`.
CORE = `C:/Users/osrs_/FluxStuff/fxwork/t1113/!FluxIQ`; WS = `CORE/packages/client-gateway-websocket/src`.

## Outcome

Done. The environment client now uses Core's own command reconciliation (C8) the same way the extension does, and FB's private per-session map is gone. A command id is carried out at most once, on the same connection, after a reconnect, and after stop and start. Core's `server.reconcile_command` is answered from what was kept and never by acting. All four acceptance checks pass. The limits on what can be kept are the reconciliation stores' own, and are reported below as pre-existing.

## How the client now takes part in reconciliation

New `WS/environment-client/command/memory.ts`, `EnvironmentCommandMemory`. It wraps the stock `ClientGatewayCommandReconciliation` over `ClientGatewayInFlightRecordStore` and `ClientGatewaySeenCommandStore`, all from `WS/reconcile/` and used unchanged. Its storage area is the new optional `storage` option (`ClientGatewayStorageArea`). Without it, a memory area that lives as long as the client object is used. Keys sit under `fluxiq.environment.<clientId or environment id>.`, so two clients that share one area never mix their records.

`create-environment-client.ts`:
- **Hello.** The capability now carries `metadata: { answersReconcile: true }` (`CLIENT_GATEWAY_RECONCILE_ANSWER_METADATA_KEY`). Core asks only a session that declares it (`session-answers.ts`). Without it, Core would never have asked this client.
- **`server.execute_action`.** `memory.answered(id)` runs first. It calls `answerRepeat`, which answers in one of four ways:
  - still running: nothing is sent, because the command's own result will answer;
  - the kept result is sent again;
  - a record left without a result is reported as interrupted;
  - a late copy of an id already answered `not_seen` is refused.
  If `answerRepeat` does not answer and the id is among the ids received, the answer is gone. The client then answers `unknown` (`environment_client.answer_not_kept`) and never runs the command. Otherwise the order is `begin` (record written, id marked seen), then `perform`, then send the result, then `settled`, with `release` in a `finally`.
  - A send that fails leaves the record in place. A repeat of that id, or the next `session_ready`, then reports it as unknown.
  - If the record cannot be written, the command still runs and the host hears about it through `onError`. The extension makes the same choice.
- **`server.reconcile_command`** (caught through `handlers.onServerMessage`). It is answered with `client.reconcile_result` from `memory.reconcile`, which returns one of `running`, `landed` (with the kept result), `unknown` or `not_seen`. A read that fails is answered `unknown`.
- **`session_ready`.** The order is flush the queue, then `reportLeftovers()`, then send the view. A command that a stopped client left in flight on the same storage is reported as unknown and never made again.
- **`stop()`** no longer clears anything. FB's `endSession` and `emitStatus` hook are removed.

Domain facts handed in (each file has one export):
- `command/commits.ts`: an action is treated as lasting when it declares `lasting`, and also whenever the environment has a per-call `lastingAct`. That function needs node attributes the record cannot have, so the client takes the safe reading.
- `command/result/interrupted.ts`: status `unknown`, effect `ambiguous`, `payload.status: "interrupted"`. This holds for every interrupted act, lasting or not. The client cannot evaluate a per-call `lastingAct`, so it never claims `unacted` for an act that may have run.
- `command/result/not-seen.ts`: status `failed`, effect `unacted`, for a late copy that is refused.
- `command/result/answer-not-kept.ts`: status `unknown` for a repeat whose answer was let go.

`command-refs.ts` moved to `command/refs.ts`: the structure audit's naming rule refused three `command-*` files. The new `command/` and `command/result/` barrels cover them, and the public exports from `environment-client/index.ts` are unchanged.

## Retention

Retention follows the stores' own rules. Nothing is tied to a session, and no count cap was added:
- **In-flight record:** kept from `begin` until the result is sent or queued (`settled`). It has no limit.
- **Answers kept to send again:** the newest 16. This is `RECENT_RESULTS` in `reconcile/command-reconciliation.ts` and is **pre-existing**. Once an answer drops out of these 16 while its id is still among the ids received, the client answers `unknown` (both a repeat and Core's question) and never re-runs the command. A test covers this.
- **Ids received:** the newest 64. This is `SEEN_LIMIT` in `reconcile/seen-store.ts` and is **pre-existing**. This is the limit where the fail-safe answer was needed. After it lets an id go, the store can no longer tell "never received" from "received and forgotten", and the stock answer would be `not_seen`, which lets Core make the act again.
  - The fix: the client's area wrapper writes one flag (`commandSeenLetGo`) before the seen store removes any id.
  - From then on, `memory.reconcile` turns `not_seen` into `unknown`. Nothing is kept longer than before.
  - The cost: for a client that has received more than 64 commands on one storage, a command that truly never arrived is answered `unknown`, so Core will not resend it. The answer is safe but less precise.
- **Ids answered `not_seen`, refused from then on:** the newest 64. This is `DISOWNED_LIMIT` and is **pre-existing**.
- **The one gap this client cannot close (pre-existing):** an `execute_action` repeat of an id more than 64 received ids old is treated as new and would run. The client cannot tell it apart from a new id without keeping ids longer than the store does, which the brief rules out. Closing it needs a change in `WS/reconcile/`, which I may not touch. For example, the seen store could keep an id as long as Core can still ask about it, that is, for Core's answer window, instead of by count.

## Failing-then-passing tests

The reconciliation tests are in the new `WS/environment-client/tests/reconciliation.test.ts`. Its lane helpers moved to `tests/lane.ts` so the main test file stays under the 400-line advisory.

Before the fix, with FB's code and the first version of these tests: `vitest run src/environment-client` gave **10 failed, 25 passed (35)**. The key failure, from `-t "repeated after"`, was `AssertionError: expected [ [ 'tap', …(2) ], [ 'tap', …(2) ] ] to have a length of 1 but got 2` for both "answers a command id repeated after a reconnect from its first answer, and acts once" and "...after stop and start...". The client performed the repeat a second time. The other failures were the hello metadata, the reconcile answers, the late-copy refusal, running, answer-not-kept, and both interrupted cases.

After the fix: all passing (see checks). I also proved that the `not_seen`-to-`unknown` fail-safe test guards real code. With the conversion temporarily disabled, "answers unknown, never not_seen, once the ids it received no longer reach back far enough" failed (1 failed, 36 passed). After I restored the file it passed.

Tests in `reconciliation.test.ts` (11):
- a repeat after a reconnect is answered from the first answer, and the command runs once;
- a repeat after stop and start is answered the same way;
- the hello declares `answersReconcile`;
- Core's question is answered `landed` for a kept result and `not_seen` for an unheard id, with no act;
- a late copy after `not_seen` is refused;
- `running` is answered while `perform` is still pending;
- after the 16 kept answers roll over, both the question and a repeat are answered `unknown`;
- a failed send is reported `unknown` on the repeat;
- a client on the same storage reports a stopped client's in-flight command and does not act on it;
- past the 64 seen ids, both answers are `unknown`, never `not_seen`;
- while nothing has been let go, an unheard id is still `not_seen`.

## Commands run and observed results

1. `cd CORE/packages/client-gateway-websocket && pnpm.cmd exec vitest run src/environment-client src/environment-test-client src/reconcile` -> `Test Files 8 passed (8)`, `Tests 75 passed (75)`:
   - reconcile: answer 4, record-store 4, seen-store 3, command-reconciliation 16;
   - environment-client: view-check 4, create-environment-client 22, reconciliation 11;
   - environment-test-client: 11.

   This was the final run, after the last edit.
2. `cd CORE && pnpm.cmd --filter @fluxiq/client-gateway-websocket check` -> exit 0, `{"build-cache":"build",...,"reason":"no stamp; stored in the shared store"}` (final run). An earlier run also exited 0 and printed "not stamped, because inputs changed while it ran (packages/contracts)". That was FE editing contracts at the same time.
3. `cd CORE && node scripts/structure-audit.mjs` -> `structure-audit: passed (591 warning(s), 1747 baselined).` Exit 0, and no warning names a file under `environment-client/`. The count matches FB's run. `git status --porcelain -- .structure-baseline.json` printed nothing, so the baseline is unchanged. The browser-imports rule is part of this audit and passed.
   - The first audit run failed: `[naming] ... 3 files share the prefix "command-"`. Fixed by the `command/` folder.
   - It also warned that the directory held 19 files (past the 15-file advisory) and that the test file was 428 lines (past the 400-line advisory). Both are fixed.
4. Web terms: `grep -rniE "\b(page|site|dom|selector|click|browser|tab|scroll|element|xpath)s?\b" WS/environment-client` printed nothing.

## Not verified

- A real end-to-end run against Core's gateway. I did not drive a real FluxIQ instance through Core's reconciler (`fluxiq/src/client-gateway/service/command-reconcile/`). The tests use `FakeSocket` and check the messages against Core's C8 contract types and `session-answers.ts`.
- A host-supplied durable `storage` across a real process restart. The test shares one memory area between two client objects instead.
- Whether Core ever resends the same command id on `execute_action`. The client is safe either way, within the limits above.
- FE's in-flight contracts changes. Check 2 passed while they were landing, but it should be re-run once FE finishes.

## Open questions or contradictions found

1. **Two pre-existing limits in `WS/reconcile/` remain the real boundary:** the 64 seen ids and the 16 kept answers.
   - Past 64 received ids, a repeated `execute_action` cannot be told from a new one.
   - Also past 64, `not_seen` is no longer answered from that storage.
   - Recommendation for a reconcile-owner brief: keep a seen id for as long as Core can still ask about it, a time bound tied to Core's command and answer windows, instead of by count. The extension shares this limit.
2. **Interrupted non-lasting acts are reported `unknown`, not `failed`/`unacted` as the web domain does.** This is on purpose: the client cannot evaluate a per-call `lastingAct` without the nodes' attributes. Core then holds such an act as uncertain and checks before retrying. That is safe and costs a little more. Say if the lead wants `failed`/`unacted` for actions with no `lasting` and no `lastingAct`.
3. **The new `storage` option** is on `EnvironmentClientOptions` (`types.ts`). W7's public API description and any developer docs do not mention it yet. Docs are not mine to edit.
