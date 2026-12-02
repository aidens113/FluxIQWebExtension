# t1113 phase 1: adversarial re-review of the fix round (read-only)

Reviewer: worker-heavy, 2026-11-30. Scope: Core `C:/Users/osrs_/FluxStuff/fxwork/t1113/!FluxIQ` at HEAD e7ebb3e42 (fix commit f76523e87, dev merged at 4179f7056); fix diff `a986d9f26..f76523e87`. I read the supervisor report (`phase1-fixes-supervisor.md`) for what it claims and judged from the code. Untracked, not to be staged.

## Outcome

The fix round closes most of the original findings, but not all of them. I consider these closed:

- **Closed:** B4, S2, S4, S7, S8, N1, N3 and N4.
- **Closed on the reported paths, with residual gaps listed below:** B1, B2, B3, S3 and N5.

These are not closed:

- **S5:** an `http://` address passes the new check, and Node's WebSocket then connects over plain `ws://`.
- **S6:**
  - The replay path is not screened at all.
  - On the live path, the substring substitution mangles client text and, through where `[withheld]` lands, reveals hidden values.
  - Secret values in client text cannot be caught by Core, because Core never sees them.

The fixes also opened, or left in reach:

- **One blocker:** your decision (b) lets a stale id act on a different entity, confirmed by probe. It is the B1 failure reached by another path.
- **Five should-fix items:** decision (a) stops retries; a client restart with the default memory storage can answer `not_seen` for a command it ran; the "let go" flag permanently disables `not_seen`; the projection relies on value shapes; the no-model dispatch path never evaluates `lastingAct`.
- **A handful of nits.**

## Per finding

| Finding | Verdict | Evidence |
| --- | --- | --- |
| B1 | Fixed for leftovers that share a key. Open through decision (b): see X1. | P1 rerun: Bread now gets a new id (`nyge4l`) and Milk's is retired. Probe R1 shows the open path. |
| B2 | Fixed in Core: stripped at `inbound.ts` (both `receiveRaw` and `receive`), `bridge.ts` `handleGatewayEvent` and `appendActionResult`, `io-bridge.ts`, `view-store.ts` and `domain-io.ts`. The client drops values from views, `data` and recorded events. Residual gaps: X6. | Read. The guard test passes (see commands). |
| B3 | Fixed for the shapes the guard test covers. The projection matches records by shape, so other shapes pass: see X5. | Probe R5. |
| B4 | Closed on the live, written, plan and replay paths. `registerEnvironment` re-runs `defineEnvironment`. The no-model dispatch path never evaluates `lastingAct`: see X7. | P3 rerun now throws `environment.invalid_lasting`. R6: `null` is refused too (nit). |
| S2 | Closed. | P2 rerun: `show_more` answers after a resolve against a newer view. |
| S3 | Closed on the live path. The replay path still re-resolves inside `dispatch` after the permission wait, with no check that it found the target it asked about: X7. | Read. |
| S4 | Closed. The replacement instance is threaded, a thenable is refused, and the environment registers on the returned instance. | Read. |
| S5 | **Not closed**: X2. | Probe R3, plus a Node 22 check. |
| S6 | **Not closed**: X3. | Probe R4, plus reading `replay-call.ts:68-72`. |
| S7 | Closed: an HMAC with a 32-byte random key held in a private field. | P5 rerun: no candidate found. |
| S8 | Closed. | P4 rerun: old and new both give 0.667 / 8.667. |
| N1 | Closed. Grep finds no web words or web citations in the new Core files. | grep |
| N2 | Closed for CR, LF, U+2028, U+2029 and U+0085. Nit: `\v`, `\f` and `\x1c` to `\x1e` still pass unchanged in the `value` format. | Read. |
| N3 | Closed. | Read. |
| N4 | Closed where Core passes `writtenByModel` or `modelWrittenParameters` (`service.ts:1688`, `step-evidence-resolution.ts:229`, `amended-plan-parameters.ts`). I did not find every caller. | Read. |
| N5 | Mostly closed. Residual: a call outside any run is never released (X8). | Read. |
| N6 | My first review numbered its nits N1 to N5. I take N6 to be the `panel-session` note under S5: the error text now says it, so it is closed. | Read. |

## New or remaining findings

### X1. Blocker (confirmed): a stale id still acts on a different entity through a unique key (your decision (b))

- Where: `runtime/environment-nodes/identity/ids/continuity.ts:28-31`. A key held once in each view pairs with no score at all. `EnvironmentViewSession.readsDifferently` (`view/session.ts`) then compares only the node's own **shown** attributes.
- Probe R1: rules `idFrom: ["text"]`, with `rowId` an exact attribute of weight 30 that is not shown. View 1 is `[nqda7] text="Delete" · delete` for row A. The client then reports view 2, with one Delete for row B. `resolve(nqda7, "delete")` returns `ok` and sends ref `del-B`. Deleting is lasting, and permission is asked by class, so the wrong row is deleted.
- Probe R1b, the same across keys: `idFrom: ["rowId"]` with `rowId` unweighted. The key changes, the cross-key scorer sees only the shown `text` (1.0), the id moves to row B, and `resolve` sends `del-B`.
- My view on (b): the claim that scoring a unique pair "would break environments whose `idFrom` is a stable handle" is true for low scores but not for **contradictions**. An `exact` attribute beyond the key that names a different value (`contradicted` in `scorePreparedEnvironmentNode`) is the host saying "different entity". A stable-handle environment never produces one for the same entity.
- Fix:
  1. Veto a unique-key pair, and the tie pairing, when any weighted `exact` attribute beyond the key contradicts.
  2. In the cross-key pairing, treat a differing `idFrom` value as a contradiction, or have `defineEnvironment` require `idFrom` attributes to carry weight.
- Context changes (a parent row's label changing while the button's own shown attributes stay the same) also pass `readsDifferently`. That one needs the shown ancestors in the comparison, or a refusal of any id whose view was replaced unseen before a lasting act. I rank that part should-fix (plausible).

### X2. Should-fix (confirmed): the `ws://` check is bypassed with `http://`

- Where: `client-gateway-websocket/src/environment-client/server-url.ts:23` refuses only when `protocol === "ws:"`.
- Probe R3: `http://example.com/client` and `HTTP://...` are **allowed**. So are `ftp://` (which the WebSocket then refuses) and `ws://0177.0.0.1` / `ws://2130706433`. Those last two are loopback after WHATWG normalisation, so they are correct.
- A Node 22.23.3 check showed that `new WebSocket("http://127.0.0.1:9/client")` is accepted and connects as `ws://127.0.0.1:9/client`. A paired token therefore crosses the network in clear.
- These were correctly refused: `127.0.0.1.nip.io`, `[::ffff:127.0.0.1]`, `localhost.`, userinfo forms such as `ws://user:pw@example.com`, and percent-encoded hosts. `ws://example.com@127.0.0.1` is loopback and correctly allowed.
- Fix: allow only `wss:`, plus `ws:` or `http:` when the host is loopback. Refuse every other scheme, and normalise `http`/`https` to `ws`/`wss` before the check.

### X3. Should-fix (confirmed): the S6 withholding is only on one path, mangles text, and is itself an oracle

1. **The replay path is not screened.** `evidence/run-node/replay-call.ts:68-72` copies `outcome.message` and `outcome.error`, from the dispatcher, raw into model evidence. The dispatcher (`dispatch/dispatcher.ts:59-64`) passes the client's text as it came. `answer.failure` and action `data` are also unscreened on both paths, which the supervisor acknowledges.
2. **Mangling and an oracle.** In probe R4, the hidden attribute `state: "on"` and ref `"3"`, with the client message `"Connection timed out after 30s on 3 retries"`, gave the model `"C[withheld]necti[withheld] timed out after 30s [withheld] [withheld] retries"`.
   - Strings are replaced as raw substrings (`split/join`), so a short hidden value or ref shreds unrelated words.
   - Where `[withheld]` lands tells the model the hidden value: "C…necti…" says the value is "on".
   - Refs are commonly short (`"0"`, `"1"`, `"r1"`), so this hits real clients.
3. **Secret values cannot be withheld by Core.** After B2, neither the view nor the payload carries a secret value, so `withholding` never sees one. If a host's `perform` throws `"PIN 4821 rejected"`, the PIN reaches the model, the recording and the trace. The client helper, which still has the captured secret values before stripping, does not scrub `message`, `error` or `data` strings.
- Fix:
  1. Apply one screening function to every path that puts client text into evidence (live, replay, dispatcher, failure records).
  2. Replace only whole tokens: match on word or identifier boundaries for every value, not only numbers, and skip values shorter than a few characters rather than shredding text.
  3. In the client helper, scrub the captured secret values from `message`, `error` and `data` before sending.
  4. Consider dropping client free text from model evidence entirely, keeping its code, in favour of the client's structured `error`.

### X4. Should-fix (confirmed by reading): decision (a) stops automatic retries of acts that cannot be lasting

- Where: `environment-client/command/result/interrupted.ts` reports `status: "unknown"`, `effect: "ambiguous"`, `retryable: false` for **every** interrupted command, even though `record.committing` is false.
- `commits.ts` already knows when an act cannot be lasting: the action has no `lasting` **and** the environment has no `lastingAct`. Core's ledger treats `unknown` as stopping a required run for good (`client-gateway/service/command-ledger/dispatch.ts:236-244`).
- So in an environment without `lastingAct`, a client restart during a `scroll` or `open` ends the run instead of retrying it. That breaks "every node retries automatically" and "a task ends only with its result or its budget".
- It also diverges from the web client: `domain/src/client/interrupted-action/result.ts` (`webAutomationInterruptedOutcome(command.committing)`) reports a non-committing interrupted act as an `unacted` retryable failure. That breaks "the web behaves the same as any other environment".
- My view on (a): the supervisor's reason (the client cannot evaluate a per-call `lastingAct`) only applies when `lastingAct` exists, and `commits.ts` already returns true in that case. Fix: report `!record.committing` the way the web does. `answer-not-kept.ts` should follow the same rule.

### X5. Should-fix (confirmed for the shapes, plausible for whether Core emits them): the B3 projection matches by shape, so other shapes pass

- Where: `framework/environments/evidence/evidence-runtime.ts:88-149`. An object is projected only when **every** key is in `{ref, attributes, actions, secret, children}`. Text is projected only when it contains a literal `"attributes":` in JSON.
- Probe R5: the hidden value `ACCT-99121` survived projection when the record had:
  - an extra key (`{attributes, version: 1}`),
  - a flat attribute map (`{text, account}`, which `nodes/matcher.ts:45-48` itself accepts as a fingerprint),
  - double-encoded JSON text,
  - single-quoted text,
  - a differently cased key (`Attributes`).
- The plain and single-encoded forms were projected.
- I did not find Core code that emits these shapes today. Any later change that wraps a target, or writes it into text another way, reopens B3 silently, and the guard test would only catch it if its scenario happened to produce that shape.
- Fix: project by **value** as well as by shape. The environment knows every hidden value of every saved record in the Flow and of every view this run saw, so it can screen whole tokens (as in X3) on top of the structural cut. Or never put identity records into the draft's `input`.

### X6. Should-fix (plausible): command reconciliation can still double an act, or stall a retryable one

1. **A restart with the default storage answers `not_seen` for a command it ran.**
   - `createEnvironmentClient` defaults `storage` to `clientGatewayMemoryArea()` (`create-environment-client.ts:101`). After a process restart, the seen store, the in-flight records and the `letGo` flag are all empty.
   - `reconcile` then answers `not_seen` for a command that ran just before the crash and whose answer was lost. Core commits `not_seen` as an unacted, retryable failure (`command-reconcile/reconciled-result.ts:23`), and the ordinary retry makes the act again: a payment twice.
   - The supervisor's "across restarts" holds only with durable `storage`.
   - Fix: with storage that does not outlive the process, start with `letGo` true, so an id this process never saw is `unknown`, never `not_seen`.
2. **The 64-id store.**
   - Within one run a repeat cannot be forced past it: Core sends each command id once, and asks about it only by `server.reconcile_command` (`dispatch.ts`, `commands.ts`). A forgotten id answers `unknown`, which is safe.
   - But `letGo` is permanent. After the 65th command a client ever receives (with durable storage: for its whole life), no command lost in transit can be answered `not_seen` again. Each such loss becomes `unknown`, and Core stops a required run on it.
   - That is a count limit changing behaviour, which is what open question 1 flags. Fix: keep seen ids for as long as Core can still ask about them (by age or by the ledger's own window), not by count. Or have Core's ids carry a sequence the client can compare against its oldest kept id.

### X7. Should-fix (plausible): per-call lasting acts are not checked on the no-model path, and replay may act on a different target than it asked about

- `dispatch/dispatcher.ts` is unchanged. It finds each saved target by identity and sends the command without ever calling `environmentLastingActs`. That is the path a saved Flow, the IO output and the runtime adapter all take.
- A `lastingAct` that would classify the matched node (the kiosk's own fixture: a tap on "Send" is `send`) is never asked. An unknown class from it is never refused there either, so B4's fail-closed check does not cover the main no-model path.
- The step's stored `declaredConsequences` cover only the target it was drafted on. If identity matching lands on a different node, which a thin definition allows, the act runs with no gate.
- `replay-call.ts:47-63` computes consequences and asks permission on `resolved.nodes`, then calls `dispatch`, which resolves the targets again against the newest view. Nothing checks that the node acted on is the one the person approved, which was S3's point.
- Fix: have the dispatcher evaluate `environmentCallConsequences` on the nodes it matched, refuse an unknown class, and refuse when the result needs permission that the step's recorded consequences do not cover. Pass the replay's resolved refs through, or compare identities as `live-call.ts` does.

### X8. Nits

- **Run end hides errors.** `run-end/within-run.ts:16-30` throws an end's error from `finally`, replacing the run's own error. Probe R8: the run's "the run's own failure" became "release failed". Rethrow the work's error and report end failures beside it.
- **Unreleased state.** A call outside any run (`automationStudioLlmAtRunEnd` answering `outside`) creates per-Flow state that is never released. Two concurrent runs on one Flow share `shown`, which is unchanged from before.
- **`null` from `lastingAct`.** It refuses every call (R6). That fails closed, but a host bridge returning `null` for "not lasting" will be refused on everything. Accept `null` as `undefined`.
- **No recomputation after re-resolution.** `live-call.ts:70-79` re-resolves after the permission wait but does not recompute consequences from the new nodes. `lastingAct` may read attributes that `sameIdentity` does not compare (unweighted, not shown).
- **Malformed `secret`.** `secret` given as a string rather than a list is ignored by `withoutEnvironmentSecretValues`. The value then reaches the trace and the bridge before the store rejects the view's shape.
- **Typed secret values in recordings.** A recorded act's free-text payload (the text a person typed into a field the node marks secret) is not a node, so it is not stripped. It is kept in the recording and the step's parameters. This belongs to the FluxNode secret inputs, not to the screener. Plausible.
- **Number spellings.** Hidden numbers written differently (`4821.00`, `4,821`) are not withheld.

## On the questions the coordinator asked

- **The `ws://` loopback test.** Covered in X2. The IPv6, userinfo and dotted-name variants are handled correctly. `http://` is the hole.
- **The `[withheld]` substitution.** Covered in X3. It produces partial matches and an oracle, and it does not reach the replay path, `data`, failure records, or secret values in client text.
- **Secrets in step logs or traces written before the projection wrapper.** Secret values no longer reach Core: they are stripped at the client and again at `inbound.ts`, before the trace. Model step logs (`step-log/model-step.ts`) are written inside the provider adapter, below the projection wrapper, so they hold projected text. Tool steps and drafts on disk do hold hidden (non-secret) attribute values, by design, because the saved Flow keeps them. I did not run a Lab run to inspect actual files.
- **Run-end release.**
  - A run that throws still releases (in `finally`), but the release error masks the run's error (X8).
  - A nested run joins its parent and ends nothing.
  - An id used after its run ends meets a fresh state and is refused as unknown or not shown, so it is never resolved to a node.
  - A call outside any run is never released (X8).
- **Core's command reconciliation.** Covered in X6. Within one run a repeat cannot be forced past 64 ids. The risks are a restart with memory storage, and the permanent `letGo` flag.

## Commands run and observed results

All probes are scratchpad-only (`C:/Users/osrs_/AppData/Local/Temp/claude/bc302d3e1bd85154/43a5d5e1-fd52-4040-88b3-9ccf6139a0ca/scratchpad/t1113probe/`). I edited no tracked file in either tree.

- `vitest run --config vitest.config.mjs` on `rereview.test.ts`: **10 tests passed**. Each test asserts the observed behaviour:
  - R0 P1: `nd2uz nyge4l retired`, so the defect is gone.
  - R0 P5: `nkbln []`, gone.
  - R0 P4: `0.667 8.667 0.667 8.667`, gone.
  - R1: `del-B` (X1).
  - R1b: `del-B` (X1).
  - R3: `http://`, `HTTP://` and `ftp://` allowed (X2).
  - R4: the mangled message quoted in X3.
  - R5: leaks for `extraKey`, `flatMap`, `doubleEncoded`, `singleQuoted` and `keyCase`; none for `plain` and `text` (X5).
  - R6: `invalid_lasting` for `null`.
  - R8: `Error: release failed` (X8).
- `vitest run` on `rereview2.test.ts`: **2 passed**. P2: `show_more` answers. P3: refused with `invalid_lasting`.
- `node ws-scheme.mjs` (Node v22.23.3): `http://127.0.0.1:9/client -> accepted as ws://127.0.0.1:9/client`, and `ftp:` threw `SyntaxError`.
- The fix round's narrow suites. They pass, which shows that they test the cases they name, not the variants above:
  - In `packages/fluxiq`: `vitest run src/runtime/environment-nodes src/framework/environments src/framework/tests/environment-model-text-guard.test.ts src/runtime/llm/model-projection src/runtime/llm/run-end src/runtime/recording src/client-gateway/service/tests/inbound-secrets.test.ts src/runtime/target-matching src/server/host-module` -> **61 files, 339 tests passed**.
  - In `packages/client-gateway-websocket`: `vitest run src/environment-client src/environment-test-client src/reconcile` -> **75 passed**.
  - In `packages/contracts`: `vitest run src/environment-nodes` -> **37 passed**.

## Not verified

- Whether any Core path today emits the record shapes in X5. I read only the known producers (the draft, the seeded draft, the act record).
- An end-to-end Lab or real WebSocket run. A durable client storage across a real restart.
- Whether every model-written plan path passes `writtenByModel` or `modelWrittenParameters` (N4). I found three callers.
- Recovery annotation (`step-evidence-resolution.ts`) after the run that showed its ids has been released. It may now refuse ids it was given, but I did not trace whether that path ever names environment ids.
- Whether a model's `core.run_node` value can carry the `replay` key.

## Open questions or contradictions found

- The supervisor report says S6 makes "refs and secret values become `[withheld]`". Secret values are never available to Core after B2, so that part cannot hold (X3).
- The supervisor report says the client never performs a command twice "across reconnects and restarts of the client". That holds only with durable `storage`, which is not the default (X6).
- The rationale for decision (a) does not apply to environments without `lastingAct` (X4). The rationale for decision (b) does not apply to `exact` contradictions (X1).
