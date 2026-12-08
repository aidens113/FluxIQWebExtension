# Brief W6 rehearsal (worker)

Goal: prove the cloud-data acceptance list end to end in the local Docker `service` rehearsal, provider-free, and
report exactly what was seen. Change no product code; a defect goes in the report with its cause and evidence.

Read: `briefs/checks.md`; `briefs/cloud-data.md` "Acceptance" (extension tree, hosted-platform-launch-plan/briefs);
`reports/cloud-data/w3-mirror.md` (what the stack must provide, env names); the cloud-ops wiring the sub-supervisor
names in your dispatch message; `packages/cloud/README.md` for `fluxiq-cloud up`/`down`.

Owns: your report, and throwaway files under `C:/Users/osrs_/AppData/Local/Temp/claude/s/151142623022/scratchpad/cloud-data-w6/`
(a rehearsal config, scripts). Must not touch: any file in either tree.

Steps (each with its command and observed output in the report; never print a password, key or token):
1. Bring up the `service` rehearsal from the Core tree with the data mirror included, project label
   `cloud-data`, never port 4000.
2. Provider-free cloud run: a scripted Flow (no model call) that writes a table of known rows; its rows appear on the
   Data page (fetch the page HTML through the panel with a session, or the panel's data routes) and in the mirror.
3. A 10,000-row dataset (scripted): export through the panel route in CSV, JSON and NDJSON; parse each and compare
   every value with the source; record byte sizes and times.
4. API with an API key (SDK key enrolled through the existing key flow): page through all rows with `@fluxiq/sdk`
   `client.data.rows()`; count and compare; another workspace's dataset, run and project ids answer 404.
5. `psql` (inside the postgres image, over TLS, `sslmode=require`) with the read-only login from the panel's
   Connect a tool: reads its own tables; INSERT, CREATE and temp tables refused; other workspace's database refused
   and its tables not listable; plain TCP refused; after revoke, refused and an open session ended.
6. Drop and rebuild the mirror from the panel route; a full ordered dump before and after is identical.
7. `fluxiq-cloud down` with the project label; confirm no container, network or volume with the label remains and
   no background process of yours is running.

Report: `reports/cloud-data/w6-rehearsal.md`: a table of acceptance items with pass or fail, the evidence, and for
each failure its cause and how far the step got.
