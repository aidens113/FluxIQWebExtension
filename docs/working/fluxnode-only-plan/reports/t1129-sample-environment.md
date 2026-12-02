# t1129 report (partial: key guide only)

## Outcome
Partial. First stopped as Blocked: `environments/tests/fake-client.ts`, `kiosk-context.ts` and
`docs/fluxnodes/guides/replay-and-offline-building.md` are changed in t1125's tree
(`task/t1125-fluxnode-followups`). The lead re-scoped to brief item 2 only (the key guide and its links). Items 1
(sample environment, `--example` flag, environment tests moved) and 3 (quick start using the sample) are not done and wait for t1125 to merge.

## What changed and why
Core tree `C:/Users/osrs_/FluxStuff/fxwork/t1129/!FluxIQ`:
- New `docs/fluxnodes/guides/keys-and-access.md`: the three server kinds (local, self-hosted, hosted), how to get an API key (`fluxiq init`, then `POST /api/keys` with the SPKI base64url public key, signed in to the panel), a paired-client token (gateway pairing, approved in Security > Devices and apps), the panel session, where model keys go (Settings > AI keys), and what each credential may do (paired clients narrowed to `programs.read/write`, `runtime.control`, `flows.write`).
- `README.md` quick start step 3 and `docs/fluxnodes/README.md` (Pages list, and the connect paragraph) link to it. Neither file is in t1125's changes.

## Commands run and observed results
- `git -C .../fxwork/t1125/!FluxIQ status --porcelain` and `diff --name-only dev...HEAD`: README.md, docs/fluxnodes/README.md and the new file are not listed.
- `node check-docs.mjs t1129keys docs/fluxnodes/guides/keys-and-access.md` -> `blocks checked: 6; skipped (nocheck): 0` / `typecheck: PASS`.
- `node check-links.mjs` on the three changed docs -> `links checked: 53; broken: 0`.
- `node scripts/structure-audit.mjs` -> `structure-audit: passed (446 warning(s), 1325 baselined).`
- No em dashes in the new file (grep count 0).

## Not verified
- The harness's `node_modules` links point at the t1127 tree's built packages, not t1129's (I did not relink shared scratchpad). The snippets use only `FluxIQ.connect` and credential shapes.
- The `fetch("/api/keys")` console flow was read from `apps/web/src/server/key-sessions/management/handle.ts`, not run against a live panel. "The panel has no screen for this" rests on a grep of `apps/web/src/features` for `/api/keys` and `publicKey`, which found none.
- Local first-run sign-in wording is general (the `local` profile keeps the loopback `admin` account); I did not run the panel.
- `pnpm --filter fluxiq check`, the environment tests and `fluxiq dev --example kiosk` were not run (nothing in them changed).

## Open questions or contradictions
- The README quick start says model keys go under "Secret Keys" settings; the panel code routes AI keys to Settings > AI keys (`/settings#ai-keys`), and "Saved logins and keys for Flows" is separate. The new guide uses the panel's wording; the README and `docs/fluxnodes/README.md` quick start still say "Secret Keys". Worth aligning when the quick start is rewritten after t1125.
- No panel UI enrolls an API key; only `POST /api/keys`.
