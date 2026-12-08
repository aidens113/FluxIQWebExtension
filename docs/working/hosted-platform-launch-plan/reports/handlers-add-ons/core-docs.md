# Brief: core-docs (worker), workstream handlers-add-ons, tree C:/Users/osrs_/FluxStuff/fxwork/t1190
Goal: Core's author documentation for person-needed handlers (I4): how a developer registers a handler and what
it receives and may answer, including the first-party HTTP hand-off protocol, so a developer can build one from
the docs alone.
Owns (Core tree `C:/Users/osrs_/FluxStuff/fxwork/t1190/!FluxIQ` only): `docs/fluxnodes/handlers.md` (new); one
additive link line in `docs/fluxnodes/README.md`; a new `## Handlers` section in `docs/fluxnodes/reference/overrides.md`
(plus `handlers` in its list of groups if it has one). No code edits, no mutating git.
Must not touch: any source file, any other doc, generated `docs/reference/**` and `packages/*/docs/reference/**`.
Read (the code is the truth; read it, do not guess):
- `C:/Users/osrs_/FluxStuff/fxwork/t1190/!FluxIQWebExtension/docs/working/hosted-platform-launch-plan/briefs/common.md`
  (binding: vocabulary, no web words in Core docs except inside an example).
- Core `packages/contracts/src/fluxnode/overrides/handlers/**` (Need, outcomes, registration and its schema limits),
  `packages/contracts/src/settings/registry/entries/handlers.ts`.
- Core `packages/fluxiq/src/runtime/handlers/**`: `types.ts`, `chain/port.ts` header and `chain/{solve,relay}.ts`
  (order, deadlines, the person last, permission relay only), `registry/**` (in-process plugin form),
  `default-factories.ts`, `http/**` (request body, headers, signature, responses, retries, redirects, address guard,
  callback route, status codes).
- The two worker reports beside this brief: `core-chain.md` and `http-hand-off.md` (what was built).
- Existing style: `docs/fluxnodes/README.md`, `docs/fluxnodes/guides/settings.md`, `docs/fluxnodes/reference/overrides.md`.
Write `handlers.md` for a developer, plain English, every name introduced before an example uses it:
1. What a person-needed moment is (a check only a person can pass, a permission question; sign-in has no raiser
   yet), and that the person is always asked first and can always answer; a hand-off is a wait, never a failure.
2. Registering: the `handlers` setting at every layer (server file, panel workspace/project, client, FluxNode
   `overrides.handlers`, run), merge by id, `{ use: "off" }`, order; the in-process plugin form for self-hosters.
3. The rules a handler cannot change: a permission question is only relayed, never answered; checks still pause at
   every humanness level; FluxIQ ships no solver (a developer's own, under the site's terms and their responsibility).
4. The HTTP hand-off protocol: request JSON and headers, the signature and how to verify it in Node (a short example),
   the answers (resolved, handed_off with untilMs, declined, 4xx/5xx), retries, redirects, the deadline, the callback
   (path, auth, body, every status code), what data leaves and never leaves, `liveView` (a cloud run's live view link).
5. The step log `need` record and `actorId: "handler:<id>"` on a settled answer.
Acceptance (run in the Core tree and read the output): `pnpm docs:check` passes (if it fails only on generated
reference drift unrelated to your files, say so with the exact lines); `node scripts/structure-audit.mjs` passes.
Report: append below this brief in this same file; short, with commands and observed output. End with the return contract.

---

# Report: core-docs (worker), 2026-12-07

## Outcome
Done, with one pre-existing docs:check failure outside my files (below).

## What changed and why
Core tree `C:/Users/osrs_/FluxStuff/fxwork/t1190/!FluxIQ`:
- `docs/fluxnodes/handlers.md` (new): needs and kinds, the person always first and last, registering (setting at all seven layers, merge by id, `off`, order), in-process plugin form, the three rules a handler cannot change, the HTTP hand-off (request JSON and headers, signature with a Node verify example, answers, retries, redirects, 64 KiB reply bound, callback path/auth/body/every status, address guard, what leaves and never leaves, `liveView`), the `need` step record and `handler:<id>`.
- `docs/fluxnodes/README.md`: one link line in the Guides list.
- `docs/fluxnodes/reference/overrides.md`: `handlers` row in Layering and a new `## Handlers` section (field rules).
No code, no other docs, no git.

## Commands run and observed results
- `node scripts/structure-audit.mjs --rule docs-links` -> `structure-audit: passed (0 warning(s), 0 baselined).`
- `node scripts/structure-audit.mjs` (whole) -> `structure-audit: passed (0 warning(s), 0 baselined).`
- `pnpm docs:check` -> fails only at its second step: `Error: docs/reference/framework-reference.md is stale: the public surface changed. Run pnpm docs:reference`. This is generated reference drift already on the branch (core-chain reported the same drift); not caused by my files, which I may not touch.

## Not verified
- Example values (ids, URLs) are illustrative. The Node verify snippet was not executed.
- `secretRef`: http-hand-off found no default secret resolver, and `DEFAULT_FACTORIES`/`default-factories.ts` bind is the engine's; until bound, an `http` entry is recorded `unavailable`. The doc says "the name of a stored secret" and "an entry no factory can build is recorded unavailable" but does not describe how a secret is stored.
- The in-process example imports `automationStudioProcessNeedHandlers` from `fluxiq/automation`; I did not confirm that subpath exports it (the runtime handlers barrel exports it, the public entry may not).
- The `level` value shown in the log example (`client`) is a guess at the format; the code records a layer name.

## Open questions
- Confirm the public export path for the registry, and the layer names in the `need` record, before release.
