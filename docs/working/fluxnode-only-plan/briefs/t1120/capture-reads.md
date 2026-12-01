# t1120 lane capture-reads (worker, Sonnet)

Read `docs/working/fluxnode-only-plan/briefs/t1120/common.md` first; its rules bind this lane. Label: `capture-reads`.

**Failing tests (owned files, all under `domain/src/runtime/llm-evidence/`):**
- `node-run/list-read/tests/own-detection.test.ts` (7), `node-run/list-read/tests/record-schema.test.ts` (1), `node-run/list-read/tests/flow-refused.test.ts` (1: "dedupe on a working list is refused, by the dispatch's own codes")
- `node-run/reach-page/tests/reach-page.test.ts` (2), `node-run/tests/pager-press.test.ts` (5), `node-run/tests/rejected-rows.test.ts` (2)
- `node-run/held-literals/tests/memory.test.ts` (2), `node-run/frozen-execution/tests/binding.test.ts` (1), `node-run/tests/held-handle/tests/press-and-read.test.ts` (1), `definition-capability/tests/binding.test.ts` (1)

**What the sweep showed.** Almost all fail with `'capture.source_incomplete'`. That code came with `ed147b910` (t1106, "Wire complete browser captures into read execution and private evidence"): every read now needs a complete browser capture read back under a trusted build scope (the user's 2026-11-28 "preview limits never limit captured data" rule). The tests' fake hosts likely serve no complete capture. A prior lane fixed the same shape in `domain/src/io/tests/gateway-output-dispatcher-definition.test.ts` by having the fake host serve a capture fixture, as `domain/src/io/tests/capture-dispatch.test.ts` does, and dispatching inside `runWithAutomationStudioEvidenceBuildScope` (read both for the pattern; do not edit them). Confirm this is the cause per test rather than assuming; a test whose product behaviour regressed gets a product fix. If several files need the same fake capture support, put it in one test-support file inside one of your `tests/` folders (structure rule: tests and their support live in the `tests/` folder of the owning directory) rather than copying it.

**Fragments:** `node-run/list-read/tests node-run/reach-page/tests node-run/tests/pager-press node-run/tests/rejected-rows node-run/held-literals/tests node-run/frozen-execution/tests node-run/tests/held-handle definition-capability/tests`
