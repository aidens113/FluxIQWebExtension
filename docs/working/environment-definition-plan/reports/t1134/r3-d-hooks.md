# r3-d-hooks: the evidence hooks environments lacked (G2, G22), the dead full capture, the retired tool's texts

## Outcome

Built every G2 hook Core still calls, as defaults from the view. No definition hook was needed, so `K/environment-nodes/definition/hooks/**` was not created and `definition.ts` needs no line.

The main finding: **the before and after of an environment's run were never read** (a judge saw only the views its trail happened to hold). Core's witness look (`core.attempt_look.N`) calls `core.show_more` with no range, and the environment answered only ids opening `initial.`, so every look was refused `core.show_more.invalid`. Fixed.

## What changed and why (`E/evidence/hooks/`)

- **`look/`** Core's own look (`move: "core"`, not an opening call) is answered with the newest view as text with no ids. It presents nothing. Presenting it would have let a call act on a view the model never read: the before look runs between the model's decision and its act. The end look needs no signal of its own.
- **`judge/`** `projectJudgeEvidence`, `judgeEvidenceVersion: 1` (a restart keeps the before state; Core holds a yes only on a named gap). State = the whole view; a state with no view is a gap. Call = what it answered besides its view and rows; data = counts and columns. A saved Flow's step = its plain outputs only, since a row may carry an identity record.
- **`call-words/`** `describeCall`: `target` (shown `quoted`, else `value` attributes; screened; a control the call took away keeps its words while its run's views live), `text` (one text parameter, only into nodes looked up and holding nothing secret), `wouldRunWith` (equal to the answer's `draft.ranWith.parameters`). The judge's trail now names each act's control.
- **`continuation/`** `validateActionContinuation`: each remaining target must read the same on its line before and after, and still resolve. Otherwise the batch stops.
- **`evidence-runtime.ts`** binds these. A question Core asks without waiting never looks an id up before a call has read the run back: that would start the run anew over what a restarted host left.
- **`judge-evidence/`** `page-of.ts` recognises an environment's text view (`view` alone or beside Core's `settled`; a row's `view` column is not one). `page-views.ts` and `summary.ts` do not show again a view the summary already states.
- **`view-channel/` deleted** with its line. Hidden nodes stay out of the judge's capture too (standing decision). Its two node-reference tests and the no-look tests moved to `evidence/tests/node-references.test.ts`; `never-shown` and `run-views-wiring` no longer use `fullPage`.
- **Retired texts**: `tool-failure.ts`, `did-not-work.ts`, `evidence-loop/answered-request.ts` and its caller `decision-handlers/answered-request.ts` (`splitPage` was always empty: `view-channel/projection.ts` returns `split: new Map()`), `split-page.test.ts`, `flow-authoring.md`. `environments.md`: the view channel paragraph replaced by what the hooks do.

## G2 hooks with no caller (not implemented, on purpose)

`git grep` over `packages` and `apps`: nothing in Core reads `observeResult`, `startState`, `classifyRefusal`, `rowContextKeys`, `stateDigestsOnCalls`, `captureStateDigest` or `clearedControlHandles` **of a binding**. `flowScriptExamples` and `flowScriptGuidance` are validated at bind and put in no request. Stage-pinned `harnessOptions` are never offered (no caller resolves a stage). What each was for is served: result check and start state by the look above, refusals by codes, recovery by `core.run_node`. The web should not port them. `readRowsKey` must stay undeclared: an environment's evidence holds a preview, and Core reads the kept rows from the capture first.

## G22

The producer is missing (no caller of `automationStudioLlmRerunCapture` outside tests), so a prior call of an environment would read `unproven` (`capture_missing`, then `authority_unavailable`). It costs nothing: `core.run_nodes` is offered only with `rerunAuthority`, which `execution-authority/create.ts` builds and no production loop passes (`service.ts:1452` takes `permissions` alone, `round.ts` sets none). It is offered to no client, the web included. Not fixed; a producer would be dead code until that wiring exists.

## Exact changes needed outside my paths

1. **Lasting acts (act record), found defect.** `C/runtime/answer-first/act-record/identity/target-keys.ts`: an identity record is read as a plain input, position included. Observed with the real function: the same Pay at `area.y` 400 and 520 gives no common key ("moved matches: false"), so a later attempt that explores a moved layout does not know a landed act. `flattened` should read `{ attributes }` in a target slot (nested too) as the fingerprint, and a fingerprint compared by the environment's weights, since `path` moves as well as `area`.
2. **Replay judge's step views.** `E/host-runtime/host-runtime.ts` `captureStateSnapshot` keeps no summary, so a replay's trail shows no view between start and end. Add `summary: { view: environmentPassiveViewText(session.view, environment.attributes) }` (no id, ref, secret or hidden node); the judge's page reader already takes it.
3. Dead after this: `run-views.ts` `fullView`, the `"full"` showing in `run-views/{types,encode,decode}.ts`, `EnvironmentViewSession.showFull`, `renderEnvironmentView`'s `full`, `environments.md:176` "and a full capture"; `C/runtime/llm/view-channel/{tool,description,tool-id}.ts` and `pageChannel`/`fullPage` once the web stops declaring it; the hooks above in `harness-options/binding.ts`.
4. `service/answer-first/completion/refused-words.ts:18` still tells a model to call `core.full_page` (and its test, `looked-evidence.test.ts:114`): drop that clause (another lane's).
5. `C/runtime/automation-activity/wording/action.ts`: an action word Core knows no verb for is said by its node's name with no control. Use `words.target` there.

## Commands run and observed results

See the end of this file; every heavy step ran through the slot as `t1134-r3d` (the gate refuses a second job named `t1134`).
