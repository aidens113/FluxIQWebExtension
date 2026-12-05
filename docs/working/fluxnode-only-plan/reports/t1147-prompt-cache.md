# t1147 report: prompt cache across a task's decisions

## Outcome

Partial, because two routed edits remain. The prompt-cache work is Done; the show_more forward look is fixed on Core's
side and needs one routed line.

- **Prompt cache: Done.** The tools a run offers are now one list from its first decision, so decision 2 reads what
  decision 1 wrote. Every part before each cache marker is byte-identical at the next decision. This is proven
  offline through the real FluxNode runner, the evidence loop and the Anthropic request body, and the test fails on
  the code before the fix.
  - "Descriptions sent twice" was not reproduced; a test now guards it.
  - The harness reports cache tokens read and written per call. That is reporting only: caching is Core's and needs no
    option.
- **Forward run's closing look refused `core.show_more.invalid`: Core side done, one line routed.** Core now marks its
  own look the model is shown (`look: "shown"`, set by an async-context marker and never by a call id), and
  `core.show_more` answers it.
  - The call that takes the look is in t1144's `flow-part.ts`, which I must not touch. Wrapping it is one line, given
    exactly below.
  - Until that line lands, a live forward run's look is still refused.
- **Two of t1144's test files need a one-line update** for the fixed offer (routed a and a2). They fail in my tree until
  those edits are applied.

## What changed and why

### 1. The offered tools changed between decision 1 and decision 2 (confirmed; root cause fixed)

**Cause.** Anthropic renders a request's tools before its system prompt and its messages, so any change to the tool list
invalidates every cached block after it. Decision 1 of an environment run was offered ten tools and decision 2 offered
eleven, so decision 2 read nothing of what decision 1 wrote and wrote it all again.

- The extra tool was `core.show_more`, the environment's own tool. It carries the run's opening look
  (`initialObservation: { input: {} }`).
- `automationStudioLlmEvidenceLookNeedsAttempt` (`packages/fluxiq/src/runtime/llm/repeat-policy.ts`) treated any tool
  with an `initialObservation` as "not again until an action has run". The loop's `eligibleNow()` therefore withheld it
  until the first act.

That rule was also wrong on its own terms:

- The opening is Core's own call, with an input only Core sends. Its answer is filed under that request's signature, so
  the duplicate-request check already answers an identical repeat from memory.
- Every call the model makes of `core.show_more` names a run and a range, which the opening never asked. Withholding
  the tool meant the model could not open a collapsed list it had just been shown until it had acted.

**Fix.** The `initialObservation` clause is removed from `automationStudioLlmEvidenceLookNeedsAttempt`. Only a declared
`repeatPolicy: "after_mutation"` still waits. The registry's comment (`runtime/llm/harness-options/registry.ts`) is
updated to match. The offer is now the same list from the first decision. `runtime/llm/unknown-tool/tests/evidence-loop-unknown-tool.test.ts` (no other team has it) now expects the look in the offered ids; t1144's two tests that asserted the old withholding are routed (a, a2).

**Every other part before the moving breakpoint.** The new wire test (below) compares every rendered part in order:
the request settings (model, thinking, tool_choice), each tool, each system block, and each message block. It requires
that nothing before any of decision n's markers differs at decision n+1. With the fix, nothing does.

**What still changes the head, and is recorded rather than fixed.** This is written up in `evidence-window.md`.

- A tool whose domain declares `repeatPolicy: "after_mutation"` is still withheld until an act. Core's built-in state
  snapshot is one such tool.
- Removing that properly belongs in the loop's offer and admission code, which another team owns. See routed change (b).
- The environment run path does not hit this, so its prefix is stable.

### 2. "Each tool description is sent twice" (not reproduced; guarded)

The provider `tools` entries carry only a pointer: "Calls the offered tool X (evidenceLoop.tools describes it)". Each
full description appears once, in the user message's `evidenceLoop.tools`. I counted each description in a live
`request.json` and every count was 1. The new wire test asserts this on every decision, so a regression fails it.

### 3. Proof

- `packages/fluxiq/src/runtime/llm/anthropic/tests/environment-run-cache-prefix.test.ts` (new, real-sql group). This is
  the main proof.
  - It runs a FluxNode run on a `defineEnvironment` environment (the ticket office) through:
    - the real FluxNode runner;
    - the real evidence loop and the environment's evidence runtime;
    - the real Anthropic request builder (`automationStudioAnthropicRequest`, the body the adapter sends).
  - Decision 1 acts, so a tool held back until an act would first appear at decision 2. That is the live case.
  - For every cache marker of decision n, it checks that every part up to and including the marked part is
    byte-identical at the start of decision n+1. It checks at least 3 markers per pair.
  - It asserts the offered list is identical on every decision and includes `core.show_more` from decision 1.
  - It asserts each tool description is sent exactly once.
  - **Fails without the fix:** `decision 1 -> 2: its marker on system 0 covers tool core_run_node, which decision 2 sends otherwise`.
- `packages/fluxiq/src/runtime/llm/tests/opening-look-offer.test.ts` (new). It is a loop unit test:
  - a tool with an opening look is offered from decision 1, on the same list every decision;
  - a range call of it runs before any act;
  - a model call repeating the opening's own input is answered `llm_evidence_loop.already_answered`;
  - **Fails without the fix:** `expected ['act','core.loop_decision',…] to include 'look'`.

**Why `runtime/llm/evidence-loop/tests/request-prefix.test.ts` missed it:**

- It drives the DeepSeek adapter, which puts no tools ahead of the prompt and places no cache markers.
- It excuses a change in the offered tools as "the offer changed", and checks only that the prefix reached that change.
- So the one change that discards Anthropic's whole cache was exactly the change it was written to allow.
- The new test drives the Anthropic body and excuses nothing.

**Tokens per decision.** These were measured on the new test's run, rendered through the Anthropic body. Cache read
and write are Anthropic's rules applied to the byte prefix, counted by a probe test that has since been deleted.

| Decision | Before: tools | Before: read / written | After: tools | After: read / written |
| --- | --- | --- | --- | --- |
| 1 | 10 | 0 / 44,840 bytes | 11 | 0 / 45,965 bytes |
| 2 | 11 | **0** / 46,894 | 11 | **45,965** / 929 |
| 3 | 11 | 46,894 / 6,613 | 11 | 46,894 / 6,613 |
| 4 | 11 | 53,507 / 1,412 | 11 | 53,507 / 1,412 |

The table is in bytes of the cached prefix.

**Live equivalent.** On 2026-12-04, live runs `records.owing-list` and `hub.set-two` showed:

- decision 1 wrote about 16,000 tokens;
- decision 2 read 0 and wrote about 17,250 again.

With the fix, decision 2 reads about 16,400 to 16,700 tokens and writes about 350. On Sonnet 5.5 that saves about
$0.04 per explored task. Decision 1 grows by about 400 tokens, which costs about $0.001.

### 4. The forward run's closing look was refused `core.show_more.invalid` (lead's second item; Core side fixed, one line routed)

**Cause.**

- After `core.run_flow` runs the draft forward from a step, `runtime/llm/node-tools/run/flow-part.ts` (`pageAsItStands`,
  line 187) looks at where the run left the client. It does this by calling the loop's opening tool with that tool's own
  opening input (`look.input`, `{}`), under the run's call id `${callId}.look`, outside any Core frame.
- `core.show_more` (`framework/environments/evidence/show-more/call.ts:21`) answered the view only to an opening call id
  (`initial.`). Anything else it read as a model's call, and `{}` has no run or range, so it refused it
  `core.show_more.invalid`.
- `flow-part` then reports the page as not read, so the model never learned where the forward run had left it, and it
  was still holding the view from before the run (the t869 problem coming back).
- Core had no way to tell a domain "this is my own look, and the model will be shown it". The two existing signals did
  not fit:
  - the opening id belongs to the round's opening, and the frame takes its call scope and `held` from it;
  - `move: "core"` means a look the model is not shown, which `hooks/look/core-look.ts` answers without presenting.

**Why not just answer `{}` from anyone.** My first fix did exactly that, and it broke
`hooks/look/tests/core-look.test.ts` ("is Core's alone: a model's call of core.show_more with no range is refused").
That test is right: it is the "no look action" rule enforced in the domain. A model that sent `{}` after an act would
get a free look. That fix was replaced.

**Fix (at the cause: Core now says it).**

- New: `runtime/llm/harness-options/shown-core-look.ts` holds `runAsAutomationStudioShownCoreLook(fn)` and
  `automationStudioShownCoreLookRunning()`. This is an async-context marker, the same shape as `core-move.ts`: one store
  per process under a registered symbol, never derived from a call id, so nothing a model writes can set it.
- `harness-options/evidence-build-scope.ts`: the frame gains `look?: "shown"`.
- `harness-options/registry.ts`: the binding writes `look: "shown"` when the marker is running.
- `harness-options/index.ts`: exports both.
- `show-more/call.ts`: presents the view for an opening id **or** a frame of `look: "shown"`. Every other `{}` is refused
  as before. The "continuing" start-reached note keys on the frame's `opening`, which only an opening call carries.

**Routed (t1144 owns `flow-part.ts`; this is the one line that completes the fix).** In
`packages/fluxiq/src/runtime/llm/node-tools/run/flow-part.ts`:

```ts
import { runAsAutomationStudioShownCoreLook } from "../../harness-options/index.ts";
// line 187, in pageAsItStands:
const ran = await runAsAutomationStudioShownCoreLook(() => input.executeTool({ callId: `${input.callId}.look`, toolId: look.toolId, value: structuredClone(look.input), ...(input.signal ? { signal: input.signal } : {}) }));
```

t1144's current diff to that file does not touch line 187. Until this lands, the forward look is still refused in a live
run. I did not edit the file, so the end-to-end forward run is not verified.

**Test.** `framework/environments/evidence/show-more/tests/shown-core-look.test.ts` (new) goes through the registry
binding, as the loop does.

- Inside the marker, `call("run-flow.1.look","core.show_more",{})` after an act answers `core.show_more.view` with the new
  screen, and an id on it can be tapped (the command carries ref `r-done`).
- The same call outside the marker is refused `core.show_more.invalid`.
- **Fails without the fix** (with `call.ts` at HEAD and the marker present): `expected 'core.show_more.invalid' to be 'core.show_more.view'`,
  1 failed and 1 passed.
- `core-look.test.ts` is unchanged and must pass again with the fix (see Commands).

### 5. Caching is Core's own (lead's first message)

- The stable prefix is decided in Core's provider-neutral request building
  (`runtime/llm/provider-task/request-messages.ts`, `decision-tools.ts`), so any provider that caches prefixes benefits.
- Anthropic's markers are placed only by Core's Anthropic provider (`runtime/models/providers/anthropic/cache-content.ts`,
  `trail-cache-content.ts`, `request-body.ts`, `continuation.ts`). This is unconditional: there is no option or setting
  to turn it off.
- `cache_control` appears nowhere in `scripts/any-environment`, and the harness does nothing for caching. A grep for
  cache markers and cache options in the harness found none.
- **A FluxNode run through the SDK with default options gets it.** So do any client, a repair, and the judge's
  continuation, with no client code, option or setting.
- This is written in `docs/architecture/automation-studio/evidence-window.md` ("Caching is Core's own.").

**Harness changes (reporting only; they do nothing for caching).**

- `scripts/any-environment/lib/cache-account.mjs` (new):
  - reads tokens read from the cache from the reply's recorded usage (`cacheHitInputTokens`);
  - reads tokens written from the step log's `meta.json` for the same request id (`usage.cacheWriteInputTokens`);
  - is fixture-free and reads what the run recorded.
- `model-calls.mjs`: attaches `cache` to each call.
- `task-run.mjs`: the watch line shows `cache read X, wrote Y`, and a decision that read nothing after the previous one
  wrote is listed in the notes (not as a failure, because a cache lapses after minutes).
- `table.mjs`: prints `prompt cache, tokens read/written per call`.
- `scripts/any-environment/lib/tests/cache-account.test.mjs` (new): tests the above.

### Routed changes (files I must not touch)

**(a) `packages/fluxiq/src/runtime/llm/tests/evidence-loop.test.ts`, lines 186-187** (test "runs one domain-declared
initial observation before the first provider decision"). It asserted the old withholding.

- Change `.toEqual(["act", "core.run_flow"])` to `.toEqual(["inspect", "act", "core.run_flow"])`.
- Change `.not.toContain('"inspect"')` to `.toContain('"inspect"')`.
- t1144's diff to that file does not touch these lines.

**(a2) `packages/fluxiq/src/runtime/llm/tests/evidence-loop/tests/evidence-loop-tool-failure.test.ts`, line 133** (t1144
has the file modified; test "counts a failed action as a change, so the page may be looked at again"). It asserted
decision 1's offer without the look.

- Change `.toEqual(["press", "core.run_flow"])` on the `decide.mock.calls[0]` line to `.toEqual(["inspect", "press", "core.run_flow"])`.
- Line 134, for decision 2, already expects that list.

**(a3) `packages/fluxiq/src/runtime/llm/node-tools/run/flow-part.ts`, line 187** (t1144): wrap the forward look in
`runAsAutomationStudioShownCoreLook`, as section 4 gives exactly. This finishes the show_more fix.

**(b) Recommended structural follow-up in `runtime/llm/evidence-loop.ts` (around lines 371 and 590).** This is not
needed for the environment path.

- Make the offer `tools.filter(runFlow.offered)` fixed for the run, and give the wrap-up that same fixed offer.
- Use eligibility (`LookNeedsAttempt`, epochs) only for admission's `eligibleToolIds`. A withheld call is then answered
  by name instead of the tool vanishing from the list.
- This removes the last thing that can change the head (`after_mutation` tools such as the built-in state snapshot).
- The "requires a successful mutation…" test in `evidence-loop.test.ts` and `repeat-policy.test.ts` (around lines 55-56)
  would need updating with it.

**(c)** The `scripts/any-environment/README.md` (t1144's) could mention the new cache line.

**Versions.** fluxiq needs a patch bump for the fix, if it is published. `.structure-baseline.json` was not touched.

## Commands run and observed results

All of these ran in `C:/Users/osrs_/FluxStuff/fxwork/t1147/!FluxIQ`. Vitest and the build went through the heavy gate.

1. **Before the cache fix:** `node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql <the two new loop and wire tests>` (packages/fluxiq), with `repeat-policy.ts` at HEAD. Both failed:
   - `environment-run-cache-prefix.test.ts`: `decision 1 -> 2: its marker on system 0 covers tool core_run_node, which decision 2 sends otherwise`;
   - `opening-look-offer.test.ts`: `expected ['act','core.loop_decision',…] to include 'look'`.
2. **After the cache fix:** the same command. Both passed (`all groups passed: real-sql`, and parallel passed).
3. **show_more, first version:** `--groups=parallel,real-sql .../show-more/tests/opening-input.test.ts`, with `call.ts` at HEAD, failed with `expected 'core.show_more.invalid' to be 'core.show_more.view'`. That version answered `{}` from anyone, and I replaced it (see section 4).
4. **Before the show_more fix (final version):** `--groups=parallel src/framework/environments/evidence/show-more/tests/shown-core-look.test.ts`, with `call.ts` at HEAD and the marker present. Result: `Tests 1 failed | 1 passed (2)`, and the failure was `expected 'core.show_more.invalid' to be 'core.show_more.view'`.
5. **Full package type check** `node --max-old-space-size=8192 node_modules/typescript/bin/tsc --noEmit -p tsconfig.json`. This was run once, before the lead's override, and before the shown-look marker existed. It exited 0 with no errors. A second run was cancelled when the lead forbade package-wide typechecks, and no process was left.
6. **Changed directories, before the marker:** `node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql src/runtime/llm src/framework/environments/evidence`.
   - parallel: `Test Files 4 failed | 355 passed (359)`, `Tests 4 failed | 3101 passed (3105)`. The four failures:
     - `evidence-loop.test.ts`, "runs one domain-declared initial observation…" (expected: routed a);
     - `evidence-loop-tool-failure.test.ts`, "counts a failed action as a change…" (expected: routed a2);
     - `evidence-loop-unknown-tool.test.ts` (expected; I updated it, since no other team has it);
     - `core-look.test.ts`, "is Core's alone…", which exposed the flaw in the first show_more fix.
   - real-sql: `Test Files 4 passed (4)`, `Tests 5 passed (5)`. This includes `environment-run-cache-prefix` and `request-prefix`.
7. **After the marker:** `node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql src/runtime/llm/harness-options src/runtime/llm/unknown-tool src/framework/environments src/programs/_shared`. These are the changed folders plus every reader of the evidence build scope; all of `src/runtime/llm` had already run in step 6.
   - parallel: `Test Files 1 failed | 162 passed (163)`, `Tests 1 failed | 1530 passed (1531)`. Passing among them: `shown-core-look` (2), `core-look` (5), `evidence-loop-unknown-tool` (5), `evidence-build-scope` (13).
   - The one failure is `programs/_shared/assistant/tests/generated-module.test.ts`, "assistant-tools.generated.json drifted", on the list-runs endpoint's `onePerFlow`. That endpoint is untouched here and nothing under `src/programs` or `src/server` changed in this tree, so the failure is pre-existing on this base.
   - real-sql: `Test Files 14 passed (14)`, `Tests 65 passed (65)`.
8. **Targeted type check, as the lead directed:** `node C:/Users/osrs_/FluxStuff/!FluxIQ/scripts/typecheck-changed.mjs --cwd C:/Users/osrs_/FluxStuff/fxwork/t1147/!FluxIQ` gave `typecheck-changed: 10 file(s) in 1 project(s), 0 error(s), 41.4 s`.
9. **Harness unit test:** `node --test scripts/any-environment/lib/tests/cache-account.test.mjs` gave `pass 2, fail 0`.
10. **Harness, first attempt:** `node scripts/any-environment/run.mjs --world hub --task set-two --model simulated` refused with `fluxiq was built from other source than is here now`. The harness cannot start without a build, so I built `fluxiq` only.
11. **Build:** `node scripts/build-cache/cli.mjs fluxiq:build` reported `inputs changed: packages/fluxiq; stored in the shared store (21595 file(s)…)` and took 721 s. No other package was rebuilt; contracts, sdk and client-gateway-websocket were already current.
12. **Simulated harness:** `node scripts/any-environment/run.mjs --all --model simulated` gave `336 row(s): 285 passed, 0 failed, 51 pending.`
    - Pending rows are marked pending on known defects, for example WD-7 on `orders / hold-and-back`.
    - The cache line printed on no row, because a simulated model records no cache usage.
13. **Structure audits:**
    - Core: `node scripts/structure-audit.mjs` gave `structure-audit: passed (475 warning(s), 1279 baselined)`. The only warning on my files is advisory: `registry.ts` is 410 lines, and it was already 408 at HEAD.
    - Downstream: `node scripts/structure-audit.mjs` in the t1147 tree gave `structure-audit: passed (243 warning(s), 524 baselined)`.

**Tokens per decision, before and after.** See the table in section 3; it is in bytes of the cached prefix, from the
offline run. Live figures (2026-12-04, before the fix): decision 1 wrote about 16,000 tokens; decision 2 read 0 and
wrote about 17,250. The expected live figures after the fix are about 16,400 to 16,700 read and about 350 written at
decision 2. They are not measured live, because live calls were not allowed.

## Not verified

- **No live model run.** The after-fix live cache figures (read and written per call) are projected from the offline
  byte prefix, not measured. The harness's new cache line has been exercised only by its unit test and by simulated
  runs, which record no cache usage. It shows up on the first live run.
- **The end-to-end forward run** (`core.run_flow` with `forward`, then its closing look answered) waits on routed a3,
  the one line in `flow-part.ts`. The marker, the frame and `core.show_more`'s answer are tested through the registry
  binding, not through a real forward run.
- **Routed a and a2** (t1144's test files) are not applied, so those two tests fail in this tree until they are.
- **No full package type check after the marker was added**, as the lead directed. The changed-files check covered all
  10 changed TypeScript files and found 0 errors.
- **Other providers' caching** (any provider that caches prefixes automatically) gains from the same stable head. That
  is shown only by the provider-neutral part of the request being identical, not measured on such a provider.

## Open questions or contradictions found

- **`after_mutation` tools can still change the head.** A tool whose domain declares `repeatPolicy: "after_mutation"`
  (Core's built-in state snapshot) is still withheld until an act, so its offer moves and that run's cache goes with it.
  The environment path does not use one. Fixing it is routed (b), in `evidence-loop.ts`, which another team owns.
- **My first show_more fix was wrong, and `core-look.test.ts` caught it.** Answering `{}` from anyone would have given
  the model a look action. The final fix keeps that refusal and moves the decision to a Core frame.
- **`hooks/look` vs the shown look.** Core now has two "Core's own look" frames: `move: "core"`, which is passive and not
  presented, and `look: "shown"`, which is presented. `person-needed-tool-calls.ts` takes its look as a core move
  (passive). If the model reads that answer as its current view, it may want `look: "shown"` too. I did not trace that
  path.
- **Docs.** `docs/architecture/environments.md` (off-limits) describes `core.show_more`'s opening. It could gain one
  sentence on the forward run's shown look.
- **Versions.** fluxiq needs a patch bump if it is published (two fixes, and new exports
  `runAsAutomationStudioShownCoreLook` / `automationStudioShownCoreLookRunning`). `.structure-baseline.json` needs no
  change.
