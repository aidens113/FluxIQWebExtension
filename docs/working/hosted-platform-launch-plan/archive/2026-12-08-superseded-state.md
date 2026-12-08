# Hosted platform plan: state superseded by the 2026-12-07 execution

Moved from the plan's Current State on 2026-12-08. Kept for the trace and the HC-V design it records; the
workstreams in the plan's Current State supersede its status lines.

**User direction, 2026-11-23 (superseded by the 2026-12-07 execution):** "for now we'll only focus this week on getting the core product 100% working". This plan stays paused until the core product is proven (the data-first plan's recorded-run proofs and supervised paid round). The web viewer below is to be recorded here, not built this week.

**What a hosted web task really does today (lead's trace of the code, 2026-12-02, answering the user: "what actually happens if a user launches a cloud web task"):**
- The panel composes FluxIQ without `fluxNodeHosts` (`apps/web/src/lib/fluxiq.ts` has none; only `fluxiq dev --browsers N` wires the pool, `server/cli/run-dev.ts:53-57`), so a hosted FluxNode run never leases a cloud browser. Its actions go to the person's own paired extension session (`runtime/client-gateway-transport.ts` `selectSession`, which fails closed for a session the acting person may not use).
- Nothing starts a dedicated environment when a run starts; only the panel's environment routes do (`apps/web/src/app/api/platform/v1/environments/**`).
- With no client connected, each action is refused `environment.no_client` (`framework/environments/views/client-session.ts`); **what the run ends as was not traced.** It must be a plain wait for the person ("connect your browser"), never a loop or a failure. Goes to the next FluxNode follow-ups task.
- Gaps before a cloud web task works on its own: hosted runs lease the customer's environment, start it on demand, the watch-and-take-over viewer (HC-V), the VM driver, deployment.
- Doc drift: `docs/architecture/dedicated-browser-environments.md` still says service routing drops enrolment tickets; the code routes them (`apps/web/src/server/browser-trust/resolve-route.ts:22`).

**Cloud browsers since the 2026-11-17 snapshot (lead, from dev history 2026-11-23):**
- Merged into dev 11-18 and 11-19:
  - t943: a dedicated browser enrols only into its own tenant.
  - t948: checkout plans by quantity; admission counts dedicated browsers.
  - t953: hosted dedicated browsers on local Docker. This covers the panel's environments API (create, list, start, stop and change), a Docker environment driver, the `deploy/runner/Dockerfile` runner image, and the browser host's runner mode, which takes its enrolment ticket on stdin and serves one browser for its own workspace only.
- The earlier managed browser host (t907, 11-12) is proven locally on Chromium.
- All of this runs only in local Docker. No real VM fleet, no shared compute, no deployment.
- So the 11-17 "not built" items "environment controller", "tenant-bound enrolment" and "Linux runner image" now exist in local form. "A remote viewer" still has no code: a 2026-11-23 search for noVNC, websockify, x11vnc, screencast and viewer code in Core `apps/web`, `packages/fluxiq` and downstream `browser-host`/`deploy` found none.

**HC-V. Web remote viewer and takeover (planned unit; user asked 2026-11-23 for "a way for user to see whats goin on via vnc type viewer", "web based ofc").** Lead's design, recommended to the user on 2026-11-23:
- **Display.** The runner container draws its headed Chromium on a virtual display (Xvfb), with a VNC server attached to that display only. The panel shows it through noVNC in an ordinary page; the user installs nothing. A full display is chosen over Chrome's page screencast because a person taking over needs the browser chrome, the extension's side panel, native dialogs and file pickers, which a page-only screencast cannot show.
- **Access.** The VNC socket is never published. Core proxies it as a WebSocket behind the signed-in panel session. Only the environment's owning tenant can open it, under an IAM action of its own (for example `environments:View` and `environments:TakeControl`). Each view and takeover is written to the audit log.
- **Modes.** Watch-only by default. "Take control" grants input, and automation on that environment waits: the running Flow parks as a person-needed ask, never a failure. Handing back resumes it from where it waited, with the person's changes treated as the new page state. Lasting acts already done are never repeated.
- **Use.** The same viewer serves the takeover requests that login, MFA and person checks raise (Phase 3), and the run page links to the live view of the environment running it.
- **Acceptance.** Tenant A can never open tenant B's view. A revoked session closes an open view. Watch-only sends no input. A takeover parks and resumes one realistic task with its Flow intact. No VNC port is reachable from outside the container network. It works in Chrome and Firefox panels.
- **Owners.** Downstream `deploy/runner` (display, VNC) and `browser-host` runner mode. Core panel route, proxy, IAM action and viewer page (paired Core plan).
- **Schedule.** After the core product is proven. Slots into Phase 3 (VM runner and remote viewer on staging, 12-04 in the critical path above).
