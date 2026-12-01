# c8: FluxNode home-project access wired in production

## Outcome
Done. Core's runtime now passes `projectAccess` to `createFluxNodeService`, so a person may name as a run's or Flow's home only a project the panel's own decision lets them read.

## What changed and why
All paths under `C:/Users/osrs_/FluxStuff/fxwork/t1114/!FluxIQ/packages/fluxiq/src/programs/_shared/`.
- `key-access/directory-actor.ts` (new): `directoryActor(identity, userId, sessionId, client)`, extracted unchanged in logic from `authority.ts`. Exported from `key-access/index.ts`. `authority.ts` now calls it through a thin local `actorOf` (same defaults), so key use is unchanged.
- `project-access/fluxnode-project-access.ts` + `index.ts` (new): `fluxNodeProjectAccess({ api, identity })`. Resolves the actor (enabled user, role, paired-client filter) from the identity source, then `api.decideUnrecorded({ action: "studio:ListFlows", permission: "programs.read", resources: { kind: "project", projectId }, programId: "automation-studio" })`. Unknown or disabled person is false. An undecided answer (null decision or a failure) throws `project access undecided`, never allowed.
- `runtime.ts`: passes `projectAccess: fluxNodeProjectAccess({ api, identity: options.secretKeyIdentityAuthority ?? (async () => identityAccess) })`, plus its import.
- `project-access/tests/fluxnode-project-access.test.ts` (new, `real-sql`): real `createGlobalProgramRuntime`, two members each owning a project.

## Commands run and observed results
- `npx vitest run src/programs/_shared` (packages/fluxiq) -> 49 files, 323 tests passed.
- `npx vitest run --root packages/fluxiq src/programs/_shared/project-access` -> 5 tests passed: service profile own allowed / other's refused (also paired client); unknown and disabled person refused; policy outage rejects "project access undecided", empty policies refuse; local profile; end-to-end through `runtime.fluxNodes.start`: another member's home -> `invalid_request` "No project you may use...", own home -> passes the home check and reaches `unknown_fluxnode` (the test registers no FluxNode, so "starts" is shown as getting past the home check).
- `node --max-old-space-size=8192 node_modules/typescript/bin/tsc --noEmit -p .` -> no output, no errors.
- `node scripts/structure-audit.mjs` (Core root) -> "4 violation(s) across 1 rule(s)", all `[as-never]` in the other worker's paths (`runtime/llm/evidence-loop/tests/framework-draft.test.ts`, `.../rerun/tests/rerun-place.test.ts`, `runtime/llm/kept-rows/tests/kept-rows.test.ts`, `runtime/llm/repeat-guard/loop-detection/tests/detector.test.ts`). None in my files, so it does not pass overall yet.

## Profiles
`local` and `self-hosted`: the registry decides by permission alone, so any member with `programs.read` may name any project, as in the panel (tested for `local`). Refusal of another member's project holds under `service` only.

## Not verified
No live browser or paid run. `self-hosted` profile not tested separately. The test does not run a complete FluxNode.

## Open questions
None.
