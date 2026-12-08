# Brief W3 spending (worker): billed model cost per run, project, workspace; spending limits
Core tree `C = C:/Users/osrs_/FluxStuff/fxwork/t1187/!FluxIQ`. Shared rules: `C:/Users/osrs_/FluxStuff/!FluxIQWebExtension/docs/working/hosted-platform-launch-plan/briefs/common.md` (read first). Team interfaces: `C:/Users/osrs_/FluxStuff/fxwork/t1187/!FluxIQWebExtension/docs/working/hosted-platform-launch-plan/reports/commerce/interfaces.md` (S4, S5). Never commit or run mutating git.
Context (from a read-only search, verify it): customers keep their own model keys; model cost is shown, never
billed. Durable per-Flow spend is `AutomationStudioFlowBootstrapCreationSpendStore`
(`C/packages/fluxiq/src/framework/automation-service/service/creation-spend.ts`, record
`runtime/flow-authoring/bootstrap/creation-spend/record.ts`, has projectId and flowId); the API endpoint
`get-flow-spend` (`api-contracts/automation/endpoints.ts:152`, handler `programs/automation-studio/api/handlers/runs.ts:68`)
serves it; a run's cost is in run detail metrics (`get-flow-run-detail`). No cost record carries the model key id or
the acting person. The one pre-call refusal point is `AutomationStudioLlmCallAdmission.admit()` in
`runtime/llm/build-purse/call-admission.ts`; the key is chosen by `chooseAutomationStudioCallerModelKey`
(`runtime/models/secrets/caller-key-choice.ts`). Those files are NOT yours.
Goal:
1. Usage read model in `C/apps/web/src/server/commerce/usage/`: billed model cost for the signed-in workspace as a
   total, per project, per Flow and per run, for a chosen month, read through the workspace's own FluxIQ
   (`workspaceRouteContext` / `lib/workspaces`, see `app/api/platform/v1/commerce/server/with-commerce-route.ts` for
   the route pattern) and the existing Core APIs above. Name figures "estimated" where the source is an estimate.
2. S4 in `C/packages/fluxiq/src/platform/commerce/spending/`: a SQLite limit store (create, change, remove, list;
   each change audited with who and when) and `ModelSpendAuthority` (`authorize`, `record`; monthly UTC window;
   a team limit applies to every member of the team; a person limit to that person; the tightest applying limit
   decides; two concurrent authorizations cannot both pass the last allowance: reserve inside one write
   transaction, `record` settles the reservation to the actual figure). Usage by team for chargeback:
   `summarizeByTeam(workspaceId, month)`.
3. Routes `C/apps/web/src/app/api/platform/v1/commerce/{usage,spending}/**`: GET usage (`commerce:ViewInvoices`),
   GET/PUT/DELETE spending limits (`commerce:SetSpendingLimit`). They work in every mode that has the workspace
   (usage is useful on a local panel too); spending limits need no billing provider. Write their contract lines for
   `lib/app-route-iam/contracts.ts` in your report; do not edit that file.
4. No panel page: the usage page is built later on panel-product's shared page kit (another brief). Give your
   routes typed answer shapes in `server/commerce/usage/types.ts` that a page can render directly.
5. In your report, the exact wiring the lead needs outside your paths: where `authorize`/`record` are called around a
   model call, and how the key id and acting person reach that point.
Owns: `C/packages/fluxiq/src/platform/commerce/spending/**`, `C/apps/web/src/server/commerce/usage/**`,
`C/apps/web/src/app/api/platform/v1/commerce/{usage,spending}/**` (all new).
Must not touch: every other path, including `platform/commerce/index.ts` (report your export lines), runtime/llm,
models/secrets, `platform/iam/**`, navigation, `server/commerce/*.ts` top-level files.
Checks: gate label `w3-commerce`, one at a time:
`node C:/Users/osrs_/FluxStuff/fxwork/.heavy-slots/heavy-slot.mjs run w3-commerce -- pnpm --filter fluxiq exec vitest run src/platform/commerce/spending`;
same gate, `pnpm --filter @fluxiq/web exec vitest run src/server/commerce/usage src/app/api/platform/v1/commerce`
(fluxiq build through the gate first if needed). `node C:/Users/osrs_/FluxStuff/!FluxIQ/scripts/typecheck-changed.mjs --cwd C`;
`node scripts/structure-audit.mjs` in C. No-web-words check stays green in `platform/commerce/spending`.
Report: `C:/Users/osrs_/FluxStuff/fxwork/t1187/!FluxIQWebExtension/docs/working/hosted-platform-launch-plan/reports/commerce/w3-spending.md`, ending with the return contract from common.md.
