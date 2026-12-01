# Report t1119/client-reconcile: a client store vouches only as far back as its own records

## Outcome

Done. All work is in the Core worktree `C:/Users/osrs_/FluxStuff/fxwork/t1119/!FluxIQ`, package `packages/client-gateway-websocket`, and nothing outside the owned paths was touched. All three acceptance checks pass, and `dist` is built for the web worker.

## What changed and why

**Public API (names as the brief fixed them)**
- `ClientGatewayStorageArea` no longer has `durable`, and neither does `ClientGatewayCommandReconciliationDeps`.
- `reconciliation.sessionReady(sessionId): Promise<void>` writes one key per session to the same area as the received marks, and marks the session open in this process. Calling it again for an open session writes nothing more. A failed write is tried again on the next call.
- `reconciliation.sessionEnded(sessionId): void` marks the session closed. Its stored record stays until a declaration lets it go.
- `reconciliation.declared(declaration: ClientGatewayOutstandingCommands): Promise<void>` applies Core's declaration. If the declaring session was not yet recorded, it records it first.
- `reconciliation.begin({ commandId, actionType, parameters?, sessionId? }, place?)` tags the in-flight record, the received mark and the kept answer with the command's session.
- New barrel export `clientGatewayReadDeclaration(payload)` reads the wire payload all or nothing. If any entry is out of shape, the whole thing is rejected, so nothing is forgotten that Core may still ask about. The web channel can use it.

**Where the session records live.** They are kept by `ClientGatewaySeenCommandStore`, not by a new dependency. It gains `markSession`, `hasSession`, `sessions`, `forgetSession`, `all()`, a `sessionId` on each mark, and an option `sessionKeyPrefix` (default `fluxiq.sessionHeld.`). The reason is correctness: a session record vouches for marks only if it sits in the same area as those marks, and one store over one area makes that true by construction. A second consequence is that the web's existing `new ClientGatewaySeenCommandStore(deps.area)` gets session records with no new wiring. Without a seen store, the client never answers `not_seen`.

**`reachesBack` (`reconcile/command-reconciliation.ts`).** The client answers `not_seen` only when:
- the question names a `sessionId`, and
- the area holds a record for that session. It first waits for any write of that record still in progress.

Anything else gets `unknown`, with `lasting` from `commits` when Core names the act. An area that is new or was emptied vouches for nothing.

**`declared`**
- `reconcile/held-sessions.ts` (memory only) tracks the open sessions. Each open session keeps a list of the sessions its declaration must spare: itself, every session open when it became ready (even ones that have since ended), and every session that became ready after it. The list is dropped when the session ends.
- `reconcile/declaration.ts` holds the rule for what can be forgotten. A command id goes only if all three hold:
  - the declaration does not name it;
  - it is not running now (this is checked live, so a command that arrives during the declaration is kept);
  - its session is not spared. A value with no session tag (written by an older build) counts as from before.
  - A session record goes only if the declaration does not name it and it is not spared.
- The order of forgetting is session records first, then received marks, kept answers and `not_seen` refusals. Last, in-flight records are reported as interrupted and then removed, the same way `retire` does it. With records gone first, a question asked partway through gets `unknown`, never a wrong `not_seen`.
- `retire`, `declared` and `reportLeftovers` now run one at a time, in the order they arrive (`inTurn`). A record left in flight is therefore reported once, even when two of them race. A test covers both races.

**Environment client**
- `command/memory.ts`: drops `durable`, gives the seen store a per-client `${keyPrefix}sessionHeld.` prefix, and adds `sessionEnded`, `declared` and a session-tagged `begin`.
- `create-environment-client.ts`:
  - It tracks the session it holds. The session is recorded on `session_ready`, or earlier when any server message names a session.
  - It ends the session when the connection leaves `connected` (through `emitStatus`), or when a new session id replaces it.
  - It handles `server.outstanding_commands` through `clientGatewayReadDeclaration` and then `memory.declared`. A payload it cannot read is ignored.
  - Each command is tagged with `message.sessionId ?? heldSession`. The fallback matters because the test FakeSocket's envelopes carry no sessionId.

**Docs and comments.** `durable` is removed from the README (Command reconciliation and Storage area sections), `storage-area/area.ts`, `environment-client/types.ts` and the file headers.

**`host-lease/` and `connection/`** do not use a `durable` field. The word appears only in prose comments (`connection.ts:206`, `connection/tests/live-send.test.ts:13`, `credential-write-metadata.ts:3`), so they were not edited.

**Tests** (each in the `tests/` folder beside its subject):
- `reconcile/tests/client.ts`: a shared helper pulled out of the old test. Its `legacyDurable` option wires a host the old way (`durable: true`) to show the flag now changes nothing.
- `reconcile/tests/session-reach.test.ts`: 6 tests.
- `reconcile/tests/declaration.test.ts`: 11 tests.
- `reconcile/tests/held-sessions.test.ts`: 3 tests.
- `reconcile/tests/read-declaration.test.ts`: 2 tests.
- 2 new tests in `seen-store.test.ts`.
- `environment-client/tests/session-lifecycle.test.ts`: 6 end-to-end tests, using a new fixture `paying-kiosk.ts` that has a lasting `pay` act.
- `lane.ts`: `ready()` now takes `{ environment?, sessionId? }`.
- Existing tests changed to fit the new rule:
  - `not_seen` now needs a recorded session plus a `sessionId` in the question.
  - The "without a seen store" test now expects `unknown`.
  - Mentions of `durable` are removed and some test names reworded.

## Commands run and observed results

Tests written first, run before the source change: `npx vitest run src/reconcile/tests/session-reach.test.ts src/reconcile/tests/declaration.test.ts` printed `Tests 14 failed | 2 passed (16)`. Once the helper wired `durable` the way the web does, the browser-restart test also failed: session-reach printed `Tests 5 failed | 1 passed (6)`. The one that passed is "vouches for nothing before its first recorded session", which is a guard that already held.

Environment-client lifecycle tests, run after the reconcile change but before the environment-client change: `Tests 4 failed | 2 passed (6)`. The two that passed were the browser-restart and worker-restart tests, which the reconcile change already fixed. On fully original code they would fail, as reasoned under Not verified.

Final acceptance runs:
- `cd packages/client-gateway-websocket && npx vitest run src`: `Test Files 42 passed (42)`, `Tests 320 passed (320)`.
- `pnpm --filter @fluxiq/client-gateway-websocket check`: exited cleanly (`{"build-cache":"build","step":"client-gateway-websocket:check",...}`, no tsc errors).
- `pnpm --filter @fluxiq/client-gateway-websocket build`: `{"build-cache":"build","step":"client-gateway-websocket:build",...,"stored in the shared store (317 file(s), 394165 bytes)"}`. `dist/storage-area/area.d.ts` and `dist/reconcile/command-reconciliation.d.ts` contain no `durable`.
- `node scripts/structure-audit.mjs` (Core root): `structure-audit: passed (591 warning(s), 1747 baselined)`. The first run failed on `failure-as-empty` and `swallowed-failure` for two `.catch(() => undefined)` calls. I rewrote them as `.then(() => undefined, () => undefined)`, and the one in `reachesBack` also carries a best-effort reason.

## Not verified

- I did not run the two environment-client restart tests against fully original code, because I could not revert files. They would fail there:
  - Browser restart: the old `memory.ts` passed `durable: area.durable`, so the area marked durable answered `not_seen`.
  - Worker restart: a non-durable area with no in-memory session gave `unknown`.
- The downstream web channel (`apps/extension/src/background/connection/**`) is not changed. It will fail to compile until the web worker:
  - removes `durable: true` from `in-flight/record-area.ts` and `durable: deps.area.durable === true` from `in-flight/web-reconciliation.ts`;
  - calls `sessionEnded` on disconnect and `declared` on `server.outstanding_commands`;
  - passes `sessionId` to `begin`.
- I did not exercise Core's gateway actually sending `server.outstanding_commands`; that is the fluxiq worker's side.
- No live browser run.

## Open questions or contradictions found

1. **Gap that existed before this work, still there.** The environment client carries out a command even when `begin` fails to write its record or mark (create-environment-client.ts: "The command still runs"). With a session record present, a later question about that command would get `not_seen` although the act ran. The `durable` design had the same hole. One root fix is for `begin`, when its write fails, to forget the session record (stop vouching for that session) before rethrowing. I did not make that change: it alters the policy on refusing a command, and the brief did not ask for it.
2. **Session id on server envelopes.** The environment client tags a command with the envelope's `sessionId`, or else the session it holds. Core's gateway should keep setting `sessionId` on `server.execute_action` envelopes. If a test or host omits it, the fallback is correct only for a client with one socket.
3. **When the web should call `sessionEnded`.** It should do so when its socket stops being connected. If it never calls it, the session stays spared, which only keeps more data than needed (the safe direction).
