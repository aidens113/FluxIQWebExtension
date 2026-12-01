# t1120 lane published-page (worker, Sonnet)

Read `docs/working/fluxnode-only-plan/briefs/t1120/common.md` first; its rules bind this lane. Label: `published-page`.

**Failing tests (owned files, under `domain/src/runtime/llm-evidence/node-run/tests/`):**
- `press-raw-read.test.ts` (3), `shown-addresses.test.ts` (7), `covered-press.test.ts` (4)

**What the sweep showed.** Most fail with `'the result carries no published page'` (an assertion helper message, see `domain/src/runtime/llm-evidence/page-view/tests/shown-page-lines.ts`, read-only for you), and two in `shown-addresses` ("held calls count only on Core's own opening look ...", "places on any call Core did not mark as its opening ...") fail otherwise. Likely cause: `4eab11a3a` (t1103) made handle publication explicit (only handles a tool result prints resolve) and retired the look action (`web.look.retired`); the 2026-11-28 user rules give the model the whole page with no look action. Results may now publish the page under a different key or shape, or only on certain calls. Find, per test, what the product now returns and whether the test or the product is wrong. A test that drove the removed look call should drive the call that now delivers the page. If a prior lane's note helps: `e04b1ee6e` made cleared way-out handles count as shown via `rememberLook(..., "told")`.

**Fragments:** `node-run/tests/press-raw-read node-run/tests/shown-addresses node-run/tests/covered-press`
