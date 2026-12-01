# t1120 lane refusal-detail (worker, Sonnet)

Read `docs/working/fluxnode-only-plan/briefs/t1120/common.md` first; its rules bind this lane. Label: `refusal-detail`.

**Failing tests (owned files, under `domain/src/runtime/llm-evidence/tests/`):**
- `tool-rejection-detail.test.ts` (6): handle-stops-naming reasons; a call with wrong keys is told the keys; no refusal carries page words outside the page it hands back; a stale handle (fails with `'page_moved_since_packet'`); a node given a control it cannot act on; a handle renumbered by reloading.
- `extraction-failure-detail.test.ts` (2): the same answer a second and third time says so; a differing answer and a working call restart the count.
- `name-assumption.test.ts` (1): "an execution result carries no key Core's reader has not learned" (fails `'capture.required_receipts_missing'`).
- `reauthor-reruns-own-extraction.test.ts` (1): fails `'capture.required_receipts_missing'`.
- `read-columns/tests/split-rows-read.test.ts` (3): one fails `'capture.required_receipts_missing'`, two on refusal packet wording.

**Context.** `capture.required_receipts_missing` came with `ed147b910` (t1106): every read needs a complete browser capture read back under a trusted build scope ("preview limits never limit captured data"). See how `domain/src/io/tests/capture-dispatch.test.ts` and `domain/src/io/tests/gateway-output-dispatcher-definition.test.ts` supply a capture fixture and run inside `runWithAutomationStudioEvidenceBuildScope` (read only). Refusal wording and handle reasons likely changed with `4eab11a3a` (t1103: explicit publication, look retired, "use the newest view or the whole page"). Per test, read the failure output, find the introducing commit, and decide by the user's rules whether the test or the product is wrong. A refusal that now tells the model to use a retired look is a product defect; a test expecting old wording for the same intent changes to the new wording only when the new product text still carries everything the test's title promises.

**Fragments:** `llm-evidence/tests/tool-rejection-detail llm-evidence/tests/extraction-failure-detail llm-evidence/tests/name-assumption llm-evidence/tests/reauthor-reruns-own-extraction read-columns/tests/split-rows-read`
