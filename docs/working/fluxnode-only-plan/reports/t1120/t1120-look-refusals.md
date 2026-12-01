# t1120 lane look-refusals (briefs look-retired and refusal-detail)

## Outcome

Done. All 27 named failures now pass: `# tests 107, # pass 107, # fail 0` across every fragment in both briefs. I changed no product file. Every failure was a test that still encoded behaviour from before t1103 (`4eab11a3a`), t1106 (`ed147b910`) or t1096 (`1a2030883`).

**One dependency on another lane.** Four of my tests count repeated answers: extraction-failure-detail's two tests, split-rows-read's repeat check, and the repeat line in detect. They pass only with another t1120 lane's uncommitted change, which is not mine:

- `tools.ts`: the repeat is judged before the page is projected.
- `page-view/retained/memory.ts`: the view source is deterministic, not `randomUUID`.

Without that change the counts fail. Since t1103, every capture's `SOURCE` id is random, so two identical refusals never serialize the same. That breaks the user's rule that "an agent repeating itself is caught and steered". This is a product defect, and the other lane owns the fix. Commit their `tools.ts` and `memory.ts` with this lane, or before it.

## What changed and why (per failing test)

Brief look-retired:

- **`full-page.test.ts`: the hook returns the published page with the hidden element as an extra line.**
  - Cause: t1103 bumped the page schema to `web-llm-page.v5`.
  - Fix (test): assert `.v5`.
- **`call-state-digests.test.ts` and `call-route-states.test.ts`, the "a look's digest / route state" tests.**
  - Cause: the same `.v5` bump. The "look" in these tests is the capture node run outside a build scope, which the domain still runs internally, so the subject still exists.
  - Fix (test): assert `.v5`.
- **The same two files: "page captures for one decision (dry-run replay step that failed)".**
  - Cause: t1096 `1a2030883` added a deliberate page read. When a press's outcome is uncertain and it declared no expected state, `node-run/retries/page-effect.ts` reads the page to judge whether it landed. That makes three captures: before, effect, and the page the correction is made from. A probe confirmed the sequence: capture, click, capture, capture.
  - Fix (test): the counts become 3 (and `old: 3, now: 3`), with the reason in a comment.
- **`plan-node-identity.test.ts`: a list item and a child frame's element keep their place in the identity.**
  - Cause: t1103's view (`page-view/lean/view.ts`) prints an element that is not a control only by its own text. The fixture `<a>` had no href and no text, only an accessible name. It was never printed, so explicit publication refused its handle (`web.handle.unknown`).
  - Fix (test): give the product link the href a real one has. The expected identity is unchanged, because href is not part of it.
- **`detect.test.ts`: an inspect-issued handle bound through its selector; the page refusal says which way the handle stopped naming one list.**
  - Cause: t1103 rewrote the `next` sentences in `rejection-next/next-sentence.ts`. They now point to "the current view" and no longer name `core.full_page`, which the user retired.
  - Fix (test): the new wording, plus a `doesNotMatch(/core\.full_page/)` guard.
- **`detect.test.ts`: a page the client could not capture is a refusal the model can work around.**
  - Cause: t1103 `page-view/retained/memory.ts` makes an unreadable page's answer say `pageView: null, judgeState: null, viewStatus: "unavailable"`.
  - Fix (test): assert those fields.
- **`vocabulary.test.ts`: the published tool ids cover what the runtime offers.**
  - Cause: since t1103 the runtime offers only `web.show_more`.
  - Fix (test): assert `["web.show_more"]`. The "what a recorded run may still name" check is kept, and detect, find_on_page and describe_element are now listed among the retired ids still published.
- **`page-find/tests/run.test.ts` (3 tests) and the last test of `page-find/tests/description.test.ts`: all removed.** They only exercised `web.describe_element` through the runtime: that it is offered, that it describes hidden elements, and that bad input is refused. The user's 2026-11-28 rule retired that tool. Coverage that remains:
  - `tests/tools.test.ts` already asserts that `describe_element`, detect and `core.full_page` are not offered.
  - `full-page.test.ts` test 2 covers "a hidden element never takes a visible one's handle".
  - The three unit tests of `webLlmDescribeElement` stay.

Brief refusal-detail:

- **`name-assumption.test.ts` and `reauthor-reruns-own-extraction.test.ts`: `capture.required_receipts_missing`.**
  - Cause: t1106 `ed147b910`. Every read must now come back with a complete capture.
  - Fix (test): build the runtime with `createCapturedRuntimeFixture` (`node-run/tests/capture-fixture.ts`, imported and not edited). It frames each read's answer and reads it back through the host's reader.
  - The reauthor test also called detection inside a build scope, which is now refused `web.look.retired` (t1103). Its build now reads the list with no handle; t1038's own detection does the detecting, and the handle is taken from `draft.ranWith.parameters.extractList.handle`. I also added the resolution JSON as the failure message.
- **`tool-rejection-detail.test.ts` (6 tests):**
  - Not-in-packet and stale `next` wording: the same t1103 cause as in detect. The "stale handle" test title becomes "told to use the current view", because "the whole page" is retired.
  - The wrong-keys test: t1103 publication is explicit, so `t1` was never printed when the test skipped the look. The handle refusal now comes before the missing-`consequences` check. Fix: look first.
  - The no-page-words test: the `.v5` bump, and t1103 now lifts the handed-back page's view to the top of the refusal (`pageView`, `judgeState`, `location`). Fix: strip those as part of the page handed back, and assert that they appear only beside `page`.
  - The wrong-control test: the `x-store-card` fixture had no words and no listener, so it was never printed (the same lean-view cause as plan-node-identity). Fix: make it pressable (`hasClickHandler: true`). It still names no `useNode`.
- **`extraction-failure-detail.test.ts` (2 tests):**
  - Cause 1: repeat counting, fixed by the other lane (see Outcome).
  - Cause 2: the "a call that worked" read now needs a capture (t1106). Fix: use the captured fixture in that test.
- **`read-columns/tests/split-rows-read.test.ts` (3 tests):** all three called the retired detection inside a build scope.
  - The cells-key refusal and the read by the list's own keys now read with no handle, through own detection, and use the captured fixture.
  - Removed: "the packet says how its handle is read ...". It asserted only the detection packet's `readNote` wording, which reached the model only through the retired detection tool. The cells' own handle stays covered in `structure/tests/cells.test.ts`.

## Commands run and observed results

- Before, all fragments: `DOMAIN_TEST_BUILD_LABEL=t1120-look-refusals node scripts/test-domain.mjs page-find/tests state-digest/tests full-page/tests plan-resolution/tests/plan-node-identity structure/tests/detect llm-evidence/tests/vocabulary llm-evidence/tests/tool-rejection-detail llm-evidence/tests/extraction-failure-detail llm-evidence/tests/name-assumption llm-evidence/tests/reauthor-reruns-own-extraction read-columns/tests/split-rows-read` printed `# pass 85` and `# fail 27`.
- After, the same command printed `# tests 107`, `# pass 107`, `# fail 0`, exit 0.
- `pnpm --filter @fluxiq-web-extension/domain check`, from the worktree root, exit 0:
  - `core-build: FluxIQ Core's build ... is current with its source`
  - `{"build-cache":"build","step":"domain:check",...}`
- Temporary probe tests (`zz-t1120-look-refusals-probe.test.ts`) were used to trace causes and then deleted.

## Product files changed

None.

## Not verified

- I did not run the repeat-count tests against the committed `tools.ts`. They depend on the other lane's uncommitted change.
- I did not run the whole domain suite (per the brief), and no browser check was run.

## Open questions or contradictions found

- **Dead product code, for the lead to decide.** `page-find/run-description.ts` (`runWebDescribeElement`) has no consumer since t1103, and now no test either. `page-find/description.ts` is used only by tests (`control-spot/tests/collection.test.ts`). Neither is mine to delete.
- **Stale product comments.** The `vocabulary.ts` doc comment still says two tools are offered beside `web.describe_element`. The `page-view/schema-version.ts` comment does not describe `.v5`.
- **A possible view gap (lean view, t1103).** An element that is not a control and has no own text is not printed, even when it has an accessible name. The sanitizer also drops `text` equal to the name for tags not in `WORDS_ONLY_IN_TEXT_*`. Real captures normally carry `ownText`, so I changed fixtures rather than the product. Worth checking against "the model gets the entire page".
- **Check order in the wrong-keys case.** With explicit publication, an unprinted handle is refused before missing `consequences`. A model that leaves out both learns about the handle first. That order seems acceptable, but I am noting it.
