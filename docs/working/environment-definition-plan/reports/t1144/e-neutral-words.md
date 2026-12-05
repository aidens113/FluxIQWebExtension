# t1144 e-neutral-words (WE-7): neutral words in what Core says to a model

## Outcome
Done, with items left that I was unsure of (listed below). tsc clean; the three test groups pass except the two known `repeat-guard.test.ts` failures, one of which (the "cookie close button" test) is new and caused by this change.

## What changed and why
Words changed only inside string/template prose (comments, identifiers, field names and event kinds left alone). Mapping: page -> view, site/website -> environment ("on the site" -> "in the environment"), click -> press, list pages -> parts ("page by page" -> "part by part", "further page" -> "further part", "paging loop" -> "loop over its parts", "reads in parts"), "links" -> "controls", "scroll" -> "a move along the view". Kept: the library-books example "at most 300 pages" / "pages atMost 300" (a book's page count, a data example).

- `runtime/answer-first/guidance/guidance.ts`: "the page" -> "the environment" / "the view"; "every row and every page" -> "every row and every part of it"; "the page is where it left it" -> "the environment is as it left it"; version bumped `answer-first.4` -> `answer-first.5`.
- Model-facing strings in `runtime/llm/`: decision-handlers/{amendment,model-decision,searching,rerun-result}, diagnosis-instructions, draft-amendment-feedback/{feedback,notes,refusal-reasons,fallback,way-out,next-step,row-act}, evidence-loop/{answered-request,resume}, evidence-progress/stall-redirect, evidence-recall/description, harness/instruction, loop-decision/{ask,tool}, node-tools/{parameters/refusal,rerun-check,run/flow,run/node,run/part,run/flow-part,result/tool,step-place}, provider-task/{request-messages,system-prompt}, repeat-guard/{feedback,loop-detection/feedback}, view-channel/description. Files in the brief with nothing left to change: anthropic/decision-check, evidence-loop/{rerun/input,tool-execution}, harness-options/{binding,evidence-build-scope}, evidence-loop-decision.ts (already neutral).
- `framework/automation-service/service/answer-first/**` and `runtime/answer-first/**` leftovers: earlier-rounds, flow-run/{flow-run,person-check-port,steps-ran}, interrupted/check-missing, loop-signal/{stuck-question,stuck-steer,told-fresh-round}, carry-on/refused-words, completion/{refused-words,result-columns,schema}, route/route, run-acts/{run-gate,unreadable}, task-memory/left-out-steps, witnesses/carried-trail, caller/scope-gate (the "page is on" sentence), runtime act-record/{carried-words,gate/act-gate,record,words}, keep-going/next, result/carried-acts. The act `where` words "On the site" became "In the environment".

## Pins and snapshots
- `runtime/llm/deepseek/tests/system-prompt-pins.json` regenerated with `FLUXIQ_UPDATE_SYSTEM_PROMPT_PINS=1` (5 pins moved); a t1144 sentence added to the history in `system-prompt.test.ts`'s header.
- `provider-task/tests/default-wording.test.ts`: ran `-u` on that file only; the three `__snapshots__/*-system-prompt.txt` diffs were read and contain only the word changes above (plus the existing view-channel wording).
- `flow-less-diagnosis.test.ts`: two sha256 digests of judge text updated (61b227ee..., 719a3743...), since the judge text changed by words only.
- Other tests whose expected text moved (updated by the same word mapping): asked-table, result-columns, stuck-question, settling, left-out-steps, carried-evidence, act-record/record, result/result, decision-context-wiring, loop-decision, unreached-told, page-loop-told, second-copy, request-body, resume, stall-redirect, in-run-repair/slot, run-node, answer (result tool), ladder, covered-repeat, repeat-guard/feedback, diagnosis-channel, draft-amendment-feedback, flow-less-diagnosis, guidance.

## Commands and results (packages/fluxiq, all through the heavy gate)
- Group run `vitest-groups.mjs --groups=parallel,real-sql src/runtime/llm src/runtime/answer-first src/framework/automation-service/service/answer-first` (final): 4290 passed, 5 failed. Failures: `repeat-guard.test.ts` x2 (see below), `second-copy.test.ts` x2 and `answer.test.ts` x1, which I then fixed and re-ran: `second-copy` + `answer` 12/12 passed. Caller tests rerun after the last edit (scope-gate): 7 files, 32 tests passed.
- `attempt-store/tests/store.test.ts` passed in the last full run (its 15 s timeout did not recur; it failed in an earlier run of mine).
- `tsc --noEmit -p tsconfig.json` (need-gb 9): exit 0, no errors.

## Not mine, needs the lead
`runtime/llm/evidence-loop/tests/repeat-guard.test.ts` (forbidden to edit):
1. NEW from this change: "the cookie close button pressed again and again" line 79 expects `toContain("on this exact page")`; the refusal text now says "on this exact view". Change it to "on this exact view".
2. Known: "through the loop: the refused completion is caught as a repeat" (failed before my edits too).

## Left unchanged, unsure whether model-facing (decide)
Final scan (quoted prose with a web word, tests excluded) still shows:
- `caller/{held,options,replay-scope,scope-gate}.ts`: "the sites this task may use", `scope.sites`. This is the name of the scope option (`sites`, host names), so I left it; renaming is a contract change (`packages/contracts`, sdk).
- `result/{change-line,empty-refusal,header,statement-words}.ts` and `result-feed/{restore,source-state}.ts`: "has read no page yet", "1 page", "Contributing page ...", "the list shows no pager". These are list-read coverage terms (pages of a list read, `page` records), shown in result/judge text. Neutral wording would be "part", but they are tied to the `pages` data shape and many tests; not done.
- `round-note.ts:81` `failing.pageNow.page` (field names, in a template).
- `attempt-store/store.ts:76` and `view-channel/binding.ts:22`: error messages for developers ("Invalid result page provenance.", "page channel member is invalid"), not sent to a model.
- `ui/activity-action/refusal-words.ts` ("gets to the page a later step needs"): person-facing UI text outside my file list.
- The word "address" ("go to the address of the view you are shown", "stable address") in provider-task/request-messages.ts is a web-ish word not in the brief's list; left.
- The `unchanged: ["page", ...]` enum value and its `page: "no new view"` map key are identifiers; the model sees the mapped words.
- diagnosis-instructions.ts keeps "pages" only in the "at most 300 pages" example.
- Remaining pre-existing wording such as "a notice closed, a view opened" and the clinic booking example were neutralised ("booking view").

## Final grep
Command (a node scan of quoted prose strings with whitespace, tests excluded; scripts kept in my scratchpad): over `runtime/llm`, `runtime/answer-first`, `framework/automation-service/service/answer-first`, matching `page|pages|site|sites|website|browser|tab|url|dom|selector|click|scroll|html|link`.
Output: no hit in any file of the brief's list except diagnosis-instructions.ts line 174 (the "at most 300 pages" example only) and `view-channel/binding.ts:22` (developer error). All other hits are the items under "Left unchanged" above.
