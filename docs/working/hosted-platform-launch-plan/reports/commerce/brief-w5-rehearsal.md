# Brief W5 rehearsal (worker): the billing acceptance journey in the local Docker service rehearsal
Core tree `C = C:/Users/osrs_/FluxStuff/fxwork/t1187/!FluxIQ`; extension tree `E = C:/Users/osrs_/FluxStuff/fxwork/t1187/!FluxIQWebExtension`.
Shared rules: `C:/Users/osrs_/FluxStuff/!FluxIQWebExtension/docs/working/hosted-platform-launch-plan/briefs/common.md` (read first; Docker rules, port 4000, labels). Team interfaces:
`C:/Users/osrs_/FluxStuff/fxwork/t1187/!FluxIQWebExtension/docs/working/hosted-platform-launch-plan/reports/commerce/interfaces.md`; what W1-W4 built: `C:/Users/osrs_/FluxStuff/fxwork/t1187/!FluxIQWebExtension/docs/working/hosted-platform-launch-plan/reports/commerce/w*.md`. Never commit or run
mutating git.
Goal: prove the commerce acceptance end to end in the `service` rehearsal on the `fake` provider (config
`C/packages/cloud/examples/local-environments.config.json`) and keep the stripe-mock journey passing
(`examples/local.config.json`). Add a smoke check `C/packages/cloud/src/smoke/check/billing-journey/**` (new) that,
over HTTP as a customer would: signs up / signs in, starts a checkout of the browser-plus-seat plan, completes it
through the fake provider's signed webhook, reads `active` with the grant; creates and starts an environment (admitted);
reads metered usage after one sampling interval and an invoice; asks for the portal URL; sets cancel at period end
(through the fake provider's state, as a customer's portal action would) and reads `cancel-at-period-end`; moves the
fake to period end and reads `ended`; a new environment start is refused while the one already running stays running;
delivers a duplicate and an out-of-order (older) webhook and reads no change; a forged `fluxiq_account_id` is refused;
two keys of one workspace share one allowance; two concurrent creates for the last slot admit exactly one; then
account export and delete (use what exists; if export has no route yet, say so, do not build it). Then the
self-hosted smoke and the plain local panel (`node scripts/run-fluxiq-web.mjs`, port other than 4000) show billing
404 and make no billing call.
Wire the check into `smoke/run/service-smoke.ts` with ONE line only (cloud-ops owns that file; name the line in the
report). Fix commerce defects you find only inside commerce paths (`platform/commerce/**`, `server/commerce/**`,
`api/platform/v1/commerce/**`); anything else: stop that item and describe the cause precisely.
Owns: `C/packages/cloud/src/smoke/check/{billing-journey/**,checkout-journey.ts,webhook.ts,webhook-poster.ts}`,
`C/packages/cloud/src/smoke/stripe-mock-fixture.ts`, their tests; one line in `service-smoke.ts`; commerce paths
for defect fixes.
Must not touch: the rest of `packages/cloud`, `deploy/**`, `server/environments/**`, iam, provisioning.
Order: (a) write the check and its unit tests over the existing smoke fakes (`smoke/check/tests/fake-core.ts`) and run
cloud vitest; (b) only if `C/apps/web/src/features/panel-kit/index.ts` exists (the lead merges Core dev in; the new
billing pages import it, so the panel image cannot build without it) run the live rehearsal; otherwise stop after (a)
and say so. Current plan shape: `billing.plans.<id>.lines[]`; metering, invoices, seats are in the composition.
Checks: `fluxiq-cloud up|smoke|down` per the package README, through the heavy gate
(`node C:/Users/osrs_/FluxStuff/fxwork/.heavy-slots/heavy-slot.mjs run w5-commerce -- <command>`); image builds the same.
`down` afterwards; remove only resources labelled with your project. cloud vitest for your files through the gate.
`node C:/Users/osrs_/FluxStuff/!FluxIQ/scripts/typecheck-changed.mjs --cwd C`; `node scripts/structure-audit.mjs` in C.
Report: `C:/Users/osrs_/FluxStuff/fxwork/t1187/!FluxIQWebExtension/docs/working/hosted-platform-launch-plan/reports/commerce/w5-rehearsal.md`: each acceptance item, observed or not, with the command and the
observed output line; ending with the return contract from common.md.
