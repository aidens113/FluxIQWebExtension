# B4: the call's runtime (t1114 I-3)

## Outcome

Done. `AutomationStudioAnswerFirstCallerOptions` has a new field, `runtime?: AutomationStudioRuntimeView`. When a call to
`generateFlowBootstrapAdaptation` passes one, every read of the evidence binding, host boundary, native nodes, IO and
domain made for that call comes from the view, including reads deep inside the attempt, trials and the provider
resolver. When the field is absent, the bound slots are read exactly as before. service.ts got shorter: 4304 to 4302 lines,
and its method count did not change.

## What changed and why

- **New `service/runtime-selection/`** (`slots.ts`, `index.ts`, `tests/`). It holds `AutomationStudioServiceRuntimeSlots`,
  the one resolver for "the call's runtime":
  - It holds the four bound slots: evidence, host, nodes and io.
  - Each getter reads an `AsyncLocalStorage` scope that belongs to the instance. Inside a selected call the getter returns
    the view's value. An absent view slot comes back as absent; it never falls back to the bound slot. Outside a call the
    getter returns the bound value.
  - `domainId` returns the view's domain inside a selected call. Outside one it returns `bound io?.domainId`, which is
    `undefined` when no IO is bound, exactly what the service used to read.
  - Setters always write the bound slot, so a bind made during a call still binds the service.
  - `within(options, body)` removes `runtime` from the options before `body` sees them. This is necessary because
    `answer-first/caller/options.ts` rejects any field it does not know, and I do not own that file. Options with no
    `runtime` key, or no options at all, reach `body` as the same object that was passed in.
  - The view is read once, when the call starts. Its evidence goes through the same bind check the service uses
    (`automationStudioLlmEvidenceRuntimeBindingChecked`), and the result is cached per binding so it keeps one identity.
  - A view with no IO of its own uses the process's single IO registry (it is keyed by domain) under the view's domain.
- **`service.ts`**:
  - The four private slot fields became one field: `private readonly slots = new AutomationStudioServiceRuntimeSlots()`.
  - Every `this.{nativeNodeRuntime,llmEvidenceRuntime,hostRuntime,ioRuntime}` was rewritten mechanically to
    `this.slots.{nodes,evidence,host,io}`, and `this.ioRuntime?.domainId` became `this.slots.domainId`. That is 123 sites,
    including the bind methods, the trial-collaborator executor, the provider resolver and the conversation closures.
  - `generateFlowBootstrapAdaptation` now wraps its existing body in `this.slots.within(answerFirst, (answerFirst) => …)`.
    No lines or methods were added.
- **`flow-bootstrap-commands/contracts.ts`**: adds `runtime?: AutomationStudioRuntimeView` with a doc comment, plus a type
  import. `AutomationStudioAnswerFirstKeptCallerOptions` is a `Pick`, so the runtime is never kept.
- No registry instance was created anywhere.

## Commands run and observed results

- `npx vitest run src/framework/automation-service/service/runtime-selection` (from packages/fluxiq) -> `Test Files 2 passed (2)`, `Tests 10 passed (10)`. That is 8 unit tests in `slots.test.ts` and 2 service-level tests in `call-runtime.test.ts`, which is marked real-sql.
- `npx vitest run src/framework/automation-service/service/answer-first/attempt/tests` -> `Test Files 28 passed (28)`, `Tests 146 passed (146)`.
- `npx vitest run src/framework/automation-service/service/trial-ports src/framework/automation-service/service/answer-first/caller` -> `Test Files 10 passed (10)`, `Tests 41 passed (41)`.
- **Mutation check.** I temporarily changed `within` to skip the scope. The selected-runtime test then failed with
  `expected 'stopped_by_person' to be 'achieved'`, while the no-runtime test still passed. I restored the code and the
  test passes again.
- `pnpm --filter fluxiq check` -> tsc printed no errors (build-cache line: "stored in the shared store"). An earlier run
  caught two weak-type errors in my own test (`TS2559`/`TS2353`). I fixed them by typing the test options as
  `AutomationStudioAnswerFirstCallerOptions`. Nobody else's in-flight changes produced errors.
- `node scripts/structure-audit.mjs` (Core root) -> `passed (590 warning(s), 1747 baselined)` and "1 baseline entries can
  be lowered". The lowerable entry is service.ts file-lines, 4304 to 4302. Baselines are outside my brief, so I did not
  run `pnpm structure:baseline`. An earlier run flagged a statement-packing violation in my test (line 89); I fixed it.

## What the tests prove

- **With a view.** The service is bound to a decoy library binding, an empty node runtime, and an IO registry under
  domain `decoy`. The view carries the real library binding and nodes for domain `library`.
  - The attempt is `achieved` and confirmed by the caller's 3-row check.
  - The decoy recorded no calls, and the bound nodes' `getTargetHooks` and `listDefinitions` were never called.
  - Every view hook call named `"library"`.
  - Every model request carried the view's domain instructions (`view-1`).
- **Without a view.** The bound slots are used: hooks were called with `undefined` as before, and requests carried
  `bound-1`.

## Not verified

- Full suites, the extension and live runs were not run, per the narrow-checks rule.
- The many non-build service paths renamed to `this.slots.*` (recordings, runtime sessions, recovery) are covered only by
  the typecheck and the tests above. Outside a selected call their getters return the bound values unchanged.

## Open questions or contradictions found

1. **Domain readers outside my files.** `trial-ports/environment.ts:65` and `project-parts/control-keys.ts:18` work out the
   domain as `executor.io?.domainId`. Inside a selected call that is the view's domain only when the process has an IO
   registry bound. Production always binds one (`framework/index.ts:229`), and my test binds one too. A process with no IO
   at all would make those two readers pass `undefined`, the same as the bound path does today. Having them read the
   call's domain directly would need those files.
2. **A person's press does not keep the view.** The view is a live object and is not kept with the attempt, so Carry on
   or Run again from the panel runs in the bound environment. The FluxNode resume path (service/fluxnode, another lane)
   has to pass `runtime` again on every call.
3. **Work that outlives the call** stays in the call's async context: a parked run resumed later by someone else's
   request does not. I found no `setInterval` in automation-service that a call could start.
4. **`nodesIdentity` is not applied per call.** `readTrustedModuleIdentities(service)` (diagnostics) still reports the
   bound runtime's identity.
