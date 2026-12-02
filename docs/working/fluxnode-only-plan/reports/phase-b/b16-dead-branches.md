# B16: dead branches B8b left

Worker report, t1114 phase B. Tree: Core `C:/Users/osrs_/FluxStuff/fxwork/t1114/!FluxIQ`. I ran no git command that changes
anything; the git calls I did run were reads with `--no-optional-locks`. I edited only through the file tools and deleted only with `rm`.
Paths are relative to `packages/fluxiq/src` unless they say otherwise.

## Outcome

Done for all five "Still open" items in the B8b report. Each one was proved dead and removed. Two neighbouring dead branches in the
evidence loop went too: the planning loop (`planning`) and the candidate submission keying in the repeat guard. Some dead code is
left on purpose, with the reason for each, under "Open questions".

Results: `tsc` finds 0 errors in the whole package. The structure audit has 0 engine-entry violations; its exit is 1 because of
2 failures, both in `service/fluxnode/tests/` (B13/B14 paths). In vitest, every directory I changed passes, apart from 5
`runtime/llm` failures that B8b had already logged and 1 carry-on failure in B14's code path. All of them are listed below.

## How deadness was proved

For each symbol I took every word-boundary match across Core's `packages/`, `apps/`, `scripts/` and the downstream `domain/`,
`apps/`, `packages/` and `scripts/` (ripgrep, with `node_modules`, `dist` and build output left out). Then I traced each match:
imports, call sites, object spreads that could carry a field, dynamic imports, and settings and metadata reads. Then `tsc`
over the whole package. Persisted data is never read in a way that can crash. Where a stored record or a host option loses its
reader, it is ignored.

## What changed and why

### 1. Candidate branch in the evidence loop (`discoveryOnly`, stall-redirect `authoringMode: "candidate"`)

- **Proof.** The only product caller that builds `AutomationStudioLlmEvidenceLoopInput` is
  `answer-first/attempt/round.ts:80`. It sets neither `discoveryOnly` nor `finishingTools` nor `planning`. Its spreads
  (`input.limits.loop` is `{ minToolCalls, budget }`; `observeAutomationStudioEvidenceLoop` and `signalled`) add none of
  them either. Nothing downstream passes them; the two domain tests that call the loop pass neither. Nothing sets
  `planning` since B8b removed the project supervisor.
- **Removed from the loop.**
  - The `discoveryOnly`, `finishingTools` and `planning` inputs (`runtime/llm/loop-configuration.ts`).
  - The candidate wrap-up: the five-decision window, the finishing tools kept running, the undo exemption and the
    candidate budget words (`loop-budget.ts`, header rewritten). Exported names that went:
    `AUTOMATION_STUDIO_LLM_EVIDENCE_LOOP_CANDIDATE_WRAP_UP_DECISIONS`,
    `AUTOMATION_STUDIO_LLM_EVIDENCE_CANDIDATE_FINISHING_TOOLS`, `CANDIDATE_FINISHING_TOOL_IDS`,
    `automationStudioLlmEvidenceFinishingToolIds`, `AutomationStudioLlmEvidenceFinishingTools`.
  - The candidate-only deadline admission (`prior-nodes/tool-admission.ts`: `deadline` and `deadlineExpired`), and the loop
    branch that read it, which was the only writer of `llm_evidence_loop.duration_limit`
    (`evidence-loop/final-decision-row.ts` now writes only `not_offered`).
  - An action batch still checks its own deadline (`evidence-loop.ts:725`). Its type now says so
    (`action-batch/gate.ts` and `run.ts`: `& { deadline: boolean }`).
  - The candidate and planning words in:
    - the answered-request note (`evidence-loop/answered-request.ts`, `decision-handlers/answered-request.ts`)
    - the stall redirect (`evidence-progress/stall-redirect.ts`: `authoringMode`, `candidate`, `finishing`, `forward`,
      `next`, `candidateCovered`, `untriedRoutes`, `planningInstruction`)
    - `redirect-facts.ts`, `refusal-run.ts`, `refused-repeat.ts`, `searching.ts`, `prior-nodes/admission.ts`
  - `loop-check.ts` no longer sets `fix`, `judges` or `accepted` (they came from `finishingTools` and `planning`).
- **Deleted modules.**
  - `runtime/llm/candidate-receipt/` (receipt, not-testable, test).
  - `repeat-guard/candidate-feedback.ts` and `repeat-guard/unchanged-standing.ts`.
  - `evidence-progress/planning-tools.ts`.
  - Their barrel lines.
- **Repeat guard (`repeat-guard/outcomes.ts`).** The outcome's `issues` and `standing` fields and the keying of
  `core.submit_candidate` on its Flow and standing revision are gone. Only `candidate-feedback.ts` read the fields, and no tool
  of that name exists outside tests. `resend-admission.ts` stays: answer-first's act gate writes its mark.
- **Kept, because something is still alive.** Loop detection's `fix`, `judges` and `accepted` stay
  (`repeat-guard/loop-detection/types.ts`). The downstream Lab's `packages/test-runner/src/loop-replay/read-steps.ts:224-226`
  sets them when it replays saved step logs through Core's detector. The comments now say so. The ladder test that drove
  them through a live loop now drives the detector directly.

### 2. Result-check provider resolver and the stored standing authorization

- **Proof.**
  - `AutomationStudioService.resultCheckProviderResolver` was assigned and never read.
  - Its only feeder was `programs/_shared/runtime.ts`, which wrapped `createAutomationStudioResultCheckProvider`. That and
    `reveal.ts` were the only code that ever built a `standing` key-use principal.
  - With them gone, nothing creates a standing principal. So `resolveStanding`, `automationStudioStandingResultCheckGrant`,
    the stored-record reader and the grant write path all served nothing.
  - No client sends `resultCheckAuthorization`. I found none in `apps/web`, the SDK, contracts or the extension.
- **Removed.**
  - The service option and field (`framework/automation-service/service.ts`).
  - All of `service/runtime-adaptation/` (its `result-check.ts` types, plus an orphaned `tests/reauthor-proposal.ts` that
    nothing imported).
  - All of `runtime/result-verification/check-authorization/`, with its tests, and its barrel line in
    `framework/automation-service/index.ts`.
  - `flow-settings-requests/stored-check-authorization.ts` and its test.
  - The grant and the metadata stripping in `programs/automation-studio/api/handlers/flows.ts` (save-flow and
    update-flow-settings), and the `checkAuthorization` parameter of `flow-settings-requests/update.ts`.
  - `flow-settings/result-check-settings.ts` and its test.
  - `check-schedule/configuration.ts`, and `automationStudioResultCheckShapeValue` in `check-schedule/settings.ts`.
  - In `programs/_shared/key-access/authority.ts`: `resolveStanding` and `SecretKeyStandingGrantResolver`. A standing
    principal is now refused at once (`if (principal.kind === "standing") return null`).
  - The resolver and `resolveStanding` wiring in `programs/_shared/runtime.ts`.
  - `project-parts/tests/repair-isolation-fixture.ts`: test support that no test imports, and the last place the option was
    passed.
- **Kept, because something still uses it.**
  - `AUTOMATION_STUDIO_RESULT_CHECK_DEFAULTS` and the schedule's types: `apps/web/.../flow-result-check-model.ts` imports them.
  - The `standing` kind in `SecretKeyUsePrincipal` (`programs/secret-keys/runtime/access/types.ts`) and the branches in
    `access.ts` that read it. `apps/web/src/server/connect/key-principal-authority.ts:9` compares
    `principal.kind === "standing"`. Removing the kind would break that file's typecheck, and `apps/**` is not mine.
- **Existing data.** A Flow that stored `trainingModeSettings.resultCheck.authorization` keeps it as metadata nothing reads.
  A request carrying `resultCheckAuthorization` is ignored, not refused. `flow-check-authorization.test.ts` was rewritten to
  pin both, through the real endpoints.

### 3. Training-mode settings

- **Proof.**
  - `trainingModeSettingsFromMetadata` was read only by tests.
  - Every export of `runtime/adaptation/training-modes.ts` was read only by tests and by the barrel: the behaviour, the
    invocation, approval, promotion and bootstrap-apply gates, the budget decision, and the stability, uncertainty and status
    summaries. The one exception was `AutomationStudioTrainingModeSettings`, used for two return types in `settings-readings.ts`.
- **Removed.**
  - `flow-settings/training-mode-settings.ts` and `runtime/adaptation/training-modes.ts`, with their barrel lines.
  - `framework/automation-service/tests/training-modes.test.ts`.
  - `trainingModeValue`, which became unread.
  - `approvalModeValue` now names its own union.
- **Data.** Stored `trainingModeSettings` stay as written. The merge, the two migrations and the panel's settings view still
  carry them. The migration tests now assert on the stored values. `permission-defaults.test.ts` pins the stored defaults
  and the adaptation policy; its rows for the removed gates went with them.

### 4. `reusableLlmContextFreshEvidenceSelector`

- **Proof.** The field was assigned in the constructor and in `bindReusableLlmContext`, and never read.
- **Removed.** The private field; `selectForFreshEvidence` from both host-configuration types; the bind-time requirement that
  it be a function; and `AutomationStudioReusableLlmContextFreshEvidenceInput` and `...Selection`
  (`service/reusable-context/contracts.ts`, `service.ts`).
- **Compatibility.** A host that still passes the selector has it ignored. `apps/web/src/lib/tests/fluxiq.test.ts` passes it
  through an untyped CJS host module, so it still binds. One Core test now pins that case.

### 5. `site-reset/words.ts`

- **Proof.** Only `action-permissions.ts:493` (`undoRefused`) and the words test read `AUTOMATION_STUDIO_SITE_RESET_WORDS`.
- **Removed.**
  - Every member but `undoRefused`. The test was rewritten for that one member.
  - That left `reset-answers/condition-words.ts` and `failed.ts` unread, so I deleted them. `can-meet.ts` stays, because
    `reset-admission/step/gaps.ts` uses it.

### Docs

`docs/architecture/package-boundaries.md`: under the FluxNode-only migration note, a new paragraph, "And what that left
driving nothing (t1114 B16)", lists the removed names.

`docs/architecture/automation-studio.md`: the standing-authorization section is replaced by a note saying it is gone and how
stored and sent records are treated, and the provider list now says the same.

`docs/architecture/automation-studio/llm-flow-bootstrap.md`: the candidate repeat-note and `selectForFreshEvidence`
passages now say both are retired.

I did not edit the historical working-doc reports.

## Commands run and observed results

- **Baseline typecheck, before any edit.**
  `node --max-old-space-size=8192 node_modules/typescript/bin/tsc --noEmit -p tsconfig.json` (in `packages/fluxiq`) printed
  `exit 0`, with 0 `error TS` lines.
- **Same command after all edits.** It printed `exit 0`, with 0 `error TS` lines. It ran twice: after the main edits, and
  after the last test edits.
- **`node scripts/structure-audit.mjs` (Core root).** `exit 1`, `2 violation(s) across 2 rule(s)`. No engine-entry violation.
  The two failures, both outside my paths:
  - `[directory-files] .../service/fluxnode/tests/: 26 source files exceeds the 25-file limit`
  - `[statement-packing] .../service/fluxnode/tests/b14-scratch-evidence-repeat.test.ts ... line 28`
- **`node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql src/runtime/llm`.**
  - parallel: `Test Files 6 failed | 299 passed (305)`, `Tests 12 failed | 2893 passed (2905)`.
  - real-sql: 1 passed.
  - Seven of the failures were mine: tests of the removed candidate keying (`standing-revision.test.ts` and
    `submission-key.test.ts`, deleted) and one `resend-admission.test.ts` case that relied on summary-blind keying (fixed).
  - The other five were already listed as failing in B8b's report (lines 223-224): `deepseek/tests/response-envelope.test.ts`,
    `evidence-loop/tests/authored-draft.test.ts` (3) and `loop-decision/tests/tool-schema.test.ts`. They are about the
    `action_batch` decision variant, and I did not touch the decision schema.
- **`vitest-groups --groups=parallel src/runtime/llm/repeat-guard`**, rerun after the fixes:
  `Test Files 20 passed (20)`, `Tests 166 passed (166)`.
- **`vitest-groups --groups=parallel,real-sql` over the other directories.** The directories: `service/answer-first`,
  `runtime/conversations`, `service/flow-settings`, `service/flow-settings-requests`, `service/project-parts`,
  `service/reusable-context`, `framework/automation-service/tests`, `programs/_shared`, `programs/automation-studio`,
  `programs/secret-keys`, `result-verification/check-schedule`, `bootstrap/site-reset`, `bootstrap/reset-answers`,
  `bootstrap/reset-admission`, `recording/gateway-trace/wiring`, and `src/tests/paired-client-permissions.test.ts`.
  - parallel: `Test Files 306 passed (306)`, `Tests 2069 passed (2069)`.
  - real-sql: `Test Files 1 failed | 171 passed (172)`, `Tests 1 failed | 968 passed (969)`.
  - The one failure is `programs/automation-studio/api/tests/answer-first-run-task-flow.test.ts`, "Carry on resumes a run
    the person stopped by its handle ...". It fails with
    `the resume was refused: {"code":"invalid_request","message":"That attempt is still going.",...,"code":"resume.live"}`
    at `answer-first/carry-on/carry-on.ts:41`.
  - Rerun alone, it failed the same way (deterministic, not a timeout).

## Not verified

- **Whether the carry-on failure is B14's.** The refusal comes from `answer-first/carry-on/` (`refused-words.ts` `live`).
  That directory is excluded from my brief, and B14 has it modified in the working tree (`carry-on.ts` touched at 06:23 today).
  My edits do not touch attempt state, the attempt store, carry-on or the FluxNode resume. I could not prove this against a
  clean baseline, because I may not stash or check out.
- **`apps/web` and the downstream extension.** I did not typecheck or test either. A word-boundary search of both for every
  removed name found none. The `fluxiq.test.ts` selector case binds through an untyped module.
- **No full suites, no live, browser or Lab runs.** None of this spends money.
- **No old project databases.** No migration or table changes, so there was no old project data to test against.

## Open questions or contradictions found

- **The `standing` principal kind.** To remove it and `access.ts`'s standing branches, `apps/web` must first drop
  `apps/web/src/server/connect/key-principal-authority.ts:9` (`if (principal.kind === "standing") return null;`). Today
  Core refuses a standing principal before that line could matter.
- **Candidate residue I left, and why.** Each is reached by no live tool, but each is outside the evidence loop's inputs or
  needs a wider change.
  - `recoverStall`. Its only setter was the candidate build; no answer-first caller sets it. The `recover` outcome runs
    through `stall-recovery.ts`, `ladder-top.ts`, `repeat-stall.ts`, `refused-repeat.ts`, `refusal-run.ts`, the evidence
    loop and `prior-nodes/settlement-context.ts`. That is a refactor of its own.
  - `context-window.ts` `currentFlow` / `AUTOMATION_STUDIO_LLM_EVIDENCE_CURRENT_FLOW_TOOL_ID` (keyed on
    `core.submit_candidate`), the submission wording in `harness-options/bootstrap-completion.ts:244-249`, and
    `core.current_flow` in `evidence-moves/evidence-that-moves.ts:16`.
  - The candidate tool words in `runtime/automation-activity/candidate/`, `decision-answer/`, `folded-test/`,
    `wording/core-tool.ts` and `ui/activity-*`. They may still be needed to render activity stored by older runs. That needs
    the lead's call.
  - `AutomationStudioLlmEvidenceLoopBudget.countCalls` and the loop's `callScope` (the subflow builder's). Nothing sets
    either, but `callScope` also flows into `harness-options/evidence-build-scope.ts` and the scope a domain reads.
  - The public subpath `fluxiq/automation/candidate-authoring` (`packages/fluxiq/package.json`, `tsconfig.base.json`),
    which B8b already noted. Outside my paths.
- **`update-flow-settings` no longer strips a client-sent `trainingModeSettings.resultCheck.authorization`.** Nothing reads
  that record now, so it is inert. If result checking with nobody watching ever comes back, it needs a fresh grant design and
  must not trust records stored in the meantime.
