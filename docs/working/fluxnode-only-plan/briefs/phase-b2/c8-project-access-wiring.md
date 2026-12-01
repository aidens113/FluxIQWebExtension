# Brief c8: wire the FluxNode home-project access check in production (t1114 phase B2)

Tier: worker. Core tree `C:/Users/osrs_/FluxStuff/fxwork/t1114/!FluxIQ`, package `packages/fluxiq` (paths under its `src/`).

**Goal.** Lane s1 added the port `FluxNodeProjectAccess` (`framework/automation-service/service/fluxnode/homes/project-access.ts`) and the optional `projectAccess` on `createFluxNodeService`, so a person may name as a run's or a Flow's home only a project they may use. Production does not pass it yet. Wire it at the `createFluxNodeService({...})` call in `programs/_shared/runtime.ts` (about line 416), deciding through the same program registry decision the panel's `list-flows` read uses: `api.decideUnrecorded({ actor, action: "studio:ListFlows", permission: "programs.read", resources: { kind: "project", projectId }, programId: "automation-studio" })`, with the actor resolved from the person the way `programs/_shared/key-access/authority.ts` `directoryActor` does (enabled user, role, paired-client permission filter, the identity source being `options.secretKeyIdentityAuthority` when given, else `identityAccess`). An undecided answer throws (the service turns that into `internal`); it is never read as allowed. The full suggested snippet is in `C:/Users/osrs_/FluxStuff/fxwork/t1114/!FluxIQWebExtension/docs/working/fluxnode-only-plan/reports/phase-b2/s1-home-and-engine-ending.md` lines 110-136. Put the decision in its own small module under `programs/_shared/` (one exported thing per file, with a barrel) rather than growing `runtime.ts`, and reuse `directoryActor`'s logic rather than copying it if it can be exported cleanly.

**Test through the real registry** (in that module's `tests/` folder): with the `service` IAM profile, two members each owning a project: the person's own project is allowed, the other member's is refused, an unknown person is refused; and one end-to-end case through `createGlobalProgramRuntime` showing a FluxNode run naming another member's home is refused while one naming their own starts. Say what the `local` and `self-hosted` profiles decide (s1 reports they allow any member with read permission, as the panel does).

**Owned:** `programs/_shared/runtime.ts`, `programs/_shared/key-access/**` (only to export `directoryActor`'s logic), the new module and its tests.

**Must not touch:** `framework/**`, `runtime/**`, `client-gateway/**` (t1119), `apps/web/src/server/connect/**`, versions, baselines, git (never run mutating git), working docs other than your report. Another worker edits `runtime/llm/**` and `service/answer-first/**` now.

**Rules:** file tools only for writes (no shell redirects, no `sed -i`). Both repositories are public: describe only the rule as it holds; write no exploit steps or descriptions of past weaknesses. Mark real-SQLite tests `// @fluxiq-test-group real-sql`.

**Acceptance (quote each command and its output):**
- `npx vitest run src/programs/_shared` in `packages/fluxiq` -> all pass;
- `node --max-old-space-size=8192 node_modules/typescript/bin/tsc --noEmit -p .` -> no errors in your files;
- `node scripts/structure-audit.mjs` at the Core root -> passed.

**Report:** `C:/Users/osrs_/FluxStuff/fxwork/t1114/!FluxIQWebExtension/docs/working/fluxnode-only-plan/reports/phase-b2/c8-project-access-wiring.md`. End with the return contract.
