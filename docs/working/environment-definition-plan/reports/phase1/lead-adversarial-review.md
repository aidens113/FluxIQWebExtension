# t1113 phase 1: adversarial review (read-only)

Reviewer: worker-heavy, 2026-11-30. Scope: Core worktree `C:/Users/osrs_/FluxStuff/fxwork/t1113/!FluxIQ`, branch `task/t1113-environment-definition`.

Note on the tree: at the start of this review `git status` showed the work uncommitted; while I was reading, the lead committed it as af37c028c..73d60a2e0 (tree now clean). I read the working copy and then compared the pre-task matcher with `git show fd9386baf:...`. Line numbers below are for the files as committed at 73d60a2e0.

## Outcome

Partial pass. The model view itself is clean: only `showToModel` attributes, never refs, secrets or undeclared attributes, are rendered (`shown-attributes.ts`, `line-text.ts`). But I found 4 blockers and 8 should-fix items. Six findings were confirmed by running a probe (P1 to P5). The rest were confirmed by reading.

Blockers:

- **B1.** A gone node's id is handed to a different node, and a stale id then acts on the wrong target (probe P1).
- **B2.** Secret values are stored in clear in Automation Studio recordings, through Core's gateway bridge.
- **B3.** Non-`showToModel` attributes reach the provider request through saved identity records in the `core.flow_draft` entry when a saved Flow is seeded for repair.
- **B4.** An unknown act class from `lastingAct`, or from a duck-typed default-export environment, silently means "not lasting", so no permission is asked (probe P3).

## What changed and why

Nothing. This was a read-only review. The probe tests live only in my scratchpad (`C:/Users/osrs_/AppData/Local/Temp/claude/bc302d3e1bd85154/43a5d5e1-fd52-4040-88b3-9ccf6139a0ca/scratchpad/t1113probe/probe.test.ts`, with a standalone `vitest.config.mjs` and `old-matcher.ts`, which is the matcher from before the task).

## Findings

### B1. Blocker: continuity gives a gone node's id to a different node, and a stale id acts on it

- Where: `packages/fluxiq/src/runtime/environment-nodes/identity/ids/continuity.ts:32-38`, which pairs whatever is left in a key group "in occurrence order" with no score check. Also `packages/fluxiq/src/framework/environments/evidence/run-views.ts:28-39`, where `resolve` returns `current.node` without comparing it with `shown.node`.
- Scenario: the environment has `idFrom: ["text"]` and a weighted `label`. View 1 holds two `Add` buttons, labelled Milk and Eggs. The model is shown `[nxjs5] text="Add" label="Milk" · press`. The client then reports view 2, with Eggs and Bread. Within the key group "Add", Eggs pairs with Eggs. Bread against Milk scores -0.55, which the scorer reads as "none". The occurrence fallback pairs them anyway, so Bread inherits `nxjs5`, and Milk's id is never retired.
- What happens next: a `core.run_node` press on `nxjs5`, which the model meant for Milk, passes `views.resolve`. The id is "current", it was shown, and Bread offers `press`. The client receives `r-bread`. For a lasting action such as delete or send, the permission gate asks by act class, not by target, so a granted scope dispatches it against the wrong item. This is exactly the "stale id being accepted" case.
- Confirmed by running probe P1. Output: `bread: 'nxjs5'`, `lookupMilk: { status: 'current', node: { ref: 'r-bread' } }`. `views.resolve(...)` returned `ok: true` with `node.ref 'r-bread'` and `shown.ref 'r-milk'`.
- Fix:
  1. In the fallback, pair by occurrence only the nodes whose within-key match was `ambiguous`, which means they are true twins. A node the scorer answered `none` gets a new id, and its predecessor is retired.
  2. In `EnvironmentRunViews.resolve`, refuse when the view has changed since the last `present` and the current node's shown attributes differ from `shown.attributes`. The refusal should be something like `environment.node.changed`, carrying the fresh rendering. It must not silently retarget.

### B2. Blocker: secret attribute values are written in clear into Automation Studio recordings

- Where (Core's pre-existing bridge, reached by the new protocol): `packages/fluxiq/src/runtime/recording/client-gateway/bridge.ts`.
  - Line 653: `appendStateUpdate` calls `recordGatewayInput`, which records `stateUpdate.state` raw through `AutomationStudioIoRecorder.recordInput` (`runtime/recording/io-bridge.ts:59-66`). It does this whenever `io.hasInput(domainId, inputId)` is true, and it is true for `<env>.view`.
  - Line 727: `appendActionResult` stores `result.payload` raw. For an environment that payload is `{ view }`.
  - Lines 439 and 451: `appendRecordingEvent` stores `target` and `payload` raw.
- Sources on the client side: `packages/client-gateway-websocket/src/environment-client/create-environment-client.ts:87` sends the view with its secret values, line 122 puts the full view into the action result, and line 147 forwards the recording event as given. The contract makes the client send the value: `checkEnvironmentView` (`packages/contracts/src/environment-nodes/definition/check/check-environment-view.ts:19-22`) refuses a `secret` name unless the attribute is on the node.
- Why the new screening does not help: `environmentViewWithoutSecrets` runs only on the domain IO adapter's `subscribe` path (`framework/environments/domain/domain-io.ts:28`). The bridge does not go through that adapter.
- Scenario: an Android client sends `{ ref: "pin", attributes: { label: "PIN", value: "4821" }, secret: ["value"] }` while a recording is open, as it is during exploration (every exploration run's recording joins the Flow's offline suite). The recording then stores `"4821"` three times: as an `input.state` observation, inside the action entry's `result.metadata.payload.view`, and in a recorded act's target.
- The same raw payload reaches the opt-in gateway trace. Its screen (`runtime/recording/gateway-trace/payload-screen.ts`) only catches credential-shaped strings, so a 4-digit PIN passes. I did not check whether the durable command ledger also persists result payloads.
- Confirmed by reading; I did not run it end to end.
- Fix: Core never needs a secret value. Every consumer (identity, view, digest, `EnvironmentActionCall.nodes`) skips it. So:
  1. Have the client helper drop secret values before sending, keeping the names. Relax `environment.secret_not_on_node` so a name without its value is valid (for example, the value may be omitted).
  2. Defence in depth in Core: screen environment views and action-result views in the bridge, or route `recordGatewayInput` through the registered input adapter's transform.

### B3. Blocker: non-`showToModel` attributes reach the model through saved identity records

- Where: `runtime/environment-nodes/identity/record/record.ts:12-19` keeps every non-secret attribute, declared or not. This is by design: "weights can change later". `framework/environments/targets/saved-parameters.ts:21` puts that record into each step's parameters. `runtime/llm/node-tools/draft-from-flow.ts:198-207` seeds a saved Flow's nodes back as draft steps with `input.parameters = node.parameterValues`, which are those identity records. `runtime/flow-authoring/draft/entry.ts:184` renders `input: ...step.input` into the model-facing `core.flow_draft` entry. `deniedEvidenceKeys` is only `["ref"]` (`evidence/evidence-runtime.ts:25`).
- Scenario: a saved kiosk Flow is repaired or extended ("here is your Flow as a draft, amend it"). Its step parameter reads `{ attributes: { text: "Pay", resourceId: "com.app:id/pay", accountNo: "..." } }`. Here `resourceId` and `accountNo` are declared without `showToModel`, or not declared at all. The `core.flow_draft` entry then carries them to the provider.
- The same applies to a record the model passes back in a written step's "kept" parameters (`evidence/run-node/written-step.ts:52-56`, `evidence/plan-parameters.ts:31-35`). That echoes its own input, but a seeded record does not come from the model.
- Confidence: I confirmed the chain by reading each link. I did not run a seeded repair end to end.
- Fix: before a draft step's `input` reaches the model, project every identity record in it to the model's form. That could be the node's id in the current view (resolve it, or mark it "not in the current view"), or only the `showToModel` attributes. The environment can supply this projection to Core as a draft-input hook. Alternatively, keep identity records out of `input` altogether and only in `ranWith`.

### B4. Blocker: an unknown act class fails open, so no permission is asked

- Where:
  - `framework/environments/permission/lasting-acts.ts:11` does not validate what `lastingAct` returns.
  - In `framework/environments/permission/act-consequences.ts:26`, `CONSEQUENCES[act]` is `undefined` for an unknown class, so `flatMap` yields `[undefined]`, and `automationStudioConsequencesInOrder` (`components/automation/action-effect/consequences/in-order.ts`) filters that down to `[]`.
  - `platform/panel/host-modules/default-environment.ts:3-14` duck-types a default export and never re-runs `defineEnvironment`, so `action.lasting` is never validated either. Only `defineEnvironment` checks `lasting` (`contracts/.../validate/actions.ts:22`).
- Scenario 1: `lastingAct: (call) => call.params.amount ? "payment" : undefined`, a typo for `"money"`. `environmentCallConsequences` returns `[]`, so `runEnvironmentLiveCall` skips the gate and dispatches the payment.
- Scenario 2: a host module default-exports a hand-built `{ ..., actions: { pay: { lasting: "Money" } } }`. `nodes/definition.ts:30-31` marks it `commit` with no consequences, and live calls ask nothing.
- Confirmed by running probe P3: `environmentCallConsequences(env, call, [])` returned `[]` for `lastingAct: () => "payment"`.
- Fix:
  1. `environmentActConsequences` should throw, or the call should be refused (for example `environment.invalid_lasting`), for any class not in `FLUXNODE_ACT_CLASSES`.
  2. `environmentLastingActs` should validate what `lastingAct` returns.
  3. `defaultEnvironment`, or `registerEnvironment` itself, should re-run `defineEnvironment` on what it is given, so that only checked definitions register.

### S1. Should-fix: FluxNode scope restrictions are never checked for environments

- Where: `framework/environments/scope/scope-allows.ts:11` has no caller outside its own test (`grep environmentScopeAllows`). `EnvironmentScope.start` is validated as a function in `define-environment.ts:33` but never called. `contracts/src/fluxnode/spec/definition.ts:65` checks `start` against scope only for `runtime === "web"`.
- Scenario: a FluxNode with `scope: { acts: [], apps: ["ticketing"] }` on the kiosk runtime runs on any view. The function itself fails closed correctly (a throw or a non-`true` answer is a refusal). It is simply never asked. In effect the restriction is open.
- Confirmed by reading and grep.
- Fix: call `environmentScopeAllows` on each view before a run acts, and `scope.start` at spec validation for non-web runtimes. If this is deliberately deferred to phase 2, say so in the plan and in the barrel comment, which today claims it is "what a FluxNode's start checks its scope with".
- Also, `Object.entries(scope)` throws on an undefined scope outside the `try`. Guard it.

### S2. Should-fix: `core.show_more` throws after any `resolve` against a newer view

- Where: `framework/environments/evidence/run-views.ts:42-45` passes `run.idMap`, which `sync` re-assigns in `resolve` (lines 47-53). But `session.runs` still holds the nodes of the last presented view (`runtime/environment-nodes/view/session.ts:39`). As a result `layout.ts:19` throws "An environment node with something to show has no id."
- Scenario: the model is shown a view with a collapsed run. The client sends a refresh. The model writes a step (`write: true`), which calls `views.resolve` and never presents. The model then calls `core.show_more` on the run, and the tool throws instead of answering.
- Confirmed by running probe P2: `Error: An environment node with something to show has no id.`
- Fix: keep the id map used for each rendering with the session, and use it in `showMore`. Or, when the view changed, have `showMore` re-present and answer "the view changed; here it is".

### S3. Should-fix: the target is resolved before a permission wait and dispatched after it

- Where: `framework/environments/evidence/run-node/live-call.ts:43-60`. Refs are resolved, then `await input.permission(...)` runs (it can wait for a person for minutes), then the old refs are sent.
- Scenario: a client that uses positional refs (such as `list/3`) re-renders while the person reads the permission question. The approved delete lands on whatever is now at `list/3`.
- Confirmed by reading.
- Fix: after permission, re-sync to `store.latest` and re-resolve the ids. Refuse if any target's ref or shown attributes changed.

### S4. Should-fix: the default-export host registration drops the replacement instance and the sync guard

- Where: `server/host-module/import-registration.ts:44-46` calls `register?.(fluxiq)`, ignores its return value, registers the environment on the original instance and returns the original.
- Why it matters: `applyHostInstanceRegistrations` threads a replacement instance and refuses an async registration. The panel loader's separate entry gets this right (`load-platform-host-modules.ts:60-62`), so the CLI `run-dev` and storage paths now differ from the panel.
- Scenario: a module with `registerFluxIQHost` returning a wrapped instance plus `export default defineEnvironment(...)`. The environment registers on the unwrapped instance, and an async `registerFluxIQHost` returning a Promise is silently not awaited.
- Confirmed by reading.
- Fix: `const next = register?.(fluxiq) ?? fluxiq;` then refuse a thenable, then `registerEnvironment(next, environment); return next;`.

### S5. Should-fix: the environment client sends a paired-client token over plain `ws://` to any host

- Where: `client-gateway-websocket/src/environment-client/create-environment-client.ts:31` and `credential-token.ts:15`.
- Scenario: `connection: { url: "ws://fluxiq.example.com/client", credential: { kind: "paired-client", token } }` sends the token in the clear inside the hello.
- What is fine: the token is never put in the URL or logged, and the API-key refusal is correct and leaks nothing.
- Fix: refuse `ws://` for any host other than loopback when a credential is present (`environment_client.insecure_url`).
- Related nit: `panel-session` from a non-browser client (Android or Node) carries no cookies and silently falls into pairing. Say so in the error or the documentation.

### S6. Should-fix: refs reach the model inside a client's failure message

- Where: `contracts/.../check/check-environment-view.ts:12`, whose message embeds `ref "${node.ref}"`. The client puts `describeIssues(issues)` into the action result's `message` (`create-environment-client.ts:121`). `live-call.ts:75` copies `result.message` into model evidence. `deniedEvidenceKeys: ["ref"]` only strips a key named `ref`, not text.
- Scenario: after an act the client captures a view with a duplicate ref. The model then reads `environment.duplicate_ref ref "com.app:id/row_7" is used by more than one node.`
- The test client does the same: `no node "${ref}" is showing`.
- Confirmed by reading.
- Fix: keep refs out of every issue message (use the node's path instead), and in the test client's failure texts.

### S7. Should-fix: ids are an unkeyed 20-bit digest of `idFrom` values, shown or not

- Where: `runtime/environment-nodes/identity/ids/key-parts.ts:12` and `mint.ts:14-16`.
- Scenario: `idFrom: ["pin"]`, where `pin` is not shown and not marked secret. The id the model sees (`ngeju`) inverts to exactly `4821` by trying all 10,000 four-digit values offline. Anyone holding a provider request or a run log can do this; the model itself is unlikely to.
- Confirmed by running probe P5: `hits: ['4821']`, a single candidate.
- Fix: key the digest with a server-side secret held per Flow or per instance (an HMAC). Ids stay stable for replay and lose the oracle. Alternatively, document that `idFrom` values are recoverable when they have low entropy, and warn when a non-shown attribute is in `idFrom`.

### S8. Should-fix: the rebuilt `createElementMatcher` changes `queryPath` scores for existing callers

- Where: `runtime/target-matching/attribute-comparison/calibration.ts:40`. Path separators are now `/[\s>/.[\]()=:]+/`, where the pre-task Core matcher split on `/[\s/.]+/`. That matcher was `fd9386baf:runtime/target-matching/matcher.ts`, in `pathSimilarity`.
- Scenario: `queryPath` `main > ul > li:nth-child(2) > button` against `...(3) > button`. The `queryPath` contribution goes from 8.667 to 9.286, and the normalized score from 0.667 to 0.714. A tie or ambiguity margin near a threshold can therefore flip for a caller using Core's default matcher.
- Every other field kept its old behaviour by my reading: the text, exact and loose comparisons, the absent-value penalties, `matchedAt` and bounds. Two small differences: bounds with NaN or partial numbers are now skipped instead of yielding NaN, and a non-string field no longer throws.
- Confirmed by running probe P4 against the pre-task file.
- Fix: keep the old separators for the field-based matcher, or record the change as intended with a test pinning the new value. The calibration comment says the constants were carried over unchanged from the downstream web scorer, not from Core's own.

### Nits

- **N1. Web words in new Core files (concern 5).** No web concept appears in code. Provenance comments do name the downstream web repository and its files: `runtime/environment-nodes/identity/defaults.ts:3`, `view/default-token-allowance.ts:1`, `view/min-run-length.ts:1`, `target-matching/attribute-comparison/calibration.ts:3-5` (whose `matcher.ts:NNN` line citations are the web file's), and `framework/environments/evidence/evidence-runtime.ts:14` ("the web's actions"). The path separators `> [ ] ( ) = :` are CSS-selector syntax baked into Core's generic `path` comparison. Under the "Core knows nothing of the web" rule, move these citations to the downstream domain's documentation. The `url` field in the client connection is a server address, not a web concept.
- **N2. Unicode line breaks.** `formatEnvironmentAttributeValue` in `value` format replaces only `\r\n`. A shown value containing U+2028, U+2029 or U+0085 can start what reads as a new `[nxxxx]` line to the model. Include those characters in `LINE_BREAKS`.
- **N3. Unreadable consequences.** The replay path drops unreadable consequence entries silently (`replay-call.ts:46`, `filter(isAutomationStudioActionConsequence)`), while the live path refuses them. Make them consistent and refuse.
- **N4. Unchecked identity records.** `plan-parameters.ts:31-35` and `written-step.ts:52-56` accept any `{ attributes }` object from the model as a saved target, never checked against a view the model was shown. This lets the model target by attributes it was never shown. Accept records only from Core-originated parameters.
- **N5. Unbounded growth.** `EnvironmentRunViews.runs` and the client's `answered` map grow without bound over a long-lived process.

## Commands run and observed results

- `vitest run src/runtime/environment-nodes src/framework/environments src/runtime/target-matching src/platform/panel/host-modules src/tests/environment-host-module.test.ts src/framework/tests/environment-fluxnode-parity.test.ts`, run in `packages/fluxiq`: **31 files, 159 tests passed** (111 s).
- `vitest run src/environment-nodes`, run in `packages/contracts`: **6 files, 23 tests passed**.
- `vitest run src/environment-client src/environment-test-client`, run in `packages/client-gateway-websocket`: **3 files, 30 tests passed**.
- The scratch probes were run with `vitest run --config vitest.config.mjs` in the scratchpad's `t1113probe` directory: **6 tests passed**. Each test asserts that the defect is present:
  - P1: `bread: 'nxjs5'`, and `resolve` returned `node.ref 'r-bread'` while `shown.ref` was `'r-milk'`.
  - P2: `Error: An environment node with something to show has no id.`
  - P3: `[]`.
  - P4: old `{ q: 8.667, n: 0.667 }`, new `{ q: 9.286, n: 0.714 }`.
  - P5: `ngeju` gave `['4821']`.
- `grep` for `environmentScopeAllows` callers found only its test. `grep` for web words is covered under N1.

## Not verified

- B2 and B3 end to end. I did not run a recording with a secret attribute, or a seeded repair whose provider request I could inspect. Both are traced by reading each link.
- Whether the gateway's durable command ledger, the panel event stream or the gateway snapshot also keep raw `client.state_update` and `client.action_result` payloads.
- Whether the saved-Flow replay path (dispatcher, IO output, runtime adapter) asks permission for a per-call `lastingAct` class. The dispatcher has no gate of its own and relies on the step's declared consequences, and I did not trace Core's run-time gate.
- Whether a model's `core.run_node` value can carry the `replay` key. If it can, `verify` with a forged identity record would be an oracle for non-shown weighted attributes (see N4).
- Hash-collision handling beyond reading. `#used` covers every id minted in the run, so retired ids are never reused, and the probe found no counterexample.
- The full suites were not run. Only the narrow directories above were.

## Open questions or contradictions found

- The barrel comment in `framework/environments/index.ts` says `environmentScopeAllows` "is what a FluxNode's start checks its scope with", but nothing calls it (S1). Is phase 1 meant to enforce scope?
- `calibration.ts` says its constants are "carried over unchanged", but they come from the downstream web scorer, not from Core's pre-task matcher, so Core's own callers see a change (S8).
- `contracts/.../node/type.ts` says secret attributes are "never shown, hashed or stored". Core's own gateway bridge does store them (B2), and the contract's `secret_not_on_node` check forces the value onto the wire.
