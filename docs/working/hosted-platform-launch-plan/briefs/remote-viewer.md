# Brief: remote-viewer (sub-supervisor, Opus)

Goal: unit HC-V, the web remote viewer and takeover (user, 2026-11-23: "a way for user to see whats goin on
via vnc type viewer", "web based ofc"), plus hardening the dedicated-browser runner image (HC7's image part).
The design is fixed in the plan's Current State, "HC-V. Web remote viewer and takeover": Xvfb display in the
runner container, a VNC server bound to the container network only, Core proxies it as a WebSocket behind
the signed-in panel session, noVNC in an ordinary panel page, watch-only by default, "Take control" parks
the running Flow (I-PARK) and hand-back resumes it from where it waited with the person's changes as the new
state; lasting acts never repeat; every view and takeover written to the audit log.

Work: runner image (non-root, Chromium sandbox on, pinned Chromium and extension build, Xvfb, VNC on the
internal network only); browser-host runner mode serves the display; the I-ENV `viewerAddress` method in
the driver interface plus the docker and fake drivers; Core viewer proxy route with IAM `environments:View`
and `environments:TakeControl` (I-IAM names) and owning-tenant checks; a revoked session closes an open
view; the panel's Environments page (list, start and stop through hosted-runs' existing API, live view,
take control); the run page links to the live view of the environment running it.

Owns (extension): `deploy/runner/**`, `packages/browser-host/**`.
Owns (Core): `packages/fluxiq/src/platform/environments/docker/**`; the single I-ENV method in the driver
interface; `apps/web/src/server/environments/viewer/**` (new); `apps/web/src/app/api/platform/v1/environments/[environmentId]/viewer/**`
(new); `apps/web/src/app/(panel)/environments/**` (new); the noVNC dependency line in `apps/web/package.json`;
a new `docs/architecture/remote-viewer.md`.
Must not touch: hosted-runs' environment controller, leasing and environment routes; `platform/iam/**`
(identity-enterprise adds your two actions); `runtime/parking/**` (call it, do not edit it); commerce;
the extension's background or content code.

Read: `briefs/common.md`; the plan's Current State and Phase 3 in
`C:/Users/osrs_/FluxStuff/!FluxIQWebExtension/docs/working/hosted-platform-launch-plan.md`;
`C:/Users/osrs_/FluxStuff/fxwork/.held/hosted-cloud/hosted-cloud.md` "I5" and t953; Core
`docs/architecture/cloud-platform.md` and `dedicated-browser-environments.md`.

Acceptance (local Docker `service` rehearsal, provider-free, scripted model): tenant A can never open tenant
B's view (adversarial test with forged ids); a revoked session closes an open view; watch-only sends no
input; a takeover parks and resumes one realistic task (company-website) with its Flow intact and no
repeated lasting act; no VNC port reachable from outside the container network (probe it); the viewer works
in Chrome and Firefox (headed browser on the panel's own pages is allowed); audit entries exist for view and
takeover. Team: about 4 workers (worker-heavy for the proxy and isolation, worker for image and page).
