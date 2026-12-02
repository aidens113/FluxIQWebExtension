# t1119 adversarial review: command reconciliation across restarts

Reviewed: Core `fxwork/t1119/!FluxIQ` at 0059c8458 and downstream `fxwork/t1119/!FluxIQWebExtension` at 1f197a206, both on `task/t1119-reconcile-lifecycle`, diffed against `dev` (`git diff dev...HEAD`). `git status --short` printed nothing in either tree, so there is no uncommitted work. No file in either tree was changed.

Probes: `C:/Users/osrs_/AppData/Local/Temp/claude/bc302d3e1bd85154/43a5d5e1-fd52-4040-88b3-9ccf6139a0ca/scratchpad/t1119probe/` (`client.probe.ts`, `history.probe.ts`, `vitest.probe.config.ts`), run with `packages/fluxiq/node_modules/.bin/vitest run --config <that folder>/vitest.probe.config.ts`. Result: 2 files, 8 tests passed. Each test asserts the defect, so a pass means the defect reproduced.

## Outcome

There are no blockers. I found four should-fix defects and three nits. Two of the should-fix defects break guarantee 5 on the client. In each, a command was carried out with no record, yet the session it ran on is still recorded after a service-worker restart. That restarted worker then answers `not_seen` for a lasting act. Both need a failed storage write first, so they are rare, but each leads to the act being made twice. The other two should-fix defects are in Core's command history. One loses a late result the client really sent. The other keeps closed commands for as long as a session lives, with no bound.

## Findings

### F1 (should-fix): stopping vouching is held only in memory, and its storage half can be overtaken or fail
- **Breaks:** guarantee 5, which leads to guarantee 3 being broken (a lasting act made twice).
- **Where:** `packages/client-gateway-websocket/src/reconcile/command-reconciliation.ts`: `begin` catch (line 135), `stopVouching` (lines 371-377), `sessionReady` write (lines 178-190), and `unvouched`, which lives only in memory (line 106).
- **Sequence F1a (slow write):**
  1. The first message on S1 starts `markSession(S1)` (W1), and the storage area is slow to finish it.
  2. Command C (a press) arrives on S1. `begin` calls `store.write`, which throws (for example, over quota).
  3. `stopVouching(S1)` adds S1 to `unvouched` and calls `forgetSession(S1)`. That removal lands before W1.
  4. W1 lands, so the S1 record is now in storage.
  5. The host still carries C out, as `create-environment-client.ts` `run()` and the extension's `begin(...).catch(inFlightRecordFailed)` both do.
  6. The worker restarts before any result lands.
  7. Core times out on C and asks on the new session with `sessionId: S1`.
  8. The worker answers `not_seen`.
- **Sequence F1b (failed removal):** the same as F1a, except that the `remove` behind `forgetSession` also fails while the area is unavailable. The `.catch` at line 373 swallows the failure. After a restart the S1 record is still there and C has no mark.
- **Probe output:**
  ```
  P1a in-process answer: {"commandId":"cmd-C","state":"unknown","lasting":true}
  P1a stored keys: ["fluxiq.sessionHeld.S1"]
  P1a restarted answer: {"commandId":"cmd-C","state":"not_seen"}
  P1b in-process answer: {"commandId":"cmd-C","state":"unknown","lasting":true}
  P1b restarted answer: {"commandId":"cmd-C","state":"not_seen"}
  ```
- **Limits:**
  - F1a needs a storage area that does not apply writes in the order they were issued. I did not check chrome.storage's ordering. A host-supplied area (a file, IndexedDB, or a remote store) gives no ordering promise.
  - F1b needs both `set` and `remove` to fail for a while, then storage to come back before the restart.
- **Suggested fix:**
  - In `stopVouching`, wait for any pending `recording.get(sessionId)` to settle before calling `forgetSession`.
  - If the session record cannot be shown to be gone, do not carry out a committing act.

### F2 (should-fix): the extension tags a command with the session it holds when `begin` runs, not the session the command came on
- **Breaks:** the brief's item "the web tagging a command with the session it holds now". Combined with F1's failed write, it breaks guarantee 5 and then guarantee 3.
- **Where:** `apps/extension/src/background/connection/server-command-channel.ts` line 356 passes `sessionId: this.heldSession`. That value is read after the `await answerRepeat(...)` at line 337 and the `await leaseRefusal(...)` at line 341, which are storage reads. `holdSession` (in `handleMessage`) changes `heldSession` whenever a message names a new session. The environment client gets this right: `create-environment-client.ts` line 251 uses `message.sessionId ?? heldSession`.
- **Sequence:**
  1. Command C (a press) arrives on S1. `answerRepeat` and `verdict` are slow to read storage.
  2. During those reads S1's socket closes, S2 becomes ready, and S2's first message runs `holdSession(S2)`.
  3. `begin` tags C with S2 and its record write fails. `stopVouching(S2)` runs, so S1 stays vouched.
  4. C runs.
  5. The worker restarts before C's result is kept, sent or queued.
  6. Core asks about C with `sessionId: S1` and hears `not_seen`.
- **Probe output** (reconciliation level, as the channel drives it):
  ```
  P2 restarted, asked about S1: {"commandId":"cmd-C","state":"not_seen"}
  P2 control (tagged S1, same failure): {"commandId":"cmd-C","state":"unknown","lasting":true}
  ```
- **Limits:** the reconnect has to finish inside the gap between receiving C and calling `begin`. A close alone sets `heldSession` to undefined, and a failed `begin` then takes `stopVouchingForAny`, which is safe. When no write fails, I found no harm from the wrong tag: a declaration names C by its id whatever session C is tagged with.
- **Suggested fix:** pass the envelope's `sessionId` with the command from `connection.ts` into `handleCommand`, as the environment client does.

### F3 (should-fix): a late result is lost when the command's first session was pruned while the command was still open
- **Breaks:** "lose an act it carried out". The client's real result for an act it carried out never reaches the run's evidence. It also contradicts the history's own comment: "one Core gave up on (timed out, uncertain, closed) is kept until the session it was told on is gone for good".
- **Where:** `packages/fluxiq/src/client-gateway/service/command-history.ts` line 163. `closed()` deletes the command at once when `!sessionKnown(sent.sessionId)`, even though the client is on a live session.
- **Sequence:**
  1. Command C is open on S1.
  2. S1 ends and is pruned. The default is 1,000 ended sessions with no age limit, so on a busy server this can happen while C is still open. A self-hoster can also set `maxAgeMs`.
  3. Core asks on S2, hears `running` twice, and closes C as `timed_out`. The history entry is deleted, so `told(C, S2)` finds nothing.
  4. The client finishes C and sends its result on S2.
  5. `settleLate` gets `unknown_command`.
- **Probe output:**
  ```
  P3 intake of the client's real result on S2: {"kind":"unknown_command"}
  P3 control: late
  ```
- **Suggested fix:** when a command closes after its session is gone, keep it until its client is told on a live session, then until that session is gone. In other words, apply the `toldOn` rule rather than deleting the command at close.

### F4 (should-fix): closed commands have no bound for as long as their session lives
- **Breaks:** "keep something forever", at the scale of one session's lifetime. This is a regression from `LIMIT = 512`.
- **Where:**
  - `command-history.ts`: `closed()` (lines 158-164) and `sessionGone` (line 151).
  - `commands.ts` `closeCommand` retires a command only when `open.answersReconcile`.
- **What happens:**
  - A closed command whose client does not answer reconcile questions (an older build, or an SDK without the metadata) is never told. It is dropped only when its session is pruned.
  - A reconciling client's `timed_out` or `uncertain` commands are told on S and kept until S is pruned.
  - A long-lived session therefore keeps every such command.
- **Probe output:** `P4 entries kept after 20000 closed commands on one live session: 20000`
- **Suggested fix:** bound the late-result record by age or count per session. Its loss means only that late evidence is unknown, never a wrong answer. Only the route has to be unbounded, and the route is already tied to the command being open.

### N1 (nit): the environment client takes a declaration's payload `sessionId` as the session it holds
- **Breaks:** guarantee 2 ("never anything received on a session it still holds open"), but only when a server sends a payload `sessionId` that differs from the envelope's.
- **Where:** `create-environment-client.ts` line 103, `holdSession(declaration.sessionId)`. It ends the session the envelope named, so that session leaves the spared set. If the declaration names any command on the ended session, that session's record is kept while its other marks and kept results are forgotten.
- **Probe output:** `P5 answer for a command that ran on S2: {"commandId":"cmd-C","state":"not_seen"}`
- **Why only a nit:** Core always sends matching ids, and a hostile server can already make the client forget anything with `retire_commands`. The extension does not have this problem, because its `declared()` reaches `sessionReady` without ending the held session.
- **Suggested fix:** ignore a declaration whose payload `sessionId` differs from the envelope's.

### N2 (nit): against a Core with no declarations, the client keeps one session record per reconnect
- **Where:** `seen-store.ts` `markSession`.
- **What happens:** against an older Core that never sends `server.outstanding_commands`, `fluxiq.sessionHeld.*` gains one key per reconnect for the life of the browser session (or of the host area). The records are small, and the marks already grew without limit before this change.

### N3 (nit): the wrong error for an API key with `allowUnencryptedConnection: true`
- **Where:** `server-url.ts` lines 41-44.
- **What happens:** the refusal says a plain address "may only name this machine". It never says the opt-in is ignored for API keys. Because `credential-token.ts` refuses API keys anyway, nothing leaks.

### Outside the diff, for the record
- **`retiring` is never cleared when a retired command does not settle.** `release()` leaves `retiring` alone. This predates t1119.
- **The declaration now reveals another installation's command and session ids.** Core declares by `clientId`, and "a client id is whatever a client says". Two installations claiming one `clientId` (approved by different people, so `endEarlierTrust` leaves both trusted) each get declarations naming the other's open commands and session ids. `history.declared` also counts the other's closed commands as told on the wrong session. This is new in t1119, but it only reveals ids. Retirements and reconcile questions already went to "a ready session of the same client" before this change.

## Checked and found sound

- **Guarantee 1:**
  - `reachesBack` reads the session record from the same area as the marks.
  - An emptied or new area, or the memory area after a restart, answers `unknown` with `lasting` from the question.
  - Core mints a new session id for every socket (`sessions.create`; resume does not reuse ids), so a wiped area can never match an earlier session.
  - Stores written by an older build have no session records, so they vouch for nothing.
- **Guarantee 2, Core side:**
  - `requireReady` runs the ready gate, and so do `passReadyGate` in the retirement and the reconciler.
  - `transport.send` calls `socket.send` before its first await, so the declaration's bytes go out before the command that triggered the gate.
  - The resume path disconnects older ready sessions of the trusted client before `attachTrustedClient`, so no command reaches the old session after the snapshot.
  - Scoped sessions are skipped.
  - A declaration that fails to send leaves the client keeping everything.
- **Guarantee 2, client side:**
  - The spared set covers the declaring session, the sessions open when it became ready, and the sessions ready since.
  - Running commands are always kept.
  - Every named command keeps its session's record.
  - A payload with any malformed entry is ignored as a whole (`read-declaration.ts`).
  - `inTurn` runs retirements, declarations and `reportLeftovers` one at a time. Both retirements and declarations only forget, so their order cannot undo either.
  - A question about an id the declaration names cannot see it forgotten.
- **Guarantee 3:**
  - `clientGatewayReconciledResult` retries only on `not_seen` and on `unknown` with `lasting: false`.
  - Durable ids are deterministic, but the ledger never sends one twice (`sendAllowed: !replayed && pending`).
  - Live ids are random.
  - A reconcile answer that arrives after the command closed is ignored. Live commands check that `pending` is still the same entry, and the durable path checks `entry.phase`.
  - The second `ask` after `running` can draw `not_seen` for a command that was just retired. It only adds a harmless `disowned` entry.
- **Guarantee 4:** `route()` answers only while a command is open, with no count limit, and open entries are never deleted. `askable` is the one gate for live and durable questions alike, and the declaration names exactly what it admits.
- **Core restart:**
  - With commands open, the restarted Core has an empty `open`, so the declaration names nothing.
  - The client forgets everything except running commands, and reports leftover records as interrupted.
  - The restarted Core never asks about, or re-sends, a command from before the restart.
  - A command retired but never sent is left out of the next declaration.
- **A client that never returns:** Core keeps nothing extra beyond history bounded by session retention (apart from F4).
- **Reconnect races:** `FluxIQClientGatewayConnection` closes the previous socket before it opens the next. A superseded record's `onServerMessage` is dropped, so the client gets no command on a session it has ended.
- **Hostile declaration payloads:** they give a server no power it lacked, since `retire_commands` can already make the client forget anything. Prefixes cannot collide: a session id always lands under `sessionHeld.`.
- **`allowUnencryptedConnection`:**
  - It is off by default.
  - For `api-key` it is refused here, and `credential-token.ts` throws anyway.
  - For `paired-client`, `panel-session` and no credential, a plain address to another machine is allowed only when the caller opts in, as documented.
  - Other schemes are refused whether opted in or not.

## Commands run and observed results

- `git -C <tree> status --short` printed nothing in either tree.
- `git -C <tree> diff --stat dev...HEAD`:
  - Core: 44 files, +1741/-316.
  - Downstream: 14 files, +574/-47.
- Probe run: `vitest run --config .../t1119probe/vitest.probe.config.ts` gave 2 files and 8 tests passed (output quoted above).
- `client-gateway-websocket` tests: `vitest run src/reconcile src/environment-client/tests/{session-lifecycle,reconciliation,server-url}.test.ts` gave 11 files and 90 tests passed.
- `fluxiq` tests: `vitest run src/client-gateway/tests/command-retirement.test.ts src/client-gateway/service/tests/command-history.test.ts src/client-gateway/tests/trace-tap.test.ts` gave 3 files and 31 tests passed.

## Not verified

- **Real browser behaviour:** whether chrome.storage.session applies writes in the order they are issued (this decides whether F1a can happen in the extension), and the extension's real reconnect timing (the F2 window).
- **Downstream tests:** the extension's node:test suites (`reconcile-request.test.ts`, `web-reconciliation.test.ts`) were not run, since they need a build.
- **Full suites:** none were run.
- **The pairing path:** I did not prove that every way a session becomes ready emits `session.ready` or reaches `requireReady`. A session that does neither just never gets a declaration, which is safe.

# Re-review: the fix round (Core 0116c67a3, downstream 184497458)

## What I compared
- **Diffs:**
  - Core against its previous head: `git diff 0059c8458..HEAD` (39 files, +1447/-255).
  - Downstream against its previous head: `git diff 1f197a206..HEAD` (16 files, +617/-15).
  - I read the cumulative change against `dev` for the files I examined.
- **Working trees:** `git status --short` printed nothing in either tree, so there is no uncommitted work.
- **Probe folder:**
  - I re-ran my probes, updated `history.probe.ts` to the renamed API, and added `ack-race.probe.ts` and `gone-cost.probe.ts`.
  - A file I did not write, `history-current-api.probe.ts` (dated 11:43), is also in the probe folder. I left it alone. Its two assertions now fail because the defects it tests are fixed.

## Earlier findings, re-checked
- **F1 is fixed for lasting acts.**
  - `begin` now writes the received mark before the in-flight record.
  - If either write fails, `begin` throws `ClientGatewayRecordNotKeptError`.
  - Both hosts then refuse a lasting act as failed, retryable and unacted:
    - `create-environment-client.ts`, `beganRecorded`;
    - `server-command-channel.ts`, `refuseUnrecorded`.
  - `stopVouching` now forgets the session record only after any pending write of it settles (`session-records.ts`).
  - Re-run, P1a and P1b now answer `{"state":"unknown","lasting":true}` both in the same process and after a restart. The mark that landed first makes the command count as received.
  - What remains: an act that cannot last, run unrecorded after its mark write failed, can still read as `not_seen` after a restart. That act cannot do anything twice, so this is acceptable.
- **F2 is fixed.**
  - `handleCommand` takes the envelope's session (`commandSession`, passed from `gateway-session.ts`) when the command arrives.
  - The new extension test covers a reconnect during `answerRepeat`.
  - Re-run, P2 now answers `unknown`, because the mark lands before the failing record write.
- **F3 is fixed.**
  - The history now keeps a command while its *client* has any session in the registry (`clientKnown` → `sessions.hasClient`).
  - Re-run, P3 prints `"late"`.
- **F4 is mostly fixed.**
  - Settled commands are dropped as they close.
  - Commands Core gave up on are dropped when the client acknowledges them.
  - Re-run P4: 20,000 closed commands, half of them timed out, keep **10,000** entries for a client that never acknowledges. That covers older builds, and clients that do not answer reconcile questions, which never get a retirement or a declaration at all.
  - This is still unbounded while such a client stays known, but it now grows only with failures. I rate it a nit (RN1).
- **N1 is fixed.**
  - Both hosts apply a declaration only when its payload session equals the envelope's.
  - `declared()` also ignores a declaration whose session is not open when its turn comes.
  - Re-run, P5 now answers `landed`.
- **N2 is fixed.** `dropUnneeded` drops session records that nothing references, after one session of grace. Dropping a record can only turn a later `not_seen` into `unknown`.
- **N3 is fixed.** There is now a separate message for an API key with `allowUnencryptedConnection`.

## New findings

### R1 (should-fix): an acknowledgement can overtake a result still in the client's outbox, so Core drops the command and the real result is lost
- **Breaks:** "loses an act that ran". The result of a lasting act the client carried out is filed as `unknown_command` and never reaches the run's evidence.
- **Where:**
  - Client: `command-reconciliation.ts` `declared()` and `retire()` send `reporting: [...this.running]`, or the retired ids still running. A command whose result was sent but is still *queued* in the outbox has left `running`, so it is not named. The contract (`contracts/.../reconcile/forgotten.ts`) says `reporting` lists the commands whose result "is not sent yet".
  - Transport: `connection.ts` `send` delivers live as soon as `current.ready` is set, while `flushQueue` (started by the host's session-ready handler) is still delivering queued messages after its own awaits. Nothing orders the acknowledgement after the flush.
  - Core: `command-history.ts` `forgotten()` drops every covered or retired closed command not named in `reporting`.
- **Sequence:**
  1. Lasting command C goes out on S1. S1's socket drops and the act lands.
  2. The client queues C's result in its outbox, calls `settled`, and C leaves `running`.
  3. Core gives up on C (`timed_out`).
  4. S2 becomes ready. Core's gate declares, and C is closed, so `history.declared(c1, S2)` marks C as covered.
  5. The client applies the declaration and acknowledges `{"declarationSessionId":"S2","reporting":[]}` live, while `flushQueue` is still reading its lineage or outbox.
  6. Core drops C.
  7. The queued result arrives and is `unknown_command`.
  - The same thing can happen to an `interrupted` report that `retireOne` or `forgetUndeclared` queued just before `ready` flipped, followed by an acknowledgement sent live.
- **Probe** (`ack-race.probe.ts`, real reconciliation and real history):
  ```
  R1 acknowledgement sent: {"declarationSessionId":"S2","reporting":[]} outbox still holds: ["C"]
  R1 Core's intake of the queued real result: {"kind":"unknown_command"}
  ```
- **Limits:** the probe models the ordering. I did not drive it through a live socket. It needs a result queued from the previous session and a declaration (or retirement) acknowledged before the queue flush finishes. That is the normal shape of a reconnect after a drop mid-act.
- **Suggested fix:** do one of the following.
  - Send the acknowledgement through the outbox (always enqueue, then flush), so it is ordered behind queued results.
  - Have the host send acknowledgements only after `flushQueue` has resolved on the session.
  - Add to `reporting` every id whose result the outbox still holds (`queuedResult`), and every id whose interrupted report was queued rather than sent.

### RN1 (nit): closed commands of a client that never acknowledges are still unbounded while it stays known
- **Where:** `command-history.ts` `closed()` and `sessionGone()`.
- **What happens:**
  - Commands timed out, uncertain or closed for a client that never acknowledges (an older build, or no reconcile metadata) are kept for as long as any session of that client is in the registry. A live client always is.
  - Commands named in `reporting` whose result never comes are kept on the same terms. For example: an act that cannot last, run unrecorded, whose worker then died, leaving no record to report.
- **Probe:** P4 re-run kept 10,000 entries.

### RN2 (nit): a second installation that claims the same client id can drop the first one's late-result records
- **Where:** `command-history.ts` `declared()` / `forgotten()`.
- **What happens:**
  - Core covers by `clientId`, and the foreign-client check compares `clientId` only.
  - Installation Y (approved by a different person, so `endEarlierTrust` keeps both trusted) acknowledges its own declaration with an empty `reporting`.
  - Core then drops installation X's closed commands, which X may still be running. X's real late result is then `unknown_command`.
- **Probe output:** `R2 X's real late result after Y's ack: unknown_command`.
- **Severity:** only evidence is lost, and it needs two installations sharing one client id, which already confuses retirements and reconcile routing. One fix is to record the trusted client or the session lineage on each `Sent` entry and require the acknowledgement to match it.

### RN3 (nit): each session prune now scans the whole registry once per kept command
- **Where:** `sessionGone` calls `clientKnown` → `sessions.hasClient`, which scans every session, for each closed entry.
- **Probe output** (`gone-cost.probe.ts`): 10,000 kept commands and 1,500 sessions cost **17.3 ms** per prune.
- **Why it matters:** at steady state on a busy server, one prune happens per disconnect. It is not a correctness issue.
- **Suggested fix:** keep a count of sessions per client in the registry.

## The acknowledgement against hostile or buggy senders: checked and sound
- **Another client cannot use it.** An acknowledgement naming any command sent to another client changes nothing (`forgotten` is all or nothing).
  - Probe: `R2 foreign ack accepted: false victim's late result: late`.
- **It needs a paired session.** `inbound.ts` sends `server.pairing_required` before it reaches `client.commands_forgotten` for any session that is not ready.
- **It cannot touch an open command.** It only drops entries marked `retired` (set only once a command is closed) or `coveredBy` (set only for commands closed when the declaration was built). Routes, asking and declarations depend on `open` and `route`, never on these flags.
  - Probe: `R2 open command route after acks: {"sessionId":"S1","clientId":"c1"}`.
- **It must come on the declaring session.** A declaration acknowledgement must name the session it arrives on (`forgotten-reading.ts`). A stale one queued in the outbox and flushed on a later session is refused.
- **It cannot be applied twice:** repeating it only passes over ids that are already gone.
- **It cannot cause a second act.** An acknowledgement only shortens how long Core keeps late-result records, so the worst a lying client can do is lose its own evidence, which it could do by never sending the result.
- **The client acknowledges only what it applied:** a declaration ignored because its session is not open is never acknowledged.

## Other fix-round paths checked and sound
- **A refused lasting act:**
  - With its mark kept, a refusal whose send is lost leaves the command reading as `unknown, lasting: true`, so it is held back and never retried. That is cautious, not a second act.
  - If the mark write itself failed, the session stops being vouched for, so it reads as `unknown` as well.
- **The mark-before-record order:**
  - With the mark kept and the record write failed, a lasting act is refused and a later question about it is `unknown`. It can never be a false `not_seen`.
  - A failed mark write refuses the act before anything runs.
- **Session-record bounding:**
  - A record is kept while its session is open, referenced by a mark or record, or named by the latest declaration.
  - It is dropped only after one more session ready.
  - A record is written again only for a session that becomes ready again in this process. Sessions are not reused across sockets, and messages from a superseded socket are dropped.
- **Durable re-dispatch after a Core restart:** the ledger still never sends a claimed id again. `history.opened` resets a re-opened entry's `retired` and `coveredBy` flags, so an old acknowledgement cannot apply to it.

## Commands run and observed results (re-review)
- `vitest run --config .../t1119probe/vitest.probe.config.ts` (all probe files):
  - The earlier defect assertions now fail, which shows the defects are fixed. Each prints `unknown` or `landed` instead of `not_seen`, and P3 prints `late`.
  - `ack-race`, `history.probe` (P3/P4 re-runs, R2) and `gone-cost` passed: 3 files, 7 tests, with the outputs quoted above.
- `client-gateway-websocket`: `vitest run src/reconcile src/environment-client/tests` gave 17 files, 141 tests passed.
- `fluxiq`: `vitest run` over the fix round's Core tests (`commands-forgotten`, `command-history`, `forgotten-reading`, `command-retirement`, `late-action-result`, `trace-tap`) gave 6 files, 52 tests passed.

## Not verified (re-review)
- **R1 over real sockets:** I did not drive it end to end through `FluxIQClientGatewayConnection` or the extension's gateway. I showed the order of the ack and the flush by reading the code, and the probe models it.
- **Downstream tests:** the extension's node:test suites, including the new `record-first.test.ts`, were not run, since they need a build.
- **Live browser behaviour and full suites:** neither was run.
