# Brief W4a api-key-channel (worker-heavy)

Goal: every panel route built on `workspaceRouteContext` (Core `apps/web/src/lib/workspaces/routes/`) accepts an SDK
API key session as a caller, so the data API (and later other platform v1 routes) serve API keys with the same
workspace pinning and IAM as the panel. Granted by the lead (G2), with adversarial tests.

Read: `briefs/checks.md`; `reports/cloud-data/interfaces.md` ("Lead rulings", scope); design.md section 3 "Auth" and
"Tenant isolation, per path". Then the route folder above and the existing API-key proof in
`apps/web/src/app/api/fluxnode/server/select-api-key.ts`, `KeySessionService.authenticate` in
`packages/fluxiq/src/platform/keys/runtime/create-key-session-service.ts`, `apps/web/src/lib/app-route-iam/`.

Owns (Core tree): `apps/web/src/lib/workspaces/routes/**` (including `streams/` and `tests/`). Nothing else.
Must not touch: `platform/keys/**`, `platform/iam/**`, `app-route-iam/**`, `select-api-key.ts`, any route file.
If a change there is needed, stop and report the exact need.

Interface to provide (I7, W4b codes against it):
- A route contract opts in to the API-key caller explicitly (for example `callers: { "api-key": ... }` as the
  contract shape already allows; find the shape and use it, do not invent a parallel one). Routes that do not opt in
  refuse API keys exactly as today.
- The resolved context exposes `channel: "panel" | "paired-client" | "api-key"`, the principal, and
  `projectAllowed(action, projectId): Promise<boolean>`, which asks IAM for that action on that project resource for
  this caller (so project-level IAM and any key restriction apply). Report how an API key is limited to projects
  today (key record, IAM policy on the key's principal, or nothing); if nothing exists, say so plainly.
- Streams: an API-key stream is re-authenticated and re-decided on each chunk, as panel streams are; a revoked or
  expired key ends the stream at its next chunk.
- The workspace comes only from the key's enrolled principal. A request naming a workspace (header, query, body)
  never changes it.

Adversarial tests (in `routes/tests/`, provider-free): revoked key; expired session; key from another deployment
(audience or engine instance mismatch); a valid key whose workspace differs from ids in the path (answers like
missing); forged `fluxiq-client`, `x-workspace`-style and cookie headers alongside a key; a panel cookie and a key
together (pick one rule, document it, test it); a non-opted-in route given a key; an API-key stream revoked
mid-stream; a malformed bearer. Plus the existing context and stream tests still pass.

Acceptance: those tests and `vitest related` on changed files pass through the heavy gate; typecheck-changed and the
structure audit pass in the Core tree. Report: `reports/cloud-data/w4a-api-key-channel.md`, including the I7
shapes exactly as built.
