# Brief: hosted-sign-in (sub-supervisor, Opus)

Goal: unit HC6. The extension connects to whichever server the person chooses, local, FluxIQ Cloud
(`app.getfluxiq.com`, configurable) or a self-hosted URL, only through `@fluxiq/sdk` configured for that
server (standing rule: no connection of its own). On a hosted or self-hosted server the person signs in
with the panel's own sign-in through a fixed-client PKCE flow in a controlled tab; the extension keeps a
private credential bound to that exact server, instance and person. Today `createHostedPkceProtocol` has
no caller, so the extension cannot connect to a `service` server. Then make the extension store-ready:
least host permissions, data minimisation, a store listing and privacy policy draft (drafts only, never
published or submitted).

Start from the built foundations: `background/credentials`, `background/authentication-tabs`,
`background/authentication-attempts` (t914) and the design `C:/Users/osrs_/FluxStuff/fxwork/.held/hosted-cloud/designs/hc6.md`
(its t925 and t928 waits are long merged). The panel owns configuration and projects; the extension only
picks a server, signs in and shows the work.

Added 2026-12-07 (user: "it should just be a button that leads to the core panel"): one "Run in cloud"
button in the extension (Chrome side panel and Firefox popup) opening the connected server's panel
`/cloud/run?project=<projectId>&flow=<flowId>` (I-CLOUD-LINK) in a new tab, shown only when discovery says
`cloudEnvironments: true` (I-CLOUD-CAP). Nothing else cloud-related in the extension. You own
`apps/extension/src/panel/cloud-button/**` (new) and the one line that mounts it.

Owns (extension): `apps/extension/src/background/{connection,connect,credentials,authentication-attempts,authentication-tabs}/**`,
`background/connection.ts`, `background/reconnect-watchdog.ts`, `shared/constants.ts`, `shared/protocol.ts`,
the manifests and their build config, the server section of the extension's settings panel; store and
privacy drafts under `docs/store/` (new).
Owns (Core): the SDK's connection and credential files in `packages/sdk/src/client/` (transport, connect
options, unreachable notice); `packages/fluxiq/src/platform/connect/**`; `apps/web/src/server/connect/**`;
`apps/web/src/app/connect/**`; `apps/web/src/app/api/connect/**`.
Must not touch: the SDK's run, event and answer files (hosted-runs); sign-in, sign-up and reset pages
(identity-enterprise); `platform/iam/**`; content scripts; `background/add-ons/**` (handlers-add-ons, which
will send you one `externally_connectable` manifest key to add).

Read: `briefs/common.md`; the plan's "Authentication Contract" and "Journeys" in
`C:/Users/osrs_/FluxStuff/!FluxIQWebExtension/docs/working/hosted-platform-launch-plan.md`; `hc6.md`; the
extension's `docs/architecture/` connection docs; Core `docs/fluxnodes/` connection guide.

Acceptance (local Docker `service` rehearsal via `fluxiq-cloud up`, provider-free): a fresh account signs in
from the Chrome extension (headed, on the panel's own pages), connects, and runs a scripted chat Flow on a
realistic scenario; the session survives an extension restart; revoking the client in the panel ends it
(`fluxiq.revoked`); switching back to the local server works; no page or content script can read the
credential; a wrong-server credential is refused; the Firefox build connects too. Security findings go to
`fxwork/.held/hosted-sign-in/`. Team: about 4 workers (worker-heavy for the protocol and credential
binding, worker for UI, manifests and drafts).
