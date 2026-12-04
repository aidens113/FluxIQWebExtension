# t1131 fix-core-view

Core tree: `C:/Users/osrs_/FluxStuff/fxwork/t1131/!FluxIQ` (all paths below are under `packages/fluxiq/src/`).

## The one mechanism

New `runtime/model-presentation/view-allowance.ts` (exported from its barrel, tests in `tests/view-allowance.test.ts`):
`MODEL_VIEW_ALLOWANCE_TOKENS` (20,000 estimated tokens, the same figure as the downstream page view),
`modelViewTokens` (UTF-8 bytes / 3 of the text or of the value's JSON), `modelViewFirst` / `modelViewLast` /
`modelViewFirstAndLast` (every entry while they fit; past it the leading / trailing / first-and-last entries that
fit and the count left out), `modelViewText` (whole while it fits, else its leading part and the estimated tokens
left out), `modelViewLeftOutSaid` (the plain sentence, naming the figure as an estimate). Sites that share a
prompt draw on the same allowance (the steps list takes what `notRun` leaves; narrowed-nothing splits it across its
conditions). Register: only this constant is new (class `model-view`).

## Per bound (25)

| Bound | Done | Test |
| --- | --- | --- |
| candidate-trial/absorbed MAX_ABSORBED, MAX_ROW_CHARS | every absorbed refusal listed; row words through `modelViewText` | `candidate-trial/tests/model-view-allowance.test.ts` (7 refusals, 300-char row) |
| check-step AWAITED_MAX_CHARS, VISIBLE_NEAR_MAX_CHARS/ITEMS | awaited text and every snippet whole | same file (400-char text, 6 x 200-char snippets) |
| feedback MAX_STEPS | steps listed whole while they fit, beside `notRun`; past it first steps that fit + the last step run; `stepsLeftOut` and new `stepsLeftOutSaid` | same file (90 steps whole; 60 x 4,000-char steps collapse, last step kept, sentence says "allowance") |
| feedback MAX_NOT_RUN | `notRun` whole while it fits; past it `notRunLeftOut` + `notRunLeftOutSaid` | same file (50 whole; 300 collapse) |
| interruptions MAX_INTERRUPTIONS, NAME_MAX_CHARS | every closed layer, whole layer name | same file; `interruptions.test.ts` updated (5, not 4) |
| step-control MAX_READ_WORDS | a read's words named whole (the domain's own text screen still decides) | same file |
| step-issues MAX_CODE, MAX_NAME | length cap dropped; the identifier-only patterns remain the screen (no page sentence passes) | same file (200-char code/field kept; a sentence still refused) |
| target-on-page LABEL_MAX_CHARS | label whole | same file |
| target-on-page NEAR_MISS_MIN_SCORE / NEAR_MISS_MIN_LEAD | reclassified, not removed: real decision thresholds on the domain's measured score and lead (classify "control recovered after drift" vs "merely resembles"); cuts nothing | same file (close and clear control is on the page; weak or crowded is not) |
| way-outs MAX_WAY_OUTS | every way-out reference | same file (40) |
| recordings/proposal-candidates FOLLOWING_OBSERVATION_LIMIT | mapper sees every later entry while they fit (prefix sums, one pass); past it the leading entries that fit; new `followingLeftOut` on the mapper context (`nodes/importer-sdk.ts`, `proposal-generation.ts` pass it) | `recordings/tests/mapper-following-allowance.test.ts`; `proposal-candidates.test.ts` updated (39, not 32) |
| assistant/find-assistant-tools DEFAULT_LIMIT | no default; no `limit` returns every match while they fit; new `findAssistantToolsView` also returns `leftOut` and a plain `note`; a named limit still binds | `assistant/tests/find-assistant-tools-view.test.ts` |
| draft/condition-account MOST_VALUES | every value kept (the stored account is complete); the model-facing line, `llm/repeat-guard/narrowed-nothing.ts`, takes each condition's share of the allowance and says how many values it did not list | `flow-authoring/draft/tests/condition-account.test.ts` updated (4 kept); `repeat-guard/tests/narrowed-nothing-allowance.test.ts` |
| draft/step-words MAX_WORDS | words whole; past the allowance the leading part plus "an estimated N more tokens of this text are left out" | `draft/tests/draft-words-allowance.test.ts`; `step-words.test.ts` updated |
| draft-statement/changed MOST_CHANGED_LINES | no count; a statement of any length is carried whole (it was withheld whole past 16) | `draft-statement/tests/changed.test.ts` (40 lines) |
| draft-statement/chosen MOST_CHOSEN | same | `chosen.test.ts` updated (40 options carried) |
| harness/context-packet IN_RUN_REPAIR_HISTORY_MAX_ENTRIES | each history whole while it fits; past it the newest entries that fit; `omitted` counts the rest | `harness/tests/in-run-repair-slot.test.ts` updated (70 and 500 kept whole; 5,000 acts collapse, newest kept, size <= allowance) |
| view-channel/budget AUTOMATION_STUDIO_LLM_PAGE_BUDGET_CHARS | the 20,000-character count is gone; the export is now derived from the allowance (a call, not a literal) because `answer-first/offline-engine/presented.ts` (must-not-touch) still imports it as characters. Judge page views (`result-verification/judge-evidence/page-views.ts`) now measure estimated tokens against the allowance | `judge-evidence/tests/page-views-allowance.test.ts` (40,000-char page whole; 300,000-char page collapses with `linesNotShown`); `page-views.test.ts`, `trail-pages.test.ts`, `replay-judge-pages.test.ts` updated |
| project-parts/shortlist/rank AUTOMATION_STUDIO_KNOWN_PARTS_LIMIT | every offerable part while the list fits; past it the best that fit, `leftOut` and `leftOutSaid`; the `limit` input and the export are removed (no caller used them) | `shortlist/tests/rank-allowance.test.ts`; `rank.test.ts`, `service/project-parts/tests/known-parts.test.ts` updated |

## Follow-ups for other lanes (not touched, by the must-not-touch list)

- `framework/automation-service/service/answer-first/offline-engine/presented.ts` still measures the engine report in
  characters against `AUTOMATION_STUDIO_LLM_PAGE_BUDGET_CHARS` (now 60,000, the allowance's byte room). It should move to
  `modelViewTokens` / `MODEL_VIEW_ALLOWANCE_TOKENS`; then the export in `view-channel/budget.ts` can be deleted.
- `runtime/flow-authoring/draft/control-words.ts` (`MAX_WORDS = 120`, `MAX_DEPTH = 32`) still cuts a control's words
  before the draft carries them; it was not in this lane's bounds.
- `programs/automation-studio/api/panel-assistant/programs-port.ts` passes `FOUND` as the tool-search `limit`; it can
  drop it and use `findAssistantToolsView`'s note.
- Architecture docs naming the old counts were not edited (working-document and docs paths are the lead's).
