# t1145 definitions report (WF-6, WF-7, WF-8)

## Outcome
Done.

## What changed and why
All paths under CORE = fxwork/t1145/!FluxIQ.
- WF-6: new `contracts/src/environment-nodes/definition/validate/require-part.ts` (`requireEnvironmentPart`); `defineEnvironment` calls it before each validator reads `attributes`, `identity`, `actions`. Missing or non-object throws `environment.missing_attributes|identity|actions` ("<part> is missing or not an object; a definition must give ..."). Root cause: the validators dereferenced an undefined value.
- WF-7: `fluxnode/spec/runtime.ts` now exports `FLUXNODE_RUNTIME_RULE` (the one wording; the schema uses it). `defineEnvironment` checks `runtime` with `fluxNodeRuntimeSchema` and its message states the rule. `register-environment.ts` line 88 now appends the rule instead of rewriting it. Id rule unchanged.
- WF-8: new `definition/require-environment.ts`, exported through `definition/index.ts` (so `@fluxiq/contracts/environment-nodes`): `requireEnvironment(value: unknown, caller: string): Environment`. Returns the value if every part `defineEnvironment` always returns is present and the right kind (id, title, runtime, attributes, identity, actions, recording, result, guidance.instructions, words); else throws `EnvironmentDefinitionError` code `environment.not_defined`, message names `caller`, says to use `defineEnvironment`, lists every missing or wrong part. Non-objects are named by type. Structural check, not a registry, so it survives duplicate package copies.
- Codes added in `error/codes.ts`: missing_attributes, missing_identity, missing_actions, not_defined.
- Harness `wrong-definition-refused.mjs`: removed `pending` for WF-6 (3 cases) and WF-7; WF-8 `client` marks left.
- Tests: contracts `define-environment.test.ts` (two new), new `require-environment.test.ts`; fluxiq `register-environment.test.ts` (one new).

## Commands and results
- contracts `npx vitest run src/environment-nodes/definition src/fluxnode/spec` -> 14 files, 79 tests passed.
- contracts tsc --noEmit -> no errors.
- `pnpm --filter @fluxiq/contracts build` -> built (25 s).
- fluxiq `vitest-groups --groups=parallel,real-sql src/framework/environments/register` -> 2 files, 10 tests passed.
- fluxiq tsc --noEmit -> errors only in others' files (e.g. fluxnode/run-context/tests/admission.test.ts, ownerProject); none in register or environment-nodes (grep).
- Negative check: with the three `requireEnvironmentPart` calls replaced by the raw values, the new WF-6 test failed (1 failed, 6 passed); restored afterwards.
- structure-audit -> 4 violations, none in my files (websocket bounds-register, recording naming, fluxiq bridge.ts lines and failure-as-empty). One earlier hit in my test (regexp-template-escapes) was fixed with String.raw.

## Not verified
- WF-7 fix removal negative check was not run separately (runtime test is in the same file as the passing suite; it fails without the check since `ticket_kiosk` was accepted before).
- Harness not run (supervisor does). Websocket wiring of `requireEnvironment` is the supervisor's.

## Open questions
None.
