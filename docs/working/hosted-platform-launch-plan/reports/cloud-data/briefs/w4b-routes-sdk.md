# Brief W4b routes-sdk (worker)

Goal: the data API `GET /api/platform/v1/data/**` (plus the panel-only connection and rebuild routes), its shared
zod contracts, the SDK data client, and the IAM route rows, so a person or a BI script reads every row with an API
key and nothing from another workspace.

Read: `briefs/checks.md`; `reports/cloud-data/interfaces.md` (I3-I7; "Lead rulings"); design.md section 3 (routes,
shapes, errors) as amended; the built shapes in `reports/cloud-data/w2-read-export.md` (services),
`w1-ledger.md` (I6 server accessors), `w3-mirror.md` (I5), `w4a-api-key-channel.md` (I7 route context).
Pattern to follow: `apps/web/src/app/api/platform/v1/environments/` (route.ts + `server/with-*-route.ts`).

Owns (Core tree): `apps/web/src/app/api/platform/v1/data/**` (new); `packages/contracts/src/platform-data/**` (new),
its export entry in `packages/contracts/package.json` and one barrel line; `packages/sdk/src/data/**` (new), one getter
line in `packages/sdk/src/client/fluxiq.ts` (`client.data`) and one export line in `packages/sdk/src/index.ts`
(and `client.ts` if that is the browser entry); ONLY your own rows in `apps/web/src/lib/app-route-iam/contracts.ts` and
`packages/fluxiq/src/platform/iam/catalog/app-route-actions.ts` (never the generated mirrors; the lead regenerates).
Must not touch: `platform/data-access/**`, `platform/data-mirror/**`, `apps/web/src/server/data/**`,
`lib/workspaces/routes/**`, `platform/iam/**` beyond your rows, other routes, panel pages.

Rules:
- IAM: `data:Read` on read routes, `data:Export` on export, `data:ManageConnections` on connection and rebuild
  (panel callers only). Read and export routes opt in to the API-key caller. The scope's `projectAllowed` uses the
  route context's `projectAllowed(action, projectId)` from I7. identity-enterprise adds the action names to the
  catalog; if they are not there yet, add nothing to their structure and report it.
- Answers `{ ok: true, ... }` / `{ ok: false, code, error }`; other-workspace or disallowed ids answer 404 with the
  same body as missing. Export responds with the service's stream; the client aborting closes the snapshot (prove
  with a real aborted HTTP stream: the I2 grant's condition 2, HTTP half). Connection POST answers
  `Cache-Control: no-store`; the password appears only in that one answer.
- SDK `client.data`: `projects()`, `datasets()`, `dataset()`, `runs()`, `rows()` as an async iterator over every
  page, `changes({ since })`, `export()` returning the response stream; zod-validated through the existing transport.

Tests (provider-free): route tests for every route, with panel session and API key; another workspace's ids answer 404;
a project the key or person may not read answers 404 and is absent from lists; `data:Export` missing refuses export;
an aborted export closes its snapshot at once; the SDK pages through 10,000 rows exactly against a test server or
a stubbed fetch.

Acceptance: those tests and `vitest related` on changed files through the heavy gate; typecheck-changed and the
structure audit in the Core tree. Report: `reports/cloud-data/w4b-routes-sdk.md`.
