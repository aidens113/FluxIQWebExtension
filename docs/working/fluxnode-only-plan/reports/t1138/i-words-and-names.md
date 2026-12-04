# i-words-and-names (t1138): no words for a retired tool; the task row names its FluxNode

## Outcome

Partial. All edits are written; no check has run. My gated job (label `t1138-i`) sat in the heavy gate's queue for about two
hours behind `t1134-a`, `t1134-b`, `t1131-r5-lastb` and `t1138-h` and never started, so I stopped it rather than leave it to run
unwatched later. Nothing below is proven by a command.

## What was wrong and why

1. `refused-words.ts` told the model to call `core.full_page`. This branch's page channel binding already offers no such tool
   (`view-channel/binding.ts`: "Neither changes delivery or offers a tool"), so the model was told to call a tool it is refused.
   t1134's tree has already removed the other mentions (`did-not-work.ts`, `answered-request.ts`, `tool-failure.ts`); only
   `refused-words.ts` still has them there, so I edited that file and no other model-facing words.
2. A task row (`AutomationStudioProjectTask`) carried no FluxNode name, so the extension had to look it up from runs (worker g).
   Core already derives the name in one place (`automationStudioConversationFluxNodeName.ofTask(taskId, callerKey)`); the task
   memory's newest attempt keeps its `caller.taskKey`, so `project-tasks.ts` now calls that and puts `fluxNodeName` on the row.
3. g's open item said ui-components' results port had the same defect. It does not for the runs it follows: `fluxNodeOutcome`
   sets the followed attempt's `taskId` to the run's own `name`, so `runAgain` starts that name. The task id `task.<hex>` only
   reaches it from a client's own record, which the port hands to the client's port. I added a test that pins this and made no
   ui-components source change. `apps/web` derives no name anywhere (it goes through the same ui-components port).

## Files changed

Core (`C:/Users/osrs_/FluxStuff/fxwork/t1138/!FluxIQ`)
- `packages/fluxiq/src/framework/automation-service/service/answer-first/completion/refused-words.ts`: both `core.full_page` sentences reworded without a tool.
- `.../completion/tests/looked-evidence.test.ts`: now asserts the words do not name `core.full_page`.
- `packages/fluxiq/src/runtime/llm/tests/model-facing-tool-ids.test.ts` (new): reads every non-comment line of the model-facing source directories (`runtime/llm`, answer-first, `runtime/flow-authoring`, `framework/environments`, `runtime/environment-nodes`, tests folders skipped) and fails on any `core.<id>` that is not an offered tool or an evidence entry id. The ids are imported constants, so a renamed or removed tool changes the list with no edit; `core.full_page` is in neither set.
- `packages/fluxiq/src/framework/automation-service/service/answer-first/task-memory/project-tasks.ts`: sets `fluxNodeName` on the row.
- `packages/fluxiq/src/api-contracts/automation/task-attempt.ts`: `fluxNodeName?` on `AutomationStudioProjectTask`.
- `packages/fluxiq/src/programs/automation-studio/api/tests/project-task-routes.test.ts`: new test (chat task, FluxNode-driven task, plain task id).
- `packages/ui-components/src/chat/fluxnode/tests/results-port.test.ts`: new test (followed chat task starts `chat.abc`).

Downstream (`C:/Users/osrs_/FluxStuff/fxwork/t1138/!FluxIQWebExtension`)
- `apps/extension/src/panel/chat/transport/ports/results/read-task-fluxnode.ts` (new, replaces `read-latest-attempt.ts`, deleted) and `run-again.ts`: Run again starts the name on Core's task row; no runs lookup.
- Removed worker g's `anyEnding` in `background/panel/fluxnode-run/{runs-of-attempts,relay-fluxnode-run}.ts`, `shared/protocol.ts`, `panel/chat/transport/ports/results/runs-of-attempts.ts` and its relay test (nothing else used it; these files are back to their pre-g text).
- Tests updated: `ports/results/tests/core-attempts.test.ts`, `panel/tasks/tests/tasks-port.test.ts` (task rows now carry `fluxNodeName`; assert no `runsOfAttempts` message).
- `docs/architecture/extension-client.md`: Run again sentence now says the name comes from the task row.

## Commands and observed results

None completed. `node heavy-slot.mjs run t1138-i --need-gb 3 -- node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql <the three Core test files>` printed only "waiting for an earlier ticket" for about two hours, then was stopped by me.

## Not verified (all of it)

- No red proof for either goal, no test run at all (Core both groups, ui-components, extension directories), no tsc (fluxiq, contracts, ui-components, apps/web), no Core dist rebuild, no `check-extension.mjs`, no structure audits.
- The new words test may flag tokens I did not foresee (it matches `core.<id>` not followed by a dot or word character, outside comment lines). If it flags a non-tool such as `core.log` or `core.result` inside a string, add it to `KNOWN_CODES` at the bottom of the test with a reason, or the offered/entry sets. It is declared after its first use inside `it`, which is fine at runtime.
- The test cannot see words built from a tool id constant by template (it reads literal source text), words in files outside the five directories, `.json`/fixture text, or whether a listed "offered" tool is actually offered in a given loop (the caller supplies tools; there is no central registry). It also cannot tell a sentence that says "do not call core.x" from one that says "call it".
- The `fluxNodeName` on a task whose newest attempt was a words-keyed FluxNode run (`...:words`) resolves to that FluxNode's name through `ofTask`; not exercised.
- The extension's Run again for a task row without `fluxNodeName` now answers "I cannot tell which FluxNode this task is" and starts nothing.

## Open items

- t1134 still has `AUTOMATION_STUDIO_LLM_FULL_PAGE_TOOL_ID`, `view-channel/tool.ts` (`automationStudioLlmFullPageTool`, unused) and the exports; when it deletes them my test needs no change.
- Run the gated checks above; the heavy gate queue was the only blocker.
