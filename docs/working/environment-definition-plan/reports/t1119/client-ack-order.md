# t1119/client-ack-order: an acknowledgement never overtakes a queued result

## Outcome

Done. All edits are in the Core worktree `C:/Users/osrs_/FluxStuff/fxwork/t1119/!FluxIQ` (branch `task/t1119-reconcile-lifecycle`). No git commands that change anything were run.

## What changed and why

**Root fix: an ordered send on the connection** (`packages/client-gateway-websocket/src/connection/connection.ts`)
- New `sendAfterQueued(type, payload)`. It always puts the message in the outbox, bound like any other queued message. When a ready socket is up it then flushes. So the message goes out after everything queued before it, and never overtakes a flush that is already running.
- `flushQueue()` now runs one flush at a time. A flush asked for while another is running waits for it, whether that one failed or not, then sends whatever was queued since. The old body is now the private `flushOnce()`.
- The queueing half of `send` moved into a private `enqueue()`, which both sends share. Plain `send` behaves exactly as before.
- When the ordered send's flush fails, the call rejects and the message stays queued behind what was queued before it.

**Environment client** (`src/environment-client/create-environment-client.ts`): `acknowledge` now sends `client.commands_forgotten` through `connection.sendAfterQueued`.

**Defence in the reconciliation** (`src/reconcile/command-reconciliation.ts`). This uses only the existing `queuedResult` dependency.
- `retire`: before each id is retired, the code asks whether the outbox holds a result for it. `reporting` lists a retired id that is still running or that had a queued result.
- `declared` / `forgetUndeclared`: before forgetting anything, each id is checked with `queuedResult`. That covers kept answers, `not_seen` refusals, received marks, and records about to be reported as interrupted. The method returns the set of ids found queued. `reporting` is the running ids plus that set, with duplicates removed.
- Records are checked before their interrupted result is sent. So, as the contract says, a record left in flight that is reported before the acknowledgement is not listed in `reporting` on that account.
- For kept answers and `not_seen` refusals, the `queuedResult` checks run first. The deletion pass still runs in one go with no waits inside, as it did before, so an answer kept in the meantime is judged as it stands when the pass runs.

**Contract wording** (`packages/contracts/src/client-gateway/reconcile/forgotten.ts`, comment only): `reporting` is now described as "a command still running here, or one whose result is still queued here, not sent yet". The shape is unchanged.

**Docs**
- `packages/client-gateway-websocket/README.md` now describes `sendAfterQueued`, the one-at-a-time flushes, and the new `reporting` rules for retirement and declaration. It also says hosts should send the acknowledgement with the ordered send.
- `docs/architecture/environments.md` (Acknowledgement bullet): `reporting` also lists a command whose result is still in the offline queue, and the client sends the acknowledgement after everything it queued before.

**Tests** (neutral wording)
- `src/reconcile/tests/session-bounds.test.ts`, two new tests:
  - A result is queued and its command settled. Core then declares on a new session without naming it. The acknowledgement lists it in `reporting`, and so does a later retirement of it.
  - A retired command whose result is still queued is listed in `reporting`.
- `src/connection/tests/ordered-send.test.ts` (new file), four tests:
  - The ordered send reaches the socket after a queued result while a held flush of it is running.
  - With no ready session it only queues, and goes out in order once a session is ready.
  - When its flush fails it rejects and stays queued behind what was queued before it.
  - Flushes run one at a time.
- `src/environment-client/tests/record-first.test.ts`, one new test:
  - A result is queued while the socket is down. The new session's first flush cannot send it, so it is still queued when Core declares.
  - The acknowledgement then goes out after the result and lists the command.
- `src/connection/tests/fake-socket.ts`: added `refusedTypes`, so a socket can refuse one message type.

## Commands run and observed results

- **Tests fail on today's code.** I copied my three source files aside, restored the three HEAD versions with `git show HEAD:<path> > <path>`, ran the new tests, then put my files back (`git diff --stat` confirmed). Result: `Tests 6 failed | 18 passed (24)`.
  - `ordered-send` ×3: `TypeError: h.connection.sendAfterQueued is not a function`.
  - `record-first` (environment client): `expected [ 'client.commands_forgotten' ] to deeply equal [ 'client.action_result', …(1) ]`. The acknowledgement went out live and the result stayed queued.
  - `session-bounds` ×2: `"reporting": Array []` where `["cmd-press"]` was expected.
  - The fourth ordered-send test (one flush at a time) passes on old code too. The outbox's own queue already kept the sends in order there, so it is a regression guard, not a red test.
- `cd packages/client-gateway-websocket && npx vitest run src` -> `Test Files 46 passed (46)`, `Tests 353 passed (353)`. Run twice, with the same result before and after the doc edits.
- `pnpm --filter @fluxiq/contracts build` -> finished, build-cache `"step":"contracts:build"`, `"ms":107641`, no errors.
- `pnpm --filter @fluxiq/client-gateway-websocket check` -> finished, `"step":"client-gateway-websocket:check"`, no type errors printed.
- `pnpm --filter @fluxiq/client-gateway-websocket build` -> finished, `"step":"client-gateway-websocket:build"`, stored 333 files. The dist is ready for the web worker.
- `node scripts/structure-audit.mjs` -> `structure-audit: 1 violation(s) across 1 rule(s).` The only FAIL is `[statement-packing] packages/fluxiq/src/client-gateway/service/tests/command-history.test.ts` line 138. That file belongs to the other worker, not to this brief. My files have advisory warnings only:
  - `connection.ts`: 36 methods, past the 25-method advisory but under the hard limit of 40. 502 lines, past the 400 advisory but under the hard limit of 800.
  - `command-reconciliation.ts`: 436 lines. It was already 412, past the advisory.

## Not verified

- No live browser or extension run. The web extension's own connection users (the extension host) still send `client.commands_forgotten` through plain `send` wherever they wire `acknowledge`. This brief covered only Core's environment client. If the extension wires `acknowledge` itself, it needs the same switch to `sendAfterQueued`. I did not check that, because it is outside the owned paths.
- I did not run Core's full vitest or `pnpm check` (narrow checks only, per policy).

## Open questions or contradictions found

- **An acknowledgement can arrive on a later session.** Like any queued message, the ordered acknowledgement is tied to the lineage, project and recording it was queued under. If the socket drops between queueing and flushing, it is delivered on the next session. A declaration acknowledgement carries `declarationSessionId` for the old session. Core's reader (`forgotten-reading.ts`) ignores a declaration acknowledgement whose session differs from the sender's session. So Core keeps those commands until a later acknowledgement or the session-gone cleanup. That fails safe (nothing is dropped early). This could already happen before the change, because plain `send` queued while the socket was down.
- **The defence only reaches ids the client still knows about.** It cannot cover a queued result for a command it no longer holds: no kept answer, mark or record, for example after a restart with no seen store. The ordered send is what covers that case.
- **Naming an id whose result has already arrived is safe.** With the ordered send, a queued result reaches Core before the acknowledgement that lists it. Core's `intake` drops the command when the late result arrives, and `forgotten` then skips over the id it no longer holds. I read `packages/fluxiq/src/client-gateway/service/command-history.ts` to confirm this and did not edit it.
