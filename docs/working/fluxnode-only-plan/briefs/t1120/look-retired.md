# t1120 lane look-retired (worker-heavy, Opus)

Read `docs/working/fluxnode-only-plan/briefs/t1120/common.md` first; its rules bind this lane. Label: `look-retired`.

**Failing tests (owned files, under `domain/src/runtime/llm-evidence/`):**
- `page-find/tests/run.test.ts` (3) and `page-find/tests/description.test.ts` (1): `describe_element` offered, hidden elements by handle, bad input refused. Errors: `'the tool is registered'`, `'web evidence tool is not registered'`.
- `state-digest/tests/call-state-digests.test.ts` (2), `state-digest/tests/call-route-states.test.ts` (2): "a look's digest / route state is what ... answers", "page captures for one decision (dry-run replay step that failed)".
- `full-page/tests/full-page.test.ts` (1): "the hook returns the published page whose view holds the hidden element as an extra line".
- `plan-resolution/tests/plan-node-identity.test.ts` (1): "a list item and a child frame's element keep their place in the identity".
- `structure/tests/detect.test.ts` (3): inspect-issued target handle bound through its selector; page refusal says which way the handle stopped naming one list; a page the client could not capture is a refusal the model can work around.
- `tests/vocabulary.test.ts` (1): "the published tool ids cover what the runtime offers and what a recorded run may still name".

**Context.** The user's 2026-11-28 rule: "remove the look action entirely ... describe an element? that shouldnt even be something the model needs to do"; the page is already in front of the model. `describe_element` and the look were retired (`4eab11a3a`, t1103, code `web.look.retired`; also check `git log -S describe_element -- domain/src`). Tests that only exercise a deleted tool are removed (with reason); tests whose subject still exists (digests, route states, hidden elements in the full page, identity, detection) are moved onto the call that now carries that behaviour. `vocabulary` should assert the tool ids the runtime publishes now, keeping its "what a recorded run may still name" intent if the product still supports it. The plan-node-identity and detect failures may be a different cause (t1113 environment-definition merge `4968d5f29`, or t1106 capture `ed147b910`): read their output and trace. Any cause in Core is reported, not fixed.

**Fragments:** `page-find/tests state-digest/tests full-page/tests plan-resolution/tests/plan-node-identity structure/tests/detect llm-evidence/tests/vocabulary`
