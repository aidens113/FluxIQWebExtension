# Report l-docs (t1125)

## Outcome
Done.

## What changed and why
All in Core `C:/Users/osrs_/FluxStuff/fxwork/t1125/!FluxIQ`, Markdown only.
- `failed` ending (from `ending-codes.ts`, `result.ts`, `create-fluxnode-service.ts`, `run-fluxnode.ts`, `run-fluxnode-pipeline.ts`): `docs/fluxnodes/README.md` (five endings, `failed` row, three codes, "a failed step does not end the run"), `guides/chat-runs.md` (failed row, wording), `guides/runs-and-people.md`, `examples/pipeline.md`, `examples/scraping-with-check.md` (new `case "failed"`), `reference/http-api.md` (line 244 "never ends as failed" corrected). `errors.md`, `packages/sdk/README.md` and the rest of `http-api.md` already agreed.
- `allowUnencryptedConnection`: `reference/sdk-connect.md` (address list, option paragraph, example, replaced the "no option" text), `examples/connecting-to-servers.md` (new section "A plain address on a trusted network", refusal table rows, removed "SDK has no such option" lines), `guides/keys-and-access.md`, and `docs/operations/self-hosting.md` (also said "no option").
- Removed class: `docs/integrations/client-gateway-websocket.md` (the only remaining mention was line 632; the ~528-530 and ~664 mentions were already gone), `packages/client-gateway-websocket/README.md` (no mention existed at line 21; added a sentence on what the package exports now and that the class was removed).

## Commands run and observed results
- `check-docs.mjs t1125docs <12 changed .md>` -> `blocks checked: 33; skipped (nocheck): 0` / `typecheck: PASS`
- `check-links.mjs <12 changed .md>` -> `links checked: 94; broken: 0`
- `grep -rnE "four ways|never \"fails\"|never fails|one of four" --include=*.md .` (excluding node_modules, docs/working) -> two hits, both a different meaning, left alone: `llm-flow-bootstrap.md:1338` (a lookup never fails the task) and `automation-studio-native-nodes.md:449` (processing never fails a run).
- `node --max-old-space-size=8192 scripts/structure-audit.mjs` -> `structure-audit: passed (455 warning(s), 1325 baselined)`. (Plain run needs the larger heap, as the k report found.)

## Not verified
- The `FluxIQ.connect` option text is from the k report and the connect-options.ts doc comment; I did not run a plain-http connection.
- The new example blocks were type-checked by the checker against built packages only.

## Open questions or contradictions found
- Line numbers in the brief for the websocket docs were stale; those mentions had already been removed.
