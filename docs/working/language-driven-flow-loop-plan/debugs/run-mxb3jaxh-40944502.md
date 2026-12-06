# Debug Report: `run-mxb3jaxh-40944502` (`everything-store-kettle-to-cart`, Haiku live re-test, stopped at `$0.06`)

- **Date:** 2026-12-06
- **Task:** `everything-store / everything-store-kettle-to-cart`
- **Model:** `claude-haiku-5-5` (`--llm-max-cost-usd 0.25`)
- **Total billed:** `~$0.077` (stopped early by lead supervisor via `pnpm.cmd lab stop default` after catching `attempt.act_already_done` + `repeat_refused` loop; 35 decisions, 2 judges, **0 provider-format errors**)
- **Outcome:** Stopped intentionally to fix the covering-error-layer root cause before spending more tokens (`fix-shared-problem-before-more-runs`).

## Fixes Verified Live

1. **WebExt `webPressSettled` busy-wait (`c5ab8da29`):** Worked cleanly! Step `0020` (`s9.save_case`) waited `press.settle = 3,997 ms` for `LOADING busy progressbar "Updating"` to finish and captured the settled error overlay (`t1243 layer covers 9`, `"Something went wrong. We could not save this item."`, `t1245 clickable "Try again"`).
2. **Core `model-decision.ts` superseding `core.repeat_check` (`fluxiq 0.84.6`):** Worked cleanly! Zero repeated `core.loop_decision` loops across the entire run.
3. **Core `parseJudgeAnswer` summary fallback (`fluxiq 0.84.6`):** Worked cleanly! Both judge calls (`0034`, `0055`) parsed cleanly with 0 format errors.

## Root Cause Exposed by Audit

1. **Covering error/retry layer over the pressed control was still reported as `status: "succeeded"` (`0020` -> `0039`):**
   - Although `0020` waited out `"Updating"` and captured `t1243 layer covers 9` (`"Something went wrong. We could not save this item."` + `t1245 "Try again"`) covering the re-rendered `Save for later` control (`t1238 focused covered-by t1243`), `webPressSettled` returned `status: "succeeded"` with no `noEffect` warning.
   - `changed[]` spent its 8 summary lines on handle renames (`In Stock gone`/`appeared`) and buried `t1243`/`t1244`/`t1245` inside `"and 5 more changes"`, so Haiku missed the error in `0021` and reloaded the cart in `0030` (clearing the `"Try again"` button).
   - Worse, because `0020` returned `status: "succeeded"`, Core's act record locked `"Save for later: Ridgeline Slim Case..."` as `state: "landed"`, permanently blocking Haiku's retry in `0039` with `attempt.act_already_done` even after the judge proved the phone case was still in the cart (`0034`).

## What Changes Next

1. Add `webPressErrorLayer` in `domain/src/runtime/llm-evidence/node-run/press-effect/error-layer.ts` and invoke it in `settled.ts`: when a press leaves the pressed control newly covered by a non-dialog layer showing an error message or retry control, return `noEffect` naming the layer, error text, and retry handle (`status: "no_effect"`). Core's `read-answer.ts` then withdraws the failed lasting act instead of locking it as `landed`, and the model sees the retry handle directly in the tool outcome.
2. Re-run `everything-store-kettle-to-cart` live on Haiku (`$0.25` cap) and verify Attempt 1 passes (with `simulation: "pass"` via our `actingFor` fix) and Attempts 2–4 replay deterministically with 0 model calls.
