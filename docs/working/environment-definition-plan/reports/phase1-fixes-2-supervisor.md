Status: Report of the phase 1 sub-supervisor for t1113 fix round 2, 2026-12-01. Not to be committed until the lead decides; contains no exploit steps.

# Phase 1 Fix Round 2: Supervisor Report

## Outcome

Done. All eight of the lead's decisions are built. Each fix started from a test that failed on the code before it. Every re-review probe and its variant now comes out safe. The acceptance sweep is green: suites, guard, parity, downstream fingerprint and reconciliation tests, the three package checks and both structure audits.

The lead asked me to run five files that failed in a loaded run, each alone:
- Four pass alone.
- `source-continuation.test.ts` timed out once under heavy machine load. A same-load comparison against the merge base shows it is not a t1113 regression, and it passes alone in 35.6 s.

## Decisions and what now holds

| # | Decision | Worker | Now |
| --- | --- | --- | --- |
| 1 | X1 | GA (Opus) | An id is kept, on every path (one key each side, a score within or across keys, occurrence order), only while no weighted attribute compared exactly holds a different non-empty value in both views, and no weightless `idFrom` value differs. A contradiction retires the old id and mints a new one. `readsDifferently` applies the same rule to what was shown, hidden attributes included. The brute-force reference has its own independent check, the property tests still match it, and six mutations were all caught. Timings at 3,000 nodes are unchanged. |
| 2 | S5 | GX (Opus) | `wss:`/`https:` are allowed to any host. `ws:`/`http:` are allowed only to 127.0.0.0/8, `[::1]` and exactly `localhost`. Every other scheme is refused (`environment_client.unsupported_url`; plain to a remote host stays `environment_client.insecure_url`). |
| 3a/3b | S6 Core | GS (Sonnet), GD (Opus) | GS built one portable whole-token screen in `@fluxiq/contracts/environment-nodes`: `environmentHeldValues`, `environmentTextHoldsValue`, `environmentValueHoldsValue`, `screenEnvironmentText` and `ENVIRONMENT_TEXT_WITHHELD_SENTENCE`. Boundaries are Unicode-aware, matching is case-insensitive, and numbers compare as numbers. GD routes live, replay, the dispatcher, failure records and `data` strings through `framework/environments/client-text/`. A text holding a held value is replaced whole by the sentence plus the result's code, and the substring `withholding` is gone. |
| 3c | S6 client | GX | The environment client screens its own `message`, `error` and every string in `data` against the secret and hidden values of the screens it captured, before sending. Its doc comments state that a result never names one. |
| 4 | X4 | GX | An interrupted or answer-not-kept act that cannot be lasting is `failed`, retryable, effect `unacted`. A lasting one stays `unknown`, as the web does. |
| 5 | X6 | GX | A new server message, `server.retire_commands`, retires settled command ids. The count limits are gone from the shared stores (no count, no timer). Storage areas gain a `durable` flag. A non-durable client answers `not_seen` only for commands sent on a session it held; otherwise it answers `unknown` with `lasting` when Core names the act. Core settles `unknown` with `lasting: false` as a retryable unacted failure, and holds every other `unknown`. The web shares the stores, so GX changed and tested it in the downstream tree: `chrome.storage.session` is marked durable, retirement is handled, and the domain re-reads the new marker with the web's own committing rule. `server.retire_commands` is left out of traces, so older traces still replay. |
| 6 | X5 | GP (Opus) | One function, `environmentRecordForModel` (`framework/environments/evidence/model-text/`), turns a typed identity record into its shown attributes. The typed record is the closed `{ attributes }` shape recognised by `environmentSavedNode`. Any other record-like or attribute-map-like value, in any wrapping or encoding, is withheld whole. A second, by-value line uses GS's screen. The guard test has the five shapes plus a bare value. |
| 7 | X7 | GD | The saved-Flow dispatcher computes consequences with the live path's `environmentCallConsequences`. It refuses an unknown class (`environment.invalid_lasting`) and needed permission the recorded consequences do not cover (`environment.permission_not_recorded`). Replay passes the approved session and targets, and a re-find that lands elsewhere is refused (`environment.node.changed`). |
| 8 | Nits | GD, GP, GS | Covered by GD:<br>- a release error is thrown with the run's error first (`AggregateError`);<br>- `lastingAct` null or undefined means not lasting;<br>- consequences are recomputed after a re-find (`environment.consequences_changed`);<br>- secret typed text is recorded as a state binding, so replay takes it from run parameters.<br><br>Covered by GP: state from calls outside any run is released when the client session leaves (or when the call settles if there is no single session).<br><br>Covered by GS:<br>- a non-list `secret` is refused by `checkEnvironmentView`, and stripping fails toward hiding;<br>- numeric hidden values match numerically;<br>- the `value` format escapes every control character. |

Docs (GZ, Sonnet) now describe the system as it stands: `CORE/docs/architecture/environments.md`, `docs/fluxnodes/examples/android-environment.md`, `docs/architecture/automation-studio/client-gateway.md`, `packages/client-gateway-websocket/README.md` and downstream `docs/architecture/extension-client.md`.

## Workers

| Worker | Tier | Brief (`briefs/phase1-fixes-2/`) | Outcome |
| --- | --- | --- | --- |
| GS | worker | `gs-text-screen.md` | Done |
| GA | worker-heavy | `ga-identity-contradiction.md` | Done |
| GD | worker-heavy | `gd-dispatch-paths.md` | Done |
| GP | worker-heavy | `gp-typed-records.md` | Done |
| GX | worker-heavy | `gx-reconcile-retirement.md` | Done |
| GZ | worker | `gz-docs.md` (added: round 2 made the docs stale) | Done |
| GT | worker-heavy | `gt-source-continuation.md` (added: the lead's five-file check) | Done (no t1113 cause; no file changed) |

I re-ran every acceptance check myself in the sweep below; worker reports were not taken as proof.

## Integration and checks I did myself

- No source edits this round. Once, to test whether GX's downstream change caused five downstream failures, I temporarily replaced `domain/src/client/interrupted-action/dispatch-reading.ts` with its HEAD version, ran the tests, and restored GX's file (`cmp` identical).
- Process slips I checked:
  - GS used `sed -i`/`mv` once on its own new files;
  - GA wrote `ids/ids.ts` through a Python heredoc;
  - GX appended to one test file with a shell heredoc.

  A byte scan of every changed and untracked file for re-encoded text (cp1252 mojibake) found only one file. It is the screen's test, and the bytes there are deliberate valid UTF-8 (`café`, Cyrillic).

## Commands run and observed results (final sweep)

All of this ran on a fresh build: `--filter <pkg> build` for contracts, client-gateway-websocket, sdk, fluxiq and ui-components, exit 0 each.

- Contracts: `vitest run src/environment-nodes src/client-gateway src/tests` -> 12 files, 77 passed.
- WebSocket client: `vitest run src` -> 37 files, 290 passed.
- fluxiq: `vitest run` over round 1's suites, the new tests, the guard and parity files, `src/client-gateway`, the run-end, attempt-loop, model-projection and domain-instructions folders, and the matcher callers (`output-dispatch`, `native-nodes`, `automation-service/tests/{native-node-runtime,io-bridge,io-policy}`) -> 182 files, 1324 passed.
- `FLUXIQ_BUILD_FORCE=1 pnpm.cmd --filter <pkg> check` -> exit 0 for contracts, client-gateway-websocket and fluxiq. A direct `tsc --noEmit -p .` in fluxiq printed no errors.
- Core `node scripts/structure-audit.mjs` -> "passed (591 warning(s), 1747 baselined)"; baseline diff empty.
- Downstream checks:
  - `pnpm.cmd --filter @fluxiq-web-extension/domain check` -> exit 0.
  - `test-domain.mjs element-fingerprint/tests client/interrupted-action/tests client/reconcile/tests` (label `t1113-r2f`) -> pass 45, fail 0.
  - `test-extension.mjs background/connection` -> pass 410, fail 0.
  - Audit -> "passed (267 warning(s), 579 baselined)".
- Probes (scratchpad only, run with the folder's `vitest.ga-probes.config.mjs` over `probe-fixed`, `rereview` and `rereview2`). Every defect assertion now fails, and the "defect gone" assertions pass:
  - R1 and R1b: refused, no longer sent to the other row.
  - R3: `http://`, `HTTP://`, `ftp://`, lookalike names, userinfo and IPv4-mapped forms are all refused.
  - R4: the fixed sentence replaces the text whole.
  - R5: all seven shapes are false.
  - R6: `null` is not refused.
  - R8: the run's error is no longer hidden.
  - P1 to P5: still safe.
- The lead's five files, each alone:
  - `whole-process.test.ts`: 16 passed.
  - `process-restart.test.ts`: 13 passed.
  - `claim.test.ts`: 17 passed.
  - `claim-restart.test.ts`: 1 passed.
  - `source-continuation.test.ts`: timed out at its 180 s limit twice under full machine load. Other tasks' sweeps had the CPU at 100% on 8 cores, and one zero-call replay took 51 s.
    - GT made scratch copies of the current tree and of the merge base `d6877fdb4` and ran them at the same moment: both passed, 71.0 s and 73.7 s, with the same CPU per replay.
    - The real tree then passed alone in 35.6 s.
    - The only t1113 code it reaches is the run frame in `attempt-loop/run.ts`, which never waits.
    - Each zero-call replay costs 4 to 6 s of CPU on both trees. That cost is in pipeline and FluxNode code t1113 did not touch.

## Not caused by this round, reported for owners

- Downstream, a wider domain run by GX showed 5 failing tests. The same 5 fail with t1113's only domain change reverted (my temporary swap), so they do not come from it. They are:
  - one in `client/tests/structure-detection-wire`: it expects 20 web action types and finds 21. `domain/src/actions/types.ts` last changed 2026-11-28 (ed147b910); the test, 2026-11-10;
  - four in `io/tests/gateway-output-dispatcher*` (playback close; canonical dispatch of reads and the definition column).

  I did not trace whether they also fail on downstream dev: the dev checkout cannot load them against its stale shared Core.
- `pnpm --filter extension check` fails a bundle-entry rule on `packages/contracts/src/dataset-capture-digest.ts`, from t1115's merge (GX).

## Not verified

- No real WebSocket, real process or worker restart, or real Firefox without session storage.
- Recorded consequences on the saved-Flow path never reach the dispatcher; the fallback is what the environment says of the matched target, which fails closed.
- Numbers inside `data` are not screened; only strings are.
- Core's raw recording timeline entry still holds secret typed text; the mapped step parameters withhold it.
- No full suites, Lab, browser or paid runs.

## Open questions for the lead

1. **GP: no type-marker key on saved records.** A marker would change the saved Flow format and exact-shape tests, so the closed `{ attributes }` shape is the typed record. GP's value screen also has two filters of its own: a value needs 3 or more letters or digits, and a value is not held when every word of it is shown elsewhere.
2. **GD.** A hidden value spelled the same as something shown is not held. Machine codes (`error`, `failure.code`) are replaced by the result code alone, so failure records still parse.
3. **GA.**
   - A hidden exact value that disappears on one side keeps the id.
   - Toggling a weighted boolean or number gives a new id.
   - A parent's label change is not covered.
4. **GX: memory that is never released.**
   - Commands left open when Core restarts are never retired, so the client keeps those ids for good.
   - Retirements owed to a client that never returns stay in Core memory.
   - `chrome.storage.session` is cleared when the browser closes, so `not_seen` is possible after that, as before.
   - The web re-runs a repeated id after a worker restart (pre-existing; Core never resends an id).
5. **GP, the binding end.** The evidence binding has no end of its own (`registerEnvironment` discards the store's stop function), so state is released on session leave or call settle only.
6. **The cost of zero-call replay.** Each one costs 4 to 6 s of CPU in pipeline and FluxNode code (t1114's paths), which lets `source-continuation.test.ts` time out under heavy parallel load.
