# B8b: retire the second ways into the engine, and lock it with a rule

Worker report, t1114 phase B. Tree: Core `C:/Users/osrs_/FluxStuff/fxwork/t1114/!FluxIQ`. I ran no git command that
changes anything; every git call was a read with `--no-optional-locks`. Repository edits went through Edit/Write and
deletions through `rm`. Three restorations of files I had deleted copied the original file back byte for byte with `cp`.

## Outcome

Partial. Every owned work item is done, and the "engine entry" rule is in place with zero violations and no baseline.
Two acceptance checks still each report one failure, both in files this brief does not own; the exact fixes are under
"Fixes for others". Nine tests fail that already failed before this work; they are listed in "Commands run".

The lead must decide one thing first: **a client's bare FluxNode resume does not carry an attempt on.** Removing the
`carry-on-task-attempt` endpoint removed the only product code that wrapped a resume in the carry-on decision. Without
that wrapper, a resume starts a new attempt and spends a fresh run's purse. I restored the decision itself
(`answer-first/carry-on/carry-on.ts`). Wiring the FluxNode service's resume through it is in B13's paths, so I could
not do it. The details are in the first item of "Fixes for others".

## What changed and why

### 1. runRuntimeSession, startRuntimeSession and the legacy build loop retired

- `framework/automation-service/service.ts`
  - `generateFlowBootstrapAdaptationInternal(input, answerFirst?)` now runs only the answer-first attempt, inside its
    recording. Gone: the evidence-guided and single-call legacy branches, the repair-brief and cost-left parameters,
    and the extend, pending and incomplete-draft paths.
  - The public `startRuntimeSession` is now the private
    `openRunSession({ projectId, flowId, runId, metadata })`. Two callers use it: answer-first's
    `stores.openSession` and the trial collaborators.
  - Deleted: `runRuntimeSession`, `resolveRuntimeAdaptationContext`, `recoveryPorts`,
    `maybePromoteRuntimeAdaptation`, `rerunAfterRepair`, `cancelRuntimeSession`, `reusableLlmContextForFreshEvidence`,
    `materializeRecordingDerivedFlow`/`Document`, the `incompleteDrafts` field, and two re-exports
    (`normalizeAutomationStudioRuntimeInterventionMode`, `AutomationStudioRuntimeAdaptationContext`).
- Ports renamed:
  - `trial-ports/collaborators.ts` and `trial-ports/environment.ts`: `startRuntimeSession` is now `openRunSession`.
  - `runtime-session/admission.ts`: the port is now `openSession`. `project-parts/run/driving-gate.ts`, the admission
    test and the trial-ports fake follow.
- **How deadness was proved.** A TypeScript compiler-API walk checked reachability symbol by symbol, not file by file.
  - Nodes: every top-level declaration, plus each `AutomationStudioService` member.
  - Edges: every resolved identifier reference, including aliases, `await import()` destructuring and shorthand
    properties.
  - Roots: every external `fluxiq/*` import from Core's apps and packages, plus the downstream extension and the CLI
    bin.
  - It ran twice, once with `service.ts`'s old edges and once after the edit. The difference is what the edit
    newly cut off.
- **Deletions.**
  - 652 source files and barrels: what the edit cut off, plus the plumbing B8a listed that was already dead.
  - About 81 barrels edited.
  - About 760 tests whose subject is gone.
  - Grouped list under "Removed paths"; the full list is in `b8b-retire-and-rule.removed.txt` beside this report.
- **Trimmed files.** Partly dead files keep only what live code reads. Each has a new header saying what is left and
  why (for example `recovery/context.ts`, `result-verification/verify.ts`, `run-record.ts`, `run-outcome.ts`,
  `build-test/judge.ts`, `refuted-result/`, `reset-settlement/words.ts`, `step/gaps.ts`, `runtime-exploration.ts`,
  `runtime-adaptation/result-check.ts`, `offline-trial/contracts.ts`, `candidate/contracts.ts`).
- **Restored after deletion, because live code still needed them:**
  - `runtime/adaptation/live-patch/refusal-reasons.ts`: the domain binding types need it.
  - `flow-settings/training-mode-settings.ts`: only its tests read it now, which its barrel line says.
  - `answer-first/carry-on/{carry-on,answer,attempt-acts,refused-words}.ts`: the carry-on decision, and the barrel
    exports for it. The static walk found nothing in product code reaching it, which is true, since only the deleted
    endpoint called it. But it is how a resumed run goes on as the same attempt, and B13's evidence-import-bind test
    calls it. Restoring it cleared the `tsc` error in that test, and the test passes.

### 2. Run-again and carry-on endpoints removed

- Deleted: the handlers `handlers/task/attempt-carry-on.ts` and `attempt-run-again.ts` with their route tests, and
  `conversation-requests/run-task-again.ts` and `carry-on-task-attempt.ts` (both were untracked before B8b).
- The run-again press (`answer-first/run-again/run-again.ts`, `answer.ts`, `refused-words.ts`) is gone. Its hold and
  goal words stay, because the attempt reads them.
- Edited to drop the two endpoints: `handlers/task/index.ts`, `llm-generation.ts`, `conversation-requests/index.ts`,
  `api-contracts` `endpoints.ts` and `task-attempt.ts`, `server/program-route/program-route.ts` (the paired list and
  narrowers) and its test, and `consequence-overrides.ts`.
- The IAM and assistant-tool catalogs were regenerated (`FLUXIQ_REGENERATE_IAM_CATALOG`,
  `FLUXIQ_REGENERATE_ASSISTANT_TOOLS`). This rewrote the generated file `packages/contracts/src/iam/actions.generated.ts`.
- The read endpoints stay. `get-task-known-flow` is still called by
  `runtime/conversations/commands/answer-first/known-flow.ts`.
- `task-attempt-wiring` now asserts that the presses are not endpoints.
- `answer-first-run-task-flow` now carries on by resuming the FluxNode run inside `automationStudioAnswerFirstCarryOn`,
  and asserts the same attempt goes on with budget = old + added.

### 3. B8a fixes

- `public/index.ts:10`: the dead `runAutomationStudioRecordedTraceSession` export is gone.
- apps/web route tests:
  - `route.test.ts`: allowlist and classifications updated; the GET example is now `get-runtime-build-identity`; a new
    `it.each` checks that `run-runtime-session`, `carry-on-task-attempt`, `run-task-again` and `run-project-part` are
    refused.
  - `route-drain.test.ts`: uses `append-turn` and `answer-ask`.
  - `route-domain-gate.test.ts`: uses `append-turn` and `rename-task`.
- `hold-control.ts`: the comment now names the FluxNode run control `runs/{id}/control` (`take_over`).
- `config.mjs`:
  - the stale `candidate-start-hook` domain-reading exception and the `recovery/context.ts` selector exception are gone;
  - so are the `reachBoundaries` sources for deleted files;
  - `automationAddressExceptions` is now `[]`.
- Not done: `stall-redirect.ts:148` `authoringMode: "candidate"` (see "Open questions").

### 4. Environment-neutral DOMAIN_LEAD

`prompt.ts` now reads: "What follows is what the attempt you start is told about the environment it works in. You do
not see that environment here and need not look at it: the attempt does that." The three tests that pin it were
updated:

- `service-bootstrap/tests/domain-instructions.test.ts`
- `conversations/instructions/tests/domain-instructions.test.ts`
- `recorded-chat-requests.test.ts`

### 5. The four named tests

- `register.test.ts` and `project-chat.test.ts` now expect the product's `**Title**: why` step format.
- `panel-assistant.test.ts` and `managed-hosts.test.ts` needed no change.
- All 33 tests in the four files pass.
- Four more test files in my paths failed on the same em-dash-to-colon wording change (committed in t1107, 2026-11-28):
  `automation-activity/tests/{wording,decision-words,refused-call,call-context}.test.ts`. Their expectations now use
  the colon form, and they pass.

### 6. The rule

- **The option.** `restricted-references.mjs` gains a per-entry `tests: false`.
  - With it, the entry skips test code: `.test.`/`.spec.` files, and any path under a `CONFIG.testRootDirNames`
    segment (default `tests`).
  - Without it, an entry reads tests too, as before. The provider entries still do, since a test that reaches a
    provider spends money.
  - The doc comments say so.
- **The entry.** `config.mjs` gains the "engine entry" entry (see "The rule entry").
- **Browser entries.** `config.mjs` also lists `packages/sdk/src/client.ts` and `packages/contracts/src/connection.ts`.
- **Rule tests** (`rules/tests/restricted-references.test.mjs`):
  - A `tests: false` case.
  - A config-driven case: for every configured entry, it plants a second caller outside the allow list. Each name is
    planted as `target.<name>`, and each string both as a call argument and as a route path.
  - It asserts each planted caller is a `fail`, never a ratchet. It also asserts that allowed paths give 0 findings,
    and that a test file is counted only when the entry's `tests` flag says so.
  - A check that every pattern is plantable.

### 7. Docs

- `docs/fluxnodes/guides/chat-runs.md`: "Run again and Carry on" now describes:
  - starting by name, and resuming inside the carry-on decision;
  - the open gap: the FluxNode service's own resume does not enter that decision yet.
- `docs/architecture/client-gateway.md`: updated for the removed endpoints.
- `docs/architecture/package-boundaries.md`: new paragraph "Then removed too (t1114 B8b)".
- `llm-flow-bootstrap.md` and `automation-studio.md`: history notes.

### 8. Other tests fixed, and two deleted

- **Read a field that moved.** `llm/domain-instructions/tests/{examples,guidance}-binding.test.ts` read the service's
  old `llmEvidenceRuntime` field. B4's runtime-selection slots replaced it with `slots.evidence`, and the tests now
  read that.
- **Scanned lists that pointed at deleted files.**
  - `llm/harness/tests/explored-evidence-label.test.ts` listed the deleted `recovery/annotation/exploration.ts` among
    its scanned files. It now lists the kept `recovery/context.ts`.
  - `plan/tests/issue-feedback-words.test.ts` expected `flow_script.way_out_accepts` and the `subflow.*` codes, but
    the deleted script-statement and part-submission code raised them. It now pins a code still raised. The test
    still holds any `subflow.*` code that is raised again.
- **Pinned branches that are gone.**
  - `answer-first/apply-proven/tests/old-modes.test.ts` pinned an `if (authoringMode === "answer-first")` branch in
    `service.ts`. That branch is gone, because answer-first is the only path.
  - `trial-ports/tests/{fakes,environment}` follow the `openRunSession` rename.
- **Deleted: `service-bootstrap/tests/creation-spend.test.ts`.** Its two remaining cases drove the deleted
  refuted-result repair parameters.
- **Deleted: `reset-answers/tests/refusal-tools.test.ts`.** Every refusal site it scans for went with the legacy site
  reset (the ledger, baselines, undo and admission). With no sites left, only a vacuous pass remained.
- **Empty directories.** Deletions left empty directories under `packages/fluxiq/src`, and I removed them.

## Commands run and observed results

**Typecheck of `packages/fluxiq`**

- Command: `node --max-old-space-size=8192 node_modules/typescript/bin/tsc --noEmit -p tsconfig.json`, run in
  `packages/fluxiq`.
- Result: exit 0, 0 errors (this includes tests).
- The earlier run's only error, in B13's evidence-import-bind test, cleared once the carry-on decision was restored.

**Web check**

- Command: `pnpm --filter @fluxiq/web check`
- Result: exit 2, with one error.
- The error: `src/features/automation-studio/conversation/capabilities/tests/core-contract-world.ts(231,31): error TS2551: Property 'startRuntimeSession' does not exist on type 'AutomationStudioService'`.
- That file is not owned here. The fix is under "Fixes for others".

**apps/web route tests**

- Command: `npx vitest run src/app/api/programs`, run in `apps/web`. I rebuilt the Core libraries first with
  `pnpm --filter @fluxiq/contracts --filter fluxiq --filter @fluxiq/ui-components build` (exit 0), because the web
  vitest refuses a library build that lags its source.
- Result: 13 files and 220 tests passed.

**Structure audit**

- Command: `node scripts/structure-audit.mjs`
- Result: exit 1. There are 0 engine-entry violations and 1 violation in total.
- The violation: `[imports] packages/fluxiq/src/framework/automation-service/service/fluxnode/outputs/stored-rows.ts ... "../../trial-ports/collaborator-registry.ts" at line 9`. This file is in B13's paths; the fix is below.
- The audit also says "16 baseline entries can be lowered". I did not run `pnpm structure:baseline`, because the
  baseline is not mine.

**Rule tests**

- `node --test scripts/structure-audit/rules/tests/restricted-references.test.mjs`: 17 tests, all pass.
- `node --test scripts/structure-audit/rules/tests/*.test.mjs scripts/structure-audit/tests/*.test.mjs`: 336 tests,
  all pass.

**Broad vitest run**

- Command: `npx vitest run src/framework/automation-service src/runtime src/programs src/server/program-route src/server/drain src/api-contracts src/platform/iam src/framework/persistence/automation/project src/flows/authoring/model/authoring-mode`, run in `packages/fluxiq`.
- Result: 4521 files and 13697 tests; 13633 passed, 57 failed and 7 pending.
- A Core library build ran at the same time, and its clean step emptied `dist`. The 13 `recordings/process-restart`
  failures, the `claim-restart` failure and the four `admission` failures all passed when rerun on their own. Three
  more files had been moved during the run (ENOENT).

**Rerun of the failed files on their own**

- Result: 86 files and 263 tests, 38 failed.
- I fixed the failures this work caused, and the ones in my paths with a plain cause (items 5 and 8).

**Final rerun**

- Scope: the failing files plus all of `answer-first`, `automation-activity` and `flow-authoring/bootstrap`, plus
  `fluxnode/tests/evidence-import-bind.test.ts`.
- Result: 1073 files and 3574 tests; 3562 passed, 10 failed and 2 pending.
- One of the 10 failures was `issue-feedback-words`, which was then fixed: its rerun gave 4 of 4 passed.
- That leaves 9 failures. Each one was already failing before B8b: the subject changed in a commit after the test's
  last commit, and none of them touch what B8b changed. They are:
  - `runtime/tests/client-gateway-transport-progress.test.ts`: it expects "Waiting for the new tab to load", and the
    product now says "new destination", from the environment-neutral wording work.
  - `llm/deepseek/tests/response-envelope.test.ts`: the decision kinds now include `action_batch`.
  - `llm/evidence-loop/tests/authored-draft.test.ts` (3 failures) and `llm/loop-decision/tests/tool-schema.test.ts`
    (1): the decision schema's variants no longer carry `properties.toolId.const`. That schema last changed in
    bc7be576c (11-28), after these tests' last commit.
  - `flow-authoring/bootstrap/authoring/tests/candidate-loops.test.ts`: "repeat most" has no maximum since the no-limit
    rule (t1056), so the expected "from 1 to 10000" now reads "from 1".
  - `persistence/.../tests/runtime-stream-store.test.ts`: dataset summaries now carry
    `sourceCaptureCount`/`sourceState`.
  - `persistence/.../schema/tests/runtime-run-interrupted-status.test.ts`: migration 0024 loses the
    `dataset_captures_run_delete` trigger, and possibly a second one (24 triggers before, 22 after).
- Nothing in `framework/persistence` schema was changed in this tree.

## Not verified

- **No live, browser or Lab run.** Nothing here spends money; all checks are static or provider-free.
- **Downstream extension not checked.** I did not typecheck or test the extension repository against this Core tree.
  The downstream items below are from reading, not from a run.
- **Full suites not run.** `pnpm check`, `pnpm test`, `pnpm build` and Core's whole vitest run were not run; only the
  directories above.
- **Other packages not tested.** `packages/contracts` and `packages/sdk` tests were not run; I changed only the
  generated IAM catalog there.
- **Old candidate-verification databases.** A project that applied `0029_candidate_verification_receipts_v1` keeps
  its `candidate_verification_attempts` table and ledger row. The migration runner ignores ledger ids it does not know
  (`schema-migrations.ts` matches only the migrations it is given), so such a project still opens. I read that code;
  I did not test it against a real old database.
- **The static walk does not see runtime-only entry.** A symbol entered only through a dynamic name would look dead.
  The carry-on decision is the case I found by its consequence: the behaviour stopped while the code stayed
  type-clean.

## Open questions or contradictions found

- **The carry-on wiring (decision for the lead).** Before B8b, "carry on" was the endpoint, which ran the carry-on
  decision around a FluxNode resume. The brief's design is that the client resumes the run itself. But
  `create-fluxnode-service`/`target-of.ts` resume with the same inputs and context and never enter the decision. So the
  attempt store, the purse (left + added) and the act record do not carry over.
  - I observed it: the resume-only version of the test ended `achieved` under a new attempt id.
  - The decision is restored and tested. The resume path should call `automationStudioAnswerFirstCarryOn` around the
    resumed attempt.
  - The deleted request is the recipe: claim the attempt, then resume the run by its handle inside the decision's
    `run`, holding until the run ends.
- **Run again.** It is now just a start by name, which is a new attempt of the task. The run-again hold (kept
  options, task model) is now entered only by tests (`later-attempts.ts`). If a press must still keep the attempt's
  caller options, the FluxNode start would need the same treatment.
- **Stall redirect.** `stall-redirect.ts:148` still sets `authoringMode: "candidate"`, and the evidence loop still has
  the `discoveryOnly` candidate mode. This is live code in `runtime/llm/evidence-loop`, which answer-first runs.
  Proving the candidate branch is never taken needs a trace of the attempt's options, so I left it.
- **Settings and helpers that now drive nothing (lead decision).**
  - `resultCheckProviderResolver` (option and field) and the stored standing result-check authorization: no engine
    path reads them, though the settings UI still writes them.
  - Training-mode settings: only their tests read them.
  - `reusableLlmContextFreshEvidenceSelector`: never called.
  - `site-reset/words.ts`: every member but `undoRefused` is now unread.
  - `plan/issue-feedback.ts`: keeps entries for codes no longer raised. The file reads as binary to grep, so I did not
    edit it.
- **Public subpath.** `fluxiq/automation/candidate-authoring` stays exported. Removing it needs edits to
  `package.json` exports and `tsconfig.base` paths.
- **Partly dead files remain.** 33 files keep some unreachable declarations; the last walk listed them. Code that was
  dead before B8b and outside its scope was not touched: role-routing ladder, view-channel, deepseek,
  model-presentation, platform, persistence, data-graph.
- **Coverage lost with deleted tests.** Some deleted tests drove kept subjects through a removed door, so those
  subjects lose that coverage until someone rewrites the tests over FluxNode runs. The subjects:
  - datasets service wiring
  - run-detail reader
  - project-parts
  - conversation parking
  - instruction-led service
  - late action-result wiring
  - answer-first driven tests

## Removed paths

Full list: `b8b-retire-and-rule.removed.txt`. Counts are files.

| Area | Files |
| --- | --- |
| `runtime/flow-authoring/bootstrap` (legacy candidate build, pre-check, evidence-guided, single-call, repair, site-reset ledger/baselines/undo/admission, script statements) | 203 |
| `runtime/result-verification` (refuted-no, agreement, located-defects, computed-facts, standing-no, build-test, build-yes-hold, request-rows, check-schedule and smaller) | about 150 |
| `runtime/project-agents` (supervisor, dispatch, contracts, single-subflow, amendment, record, brief-defaults, stop-reason, attribution) | about 89 |
| `runtime/adaptation/recovery` | 48 |
| `framework/automation-service/service/runtime-adaptation` | 21 |
| `framework/automation-service/service/runtime-session` (legacy run parts) | 14 |
| `framework/automation-service/service/answer-first` (the run-again press, held grants, recovery ground, start-build, saved-state, attempt-in-flight track) | 8 |
| `framework/automation-service/service/subflow-trial` | 9 (whole module) |
| `framework/automation-service/service/project-build-ending` | 9 |
| `framework/automation-service/service/flow-bootstrap-commands` | 9 |
| `framework/automation-service/legacy-envelope` | whole module |
| Smaller groups:<br>- `runtime/automation-activity/project`<br>- `runtime/answer-first/act-record`<br>- `runtime/adaptation/exploration-reduction`<br>- `runtime/llm/purse`<br>- `runtime/recording/gateway-trace` parts<br>- `framework/persistence/automation/project/candidate-verification`<br>- `runtime/conversations/fluxnodes` (pressed-run, resume-run, run-of-attempt)<br>- `offline-trial` (run, subflow-run, evidence-result)<br>- `candidate-failure` parts<br>- `adaptations` | the rest |
| Endpoints: `attempt-carry-on.ts`, `attempt-run-again.ts`, `conversation-requests/run-task-again.ts`, `carry-on-task-attempt.ts`, and their route tests | 4 plus tests |
| Tests whose subjects are gone | about 760 |

## Kept modules and users

Non-test importers outside each module, from an import scan of the current tree.

| Kept module | Who still uses it |
| --- | --- |
| `service/candidate-trial` | answer-first `flow-run` and `offline-engine`; `offline-trial` (contracts, state); `project-parts/run`; `trial-ports/environment.ts`; the automation-service barrel |
| `service/offline-trial` | answer-first `offline-engine`; `recorded-trace-session` (contracts, lifecycle); the automation-service barrel |
| `service/candidate-failure` | `runtime/conversations/commands`; the service barrel |
| `service/project-build-ending` (only the Unrepeated part) | `runtime/conversations/commands` |
| `service/candidate-drafts` | answer-first `apply-proven`, `attempt`, `flow-run`; `flow-bootstrap-commands/generation`; the service barrel |
| `runtime/project-agents` (what is left) | `candidate-trial` (contracts, run); `fluxnode/hosts`; `project-parts/run`; `runtime-session/admission.ts`; `trial-ports`; `programs/_shared/runtime.ts`; `server/cli/run-dev.ts`; the automation-service barrel |
| `service/runtime-adaptation` (what is left) | `service.ts` |
| `service/runtime-session` | `service.ts`; answer-first `offline-engine`; `conversation-requests/run-links.ts`; `project-parts` (graphs, project-parts, run); `trial-ports` |
| `runtime/adaptation/recovery` (what is left) | `service.ts`; answer-first `flow-run`; `durable-behavior`; `llm/harness`; `llm/harness-options`; `result-verification/result-summary.ts`; the automation-service barrel |
| `runtime/result-verification` (what is left) | answer-first (attempt, attempt-store, completion, flow-run, offline-engine, result*, rows, task-memory, trail, witnesses and more); `candidate-trial`; `end-view`; `flow-bootstrap-commands/contracts.ts`; flow-settings; `fluxnode/events`; `project-parts/repair`; `summaries`; `trial-ports/environment.ts`; `programs/_shared/key-access`; `runtime/answer-first`; `flow-authoring/bootstrap`; `llm/evidence-loop`; `llm/harness*`; `llm/node-tools` |
| `answer-first/carry-on` (restored decision, plus hold and opening) | `attempt/ceiling.ts`; `attempt/run-attempt.ts`; `attempt/state.ts`; `caller/held.ts`; `task-model/resolve.ts`; and, for the decision itself, tests only (B13's evidence-import-bind, answer-first-run-task-flow) until the FluxNode resume calls it |
| `flow-authoring/bootstrap/candidate` | answer-first (attempt, draft-assembly, offline-engine); `candidate-drafts`; `candidate-trial`; `flow-bootstrap-commands`; `offline-trial/contracts.ts`; `project-parts/draft-parts.ts` |
| `flow-authoring/bootstrap/site-reset` | `candidate-trial/landed-acts.ts`; `project-parts/run`; `action-permissions.ts` (only `undoRefused`) |
| `flow-authoring/bootstrap/trial-change` | `candidate-trial` (run, summary); `result-verification/contracts` |
| `flow-authoring/bootstrap/reset-admission` | `candidate-trial/landed-acts.ts`; `llm/harness-options` |
| `service/command-execution` | `service.ts` |
| `service/project-parts` | `flows/executable/outline`; answer-first `attempt`; the service barrel |

## The rule entry

```js
{
  name: "engine entry",
  names: [/^generateFlowBootstrapAdaptation$/, /^runRuntimeSession$/, /^startRuntimeSession$/],
  strings: [ /(?:^|\/)<endpoint>(?:$|[/?#])/ for each of:
    generate-flow-bootstrap-adaptation, cancel-flow-bootstrap, get-flow-bootstrap-generation-readiness,
    get-flow-bootstrap-failure, start-runtime-session, run-runtime-session, cancel-runtime-session,
    pause-runtime-session, resume-runtime-session, get-runtime-run-control, run-project-part,
    replay-policy-against-recording, run-task-again, carry-on-task-attempt ],
  allow: [
    "packages/fluxiq/src/framework/automation-service/service/fluxnode",
    "packages/fluxiq/src/framework/automation-service/service.ts"
  ],
  tests: false,
  reason: "FluxNodes are the only way into FluxIQ Core's build and run engine (user, 2026-11-30) ...",
  remedy: "Start, resume or stop a FluxNode run instead ..."
}
```

- **`tests: false`.** Tests are left out, because tests drive the service's build directly, as the engine's own tests
  must. Only product code is held to the FluxNode service. A test that calls a retired name fails `tsc` instead.
- **Allow list.** `service.ts` is allowed because it defines the method. The only product caller is
  `service/fluxnode/run-fluxnode.ts:157`.
- **Current state.** Zero violations and no baseline.
- **Proved by planting.** The rule test plants a second caller for every name and string, and each one fails.
- **Literals in `config.mjs`.** The endpoint strings are written as regex literals, so `config.mjs` itself names no
  endpoint in a string.
- **One string that does not match.** `runtime/llm/provider-task/preflight.ts:61` compares a metadata source string
  `"generateFlowBootstrapAdaptation"`. That is a string, not a name read, and the rule's endpoint strings do not match
  it.

## Fixes for others

**Lead / B13 (service/fluxnode)**

1. **Carry-on wiring.** Make the FluxNode resume of an attempt's run go through `automationStudioAnswerFirstCarryOn`
   (`answer-first/carry-on/index.ts`, now restored). Call it with `{ projectId, attemptId, addUsd }` and a `run` that
   resumes the run and holds until it ends. Without it, a client's resume is a new attempt. Recipe: the deleted
   `conversation-requests/carry-on-task-attempt.ts`. The working pattern is in
   `answer-first-run-task-flow.test.ts` ("Carry on ...") and B13's own evidence-import-bind test.
2. **Barrel import.** `service/fluxnode/outputs/stored-rows.ts:9` imports `"../../trial-ports/collaborator-registry.ts"`.
   The imports rule wants `"../../trial-ports/index.ts"`, because the cycle that justified the direct import is gone.
   This is the audit's one violation.
3. **Stale comments.** Comments in `service/fluxnode/` that point at the deleted `flow-bootstrap-requests/generate.ts`
   should name `run-fluxnode.ts`.

**Core, not owned here**

- **The web check's one error.**
  `apps/web/src/features/automation-studio/conversation/capabilities/tests/core-contract-world.ts:231` calls
  `service.startRuntimeSession`. Replace it with
  `AutomationStudioServiceTrialCollaboratorRegistry.of(service)!.openRunSession({ projectId, flowId, runId, metadata: {} })`,
  as `run-example.ts` does, or start a FluxNode run. `capabilities/contract.ts:22` also names `startRuntimeSession` in
  a comment.
- **Unused contracts.** `packages/contracts`: `carryOnTaskAttemptInput` and `runTaskAgainInput`, and the money-fields
  test that lists them, are now unused.
- **Pre-existing failures.** The 9 pre-existing test failures listed under "Commands run" belong to whoever owns each
  recent wording, schema or dataset change.

**Downstream extension (this repository)**

- **Mirror the rule.** `scripts/structure-audit/rules/restricted-references.mjs` and its test changed, so
  core-mirror will flag the copy. Mirror it and add a downstream engine-entry entry.
- **Domain tests that call `runRuntimeSession`.** They need to run FluxNodes instead:
  - `domain/src/runtime/tests/*carried-*repair*`
  - the paging-progress playback tests
  - the io tests (required-context and others)
- **Extension e2e specs.** `apps/extension` e2e specs `cancel-run` and `cancel-build` use the removed run and build
  endpoints.
- **Test-runner probes.** The test-runner `server-probe` tests probe removed endpoints.
- **Lab items.** The Lab items B8a listed still apply.
