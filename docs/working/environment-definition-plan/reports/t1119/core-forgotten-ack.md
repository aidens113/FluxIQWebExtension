# Report t1119/core-forgotten-ack

## Outcome

Done. Core now keeps a closed command's late-result record only while a result may still come back for it, and reads the new `client.commands_forgotten` acknowledgement. Both faults are fixed, and the first is reproduced by a test that failed before the change:
- A late result sent on a live session is now filed even after the command's first session was dropped by the registry.
- Commands Core gave up on no longer pile up for as long as a session lives: the client's acknowledgement drops them.

## What changed and why (Core worktree `C:/Users/osrs_/FluxStuff/fxwork/t1119/!FluxIQ`)

- `packages/fluxiq/src/client-gateway/service/command-history.ts`
  - **Constructor.** The constructor is now `(now, { clientKnown? })`, defaulting to "known". The `sessionKnown` delete in `closed()` is gone (rule 4).
  - **`closed()`.** Drops a `settled` command at once (rule 1). It also drops a command whose client has no session left.
  - **Retirements.** `retiring(commandId)` marks a closed command whose retirement is being sent. It replaces `told()`.
  - **Declarations.** `declared(clientId, sessionId)` marks every command of that client closed so far as covered by that declaration's session, held in a `coveredBy` set. It runs as the declaration is built, in the same turn, so a command that closes later is not covered (rule 3).
  - **`forgotten(clientId, ack)`.** If any id names another client's command, it changes nothing and returns false. Otherwise it drops each retired-marked id in `retired`, or each command covered by `declarationSessionId`, except the ids listed in `reporting` (rule 2). Unknown ids are passed over. An open command, or a closed one that was never retired, is kept.
  - **`sessionGone`.** Removes the gone session from `coveredBy`, then drops closed commands whose client has no session left.
  - **`intake`.** Drops a closed command as its late result is taken, so each command gets one result.
- `service/command-reconcile/forgotten-reading.ts` (new) reads the payload all or nothing: `readClientGatewayCommandsForgotten(payload, senderSessionId)`. It requires `reporting` and exactly one of `retired` or `declarationSessionId`. All ids must be non-empty strings, and `declarationSessionId` must equal the sender's session. It returns fresh lists and drops extra fields. Exported from the barrel.
- `service/command-reconcile/retirement.ts`: the `told` dependency (called after the send) is now `retiring` (called before the send). An acknowledgement therefore cannot arrive before Core has marked what it acknowledges. A send that fails is never acknowledged. The header comment is updated.
- `service/command-reconcile/declaration.ts`: the `told` dependency is now `declaring`. It is called after the answers-reconcile check and before the send.
- `service/commands.ts`
  - Wires the history with `clientKnown: sessions.hasClient`, and wires the `retiring` and `declaring` callbacks.
  - Adds `forgotten(senderSessionId, payload)`, which reads the payload and then applies it to the sender's client.
- `service/sessions.ts`: adds `hasClient(clientId)`. It checks for any session of the client, live or ended, without pruning, so it is safe inside `onGone`; using `list()` there would re-enter the pruning. The `onGone` comment now says it runs after the session has left the map.
- `service/inbound.ts`: routes `client.commands_forgotten`, but only from a ready session. The disposition is `commands_forgotten`, or `commands_forgotten_refused` plus an audit entry `command.forgotten_refused`.
- `service/trace-tap/tap.ts`: adds `UNTRACED_INBOUND = {"client.commands_forgotten"}`. `inboundText` and `inboundMessage` return `undefined` for it, so it is never recorded, the same as `server.retire_commands`.
- Tests
  - `service/tests/command-history.test.ts`: the old told/declared/session-keyed tests are replaced by the six cases the brief asked for, plus a no-drop case and a foreign-id case.
  - `service/command-reconcile/tests/forgotten-reading.test.ts` (new).
  - `tests/commands-forgotten.test.ts` (new, gateway level, using a manual answer-timer source).
  - `tests/late-action-result.test.ts`: the repeated-answer case now expects the repeat refused, with no late result and no `command.late_result` audit. Its header comment is updated.
  - `tests/trace-tap.test.ts`: the bookkeeping test now also sends both acknowledgement shapes, through `receive` and `receiveRaw`, and asserts they are not recorded.
  - `packages/contracts/src/tests/client-gateway.test.ts`: a type test for `client.commands_forgotten` and its payload.
- `docs/architecture/automation-studio/client-gateway.md`, in the "Interrupted and late action results" section:
  - the acknowledgement message and how Core reads it;
  - the new lifetime rules, replacing the session-keyed text.

## Commands run and observed results

- **Before the change.** `npx vitest run` on the five changed or new test files gave "Test Files 5 failed (5) / Tests 13 failed | 26 passed (39)".
  - The new reader file failed to import.
  - The dropped-first-session test failed with "expected [] to deeply equal [ ObjectContaining{…} ]": the bug, reproduced.
  - The gateway test "is dropped once its client has no session left" passed on the old code too. Old code already dropped records when the command's own session went, and that never comes later than "no session of the client left". It guards the new behaviour; it was not a regression test.
- **After the change**, same five files: "Test Files 5 passed (5) / Tests 42 passed (42)".
- `cd packages/fluxiq && npx vitest run src/client-gateway src/framework/environments`: "Test Files 114 passed (114) / Tests 833 passed (833)". This run was before a final small refactor that moved one inline lambda into the private `foreign()` method. Second run after the refactor: see the return contract.
- `cd packages/contracts && npx vitest run`: "Test Files 150 passed (150) / Tests 1307 passed (1307)". The contracts gateway test alone, after adding the type test: "20 passed".
- `pnpm --filter fluxiq check` (after the final edit): exit 0, `{"build-cache":"build","step":"fluxiq:check",...,"ms":454188}`, no diagnostics.
- `pnpm --filter @fluxiq/contracts check`: exit 0.
- `node scripts/structure-audit.mjs`: the first run failed on `statement-packing` in `command-history.ts` line 174. I fixed it by extracting `foreign()`. Rerun: "structure-audit: passed (592 warning(s), 1747 baselined)".
- `node scripts/structure-audit.mjs --rule docs-links`: "structure-audit: passed (0 warning(s), 0 baselined)".

## Not verified

- No end-to-end run against the real client. The client half that sends the acknowledgement is the other worker's, in `packages/client-gateway-websocket`, and I did not exercise it.
- Durable commands: their late results go through the command ledger's own settle (`durable.settle`), not through this history, so the drop rules apply to the durable path only through `closeCommand`.

## Open questions or contradictions found

- **Trace replay of an excluded acknowledgement.** Leaving `client.commands_forgotten` out of traces (rule 6) means a replay does not apply it. A later late result for a command the client acknowledged without naming would be `unknown_command` live but `late` on replay. A client that follows the contract never sends such a result, so traces stay consistent for honest clients. A client that breaks the contract would make replay disagree with the live run. The lead may want to accept this or trace the acknowledgement instead.
- **Retirement mark when the send fails.** The mark is made before the send, so if the send fails the mark stays. Only a client that acknowledges a retirement it never received could use it. The next declaration covers that command anyway.
- **Pre-existing changes in my files.** `docs/architecture/automation-studio/client-gateway.md` already showed as modified in the worktree, and so did `docs/architecture/environments.md` and the contracts message files, which I did not touch. My edits in `client-gateway.md` are limited to the two paragraphs in "Interrupted and late action results".
