# Step 2 Report: Complete `webEnvironment` Definition (`t1156`)

## Outcome

Partial — all Step 2 changes in `domain/src/environment/**` are implemented and verified with `test-domain.mjs` (`51/51` pass), `environment-proof` (`12/12` pass), `tsc -p tsconfig.json --noEmit` (exit 0), `tsc -p tsconfig.test.json --noEmit` (0 errors in `src/environment/**`), and `structure-audit.mjs` (0 violations and 0 new warnings in `domain/src/environment/**`). `pnpm --filter @fluxiq-web-extension/domain check` exited 1 at `scripts/check/core-build.mjs` because `t1156\!FluxIQ` has unbuilt Core source changes (`packages/fluxiq`), which could not be rebuilt under `Must not touch: Core files`.

## What changed and why

1. **Action metadata (`domain/src/environment/actions.ts`):**
   - Added `consequences: "declared"` to `click`, `keypress`, and `dialog`, and `consequences: { declaredWhen: "submit" }` to `type`.
   - Added `offeredOn: "shown"` and `reads: ["text", "value", "link"]` to `read`.
   - Kept `read_list` without `offeredOn: "shown"` or `reads` so it stays offered only via list node `actions` and retains container identity attributes.
2. **State, layer, and identity attributes (`domain/src/environment/attributes/`):**
   - `attributes/shown.ts`: set `state: "chosen"` on `checked`, `selected`, `pressed`, `current`, and `marked`; set `state: true` on `unchecked`, `open`, `closed`, `disabled`, `required`, `readonly`, `invalid`, `focused`, `value`, `options`, `covered`, and `covers`; preserved `coveredBy: { showToModel: true, modelFormat: "node" }`. None of these carry weights or `idFrom` membership.
   - `attributes/layer-flags.ts`, `attributes/matched.ts`, `attributes/index.ts`: added G24 client-side `wayOut` and `offer` (`{ showToModel: false }`) typed by `WebLayerFlags`, plus G28 `stableName: { weight: 20, compare: "text", showToModel: false }`.
3. **Shared URL helpers (`domain/src/environment/address/`):**
   - Added `parseHttpAddress` and `normalizeAddressKey` (origin, normalized pathname, sorted query params, optional SPA route hash) and updated `scope/http-address.ts` to delegate to `parseHttpAddress`.
4. **Permission checks (`domain/src/environment/check/`):**
   - `navigate`: allows opening `http(s)` navigation when `view.context?.url` is absent or non-`http(s)` (blank/internal tab), while always blocking non-`http(s)` schemes or relative targets without base; otherwise requires resolved target match against `view.context.url` or non-hidden, non-secret node `href`/`link` attributes (handling `" [parameters left out]"` truncated links safely).
   - `select`: requires `call.params.option` to be a string listed in `call.nodes.target.options`, refusing missing/empty `options` or unlisted choices without leaking unshown data.
5. **Scope start check (`domain/src/environment/scope/at-start.ts`, `scope/index.ts`):**
   - Implemented `webEnvironmentScopeAtStart(view, start)` matching origin, normalized trailing-slash-insensitive pathname, and sorted query params.
6. **Lasting action rule (`domain/src/environment/web-environment.ts`):**
   - Confirmed against `domain/src/runtime/llm-evidence/permission.ts` and `web-environment.test.ts` that no control wording classifies lasting acts; kept `lastingAct` omitted and no `lasting` flags on actions.
7. **Trace hooks (`domain/src/environment/trace/`):**
   - Implemented `place(view)` returning normalized URL without fragment or volatile state (`""` when missing/blank), `viewMove(call)` (`navigate` -> `"absolute"`, `scroll`/`tab`/`next_page` -> `"relative"`), and `changedNothing(reply)` detecting `payload.data.skipped === "already_in_state"`.
8. **Recording mappers (`domain/src/environment/recording/`):**
   - Implemented `webEnvironmentRecording` mapping all 8 `WEB_AUTOMATION_EVENTS` across `click`, `type`, `clear`, `select`, `check`, `keypress`, `scroll`, `upload`, `navigate`, `tab`, and `read_list` over `EnvironmentNode`s (supporting `node.secret: readonly string[]` / string, stripping fakepath on upload, preserving Spacebar keypress, and skipping `<select>` navigation/single-char keypresses).
9. **Guidance (`domain/src/environment/guidance/`, replacing `guidance.ts`):**
   - Rewrote `WEB_ENVIRONMENT_GUIDANCE`, `WEB_ENVIRONMENT_SYSTEM_INSTRUCTIONS`, `WEB_ENVIRONMENT_SCRIPT_GUIDANCE`, `WEB_ENVIRONMENT_SCRIPT_EXAMPLES`, and `webEnvironmentRejectionNext` for `[n...]` ids and `web-automation.*` actions without `tN`, `web.output.*`, `core.full_page`, or realistic scenario words, and removed the arbitrary 6-option slice cap in `rejection-next.ts`.
10. **Wiring & exports (`domain/src/environment/web-environment.ts`, `domain/src/environment/index.ts`):**
    - Wired `check`, `recording`, `trace`, `scope.atStart`, and `guidance` into `webEnvironment`, and exported `WebLayerFlags` and guidance modules through `index.ts`.
11. **Tests (`domain/src/environment/tests/`):**
    - Updated `web-environment.test.ts` hidden attributes check (`stableName`, `wayOut`, `offer`) and `core-identity-equivalence.test.ts` (`stableName` weight).
    - Added `actions-and-attributes.test.ts`, `check-and-scope.test.ts`, `trace-and-recording.test.ts`, and `guidance.test.ts`.
    - Performed an explicit fault-injection test mutating `scope/at-start.ts` to ignore query params, confirmed `check-and-scope.test.ts` failed subtest 4, and restored `scope/at-start.ts`.

## Commands run and observed results

All commands ran in `C:\Users\osrs_\FluxStuff\fxwork\t1156\!FluxIQWebExtension` through `heavy-slot.mjs` (`t1156-w2`), after the final edit unless noted as pre-restore mutation check:

- Mutation check (before restoring `scope/at-start.ts`):
  `DOMAIN_TEST_BUILD_LABEL=t1156w2 node domain/scripts/test-domain.mjs src/environment/tests/check-and-scope.test.ts`
  -> exited 1 (`# tests 4`, `# pass 3`, `# fail 1`: subtest 4 failed `AssertionError: false !== true` as expected).
- `DOMAIN_TEST_BUILD_LABEL=t1156w2 node domain/scripts/test-domain.mjs src/environment/`
  -> exited 0 (`# tests 51`, `# pass 51`, `# fail 0`).
- `pnpm exec tsc -p tsconfig.json --noEmit` (in `domain/`)
  -> exited 0 (0 TypeScript errors in `domain/src/`).
- `pnpm exec tsc -p tsconfig.test.json --noEmit` (in `domain/`)
  -> exited 1 with 0 errors in `domain/src/environment/**` and 3 pre-existing errors outside scope in `src/runtime/llm-evidence/node-run/press-effect/tests/error-layer.test.ts` (`lines 21, 47, 57`: `Type 'number' is not assignable to type 'string[]'`).
- `pnpm --filter @fluxiq-web-extension/domain check`
  -> exited 1 at `scripts/check/core-build.mjs`: `FluxIQ Core's build at C:\Users\osrs_\FluxStuff\fxwork\t1156\!FluxIQ is not current with its source` (`fluxiq:build`, `ui-components:build`: `inputs changed: packages/fluxiq`).
- `node --test "scripts/environment-proof/tests/*.test.mjs"`
  -> exited 0 (`# tests 12`, `# pass 12`, `# fail 0`).
- `node scripts/structure-audit.mjs`
  -> exited 1 globally due to 1 pre-existing violation outside scope (`FAIL [working-docs] docs/working/README.md`); 0 violations and 0 new warnings in `domain/src/environment/**` (only pre-existing `warn [file-lines] domain/src/environment/tests/identity-parity.test.ts: 522 lines`).

## Not verified

- `pnpm --filter @fluxiq-web-extension/domain check` full `domain:check` cached run against rebuilt Core (`t1156\!FluxIQ`), because rebuilding Core was outside `Must not touch: Core files`.
- Runtime tests across `domain/src/` outside `domain/src/environment/` (note `press-effect/tests/error-layer.test.ts` currently has 3 type errors against `EnvironmentNode.secret: readonly string[]`).
- End-to-end execution of Core's unexported runtime helpers (`environmentCallRefusal`, `environmentStandsAtStart`, `environmentMovedView`, `environmentRecordedAct`, `environmentTraceStateDomain`) against `webEnvironment` until `fluxiq` exposes them or integration runs inside Core/host tests.

## Open questions or contradictions found

- `t1156\!FluxIQ` has unbuilt `packages/fluxiq` changes causing `scripts/check/core-build.mjs` to halt `domain check`; the lead supervisor should rebuild Core libraries in `t1156\!FluxIQ` and re-run `pnpm --filter @fluxiq-web-extension/domain check`.
- Downstream legacy tests outside owned paths (`domain/src/runtime/llm-evidence/node-run/press-effect/tests/error-layer.test.ts`) pass numeric `secret` values rather than `readonly string[]`, failing `tsc -p tsconfig.test.json --noEmit`.
