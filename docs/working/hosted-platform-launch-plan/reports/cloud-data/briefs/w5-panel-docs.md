# Brief W5 panel-docs (worker)

Goal: the panel's Data page, rebuilt on the shared page kit and the data API, and the documentation: a person sees
every dataset in the workspace, previews rows, exports, sets up API access and connects a tool, in plain words.

Read: `briefs/checks.md`; `reports/cloud-data/interfaces.md` ("Lead rulings": address, text answer, vocabulary);
`reports/panel-product/kit-design.md` (kit usage, binding); `reports/cloud-data/w4b-routes-sdk.md` (routes as built),
`w0-core-hooks.md` ("Snapshot lifecycle"), `w3-mirror.md` (mirror behaviour and connection fields).

Owns (Core tree): `apps/web/src/features/data/**` (rebuild; delete what the new page replaces, no leftovers),
`apps/web/src/app/(panel)/data/**`, `docs/architecture/cloud-data.md` (new), one data guide in `docs/fluxnodes/`
(new file) and its line in that folder's index if one exists.
Must not touch: the kit (`features/panel-kit/**`; if it lacks something, stop and report it), navigation, other
pages and features, routes, Core packages.

Page (`/data?project=&flow=&run=`, all optional; deep links select and scroll to that item):
- Kit only: PageLayout, PageSection, ResourceView for every async section, DataTable, StatusChip, EmptyState,
  ErrorState, LoadingState, SkeletonRows, InlineNotice, Button/LinkButton, Field, Modal, AlertDialog. Colours from
  tokens only; no page-specific empty, error or status styles; never `features/programs/components`.
- Sections: datasets (Flow filter, search, latest rows count, last updated, run count); a dataset's runs with status
  and each run's text answer when it has one; a row preview through the rows API with paging (labelled as a preview,
  with the full count); Export (CSV, JSON, NDJSON; this run or the whole history; a view choice in plain words); an
  export that fails says "The data changed while it was exported." with an "Export again" button.
- "API access": how to read this data with an API key (link to the keys page, the endpoint, one copyable SDK
  example), shown only to people with data:Read.
- "Connect a tool": status ("Ready", "Updating", "Unavailable since ..."), create, rotate and revoke the read-only
  login with AlertDialog confirmations; the password is shown once in a Modal with copy buttons and a clear "you will
  not see this again"; host, port, database, user, `sslmode=require`; "Rebuild" for people with
  data:ManageConnections. Hidden when the server has no mirror.
- Words: "Data", "Export", "API access", "Connect a tool", "cloud browser"; never environment, runner, VM, mirror,
  ledger or snapshot in the UI. No em dashes.

Docs: `cloud-data.md` covers where data lives, the ledger and hook, the snapshot lifecycle (from W0), the API, export,
the mirror and login, tenant isolation per path and operations (rebuild, Postgres down). The fluxnodes guide shows a
developer reading their Flow's data with `client.data` and connecting `psql`, with every name introduced before use,
using a generic example (no web extension, no web terms outside the example).

Tests: component tests beside the feature for each state (loading, empty, error, data, export failure and "Export
again", password shown once, revoke confirm, no-mirror hidden, no-permission hidden); deep-link selection.
Acceptance: those tests through the heavy gate; typecheck-changed and the structure audit in the Core tree.
Report: `reports/cloud-data/w5-panel-docs.md`.
