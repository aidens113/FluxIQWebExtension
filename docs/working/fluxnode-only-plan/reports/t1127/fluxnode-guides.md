# t1127 fluxnode-guides report

## Outcome
Done. All fifteen files typecheck, no em dashes, no task ids, every relative link and anchor resolves.

## What changed and why (Core tree, `docs/fluxnodes/`)
- `guides/defining-an-environment.md` (new): `defineEnvironment` (attributes with `weight`, `compare`, opt-in `showToModel`, `modelFormat`; `idFrom`, `sameNodeAt`; actions with `params`, `returns`, `lasting`; `lastingAct`), what the model sees and never sees, `registerEnvironment` and a host module, `createEnvironmentClient`, running a FluxNode on it, `createTestEnvironmentClient`, and that the offline engine comes with `registerEnvironment`. Non-web (ticket kiosk) examples, all typechecked. Links the Android example and replay guide.
- `guides/chat-runs.md`: opens by saying the chat is a wrapper over FluxNode runs, mounted with `createChatWidget`, with a `fluxNodes` port built by `fluxNodeRunPortOverSdk(client)` (confirmed in `packages/ui-components/src/chat`). Removed a task id; neutral wording for site/page/address.
- `guides/choosing-models.md`, `retries-and-deadlines.md`, `customizing-prompts.md`, `judging-results.md`: every fragment is now a complete program; examples use a task-list app (`runtime: "android"`, `scope.apps`) rather than a website; "site/page" wording made environment-neutral.
- `guides/safety.md`: added a checked `acts: ["delete"]` permission example, a pointer to the environment's lasting acts, a note that device secrets never reach Core; robot check wording made environment-neutral; "page/site" wording replaced.
- `guides/pinning.md`: added a checked learn-then-pin program (`run`, `exportFlow(name, { pin: true })`, replay); "site" wording replaced.
- `guides/runs-and-people.md`: small wording fixes (start, screen, `sites` or `apps`).
- `examples/android-environment.md`: `z` now imported from `zod` (it was wrongly imported from `fluxiq/automation`); the registration and testing blocks are self-contained and checked; the test uses `node:test` instead of vitest; added the offline-engine paragraph and the `allowUnencryptedConnection` note; removed a task id.
- `examples/pipeline.md`, `custom-prompts-and-criteria.md`, `scraping-with-check.md`: labelled as the web environment, fragments made complete programs; scraping example now says inputs, outputs and check work in any environment.
- `guides/authenticating.md`, `examples/per-run-overrides-http.md`: unchanged (already passing, web wording there is about browser security or a labelled web spec).

## Commands run and observed results
`node .../doc-examples/check-docs.mjs fluxnode-guides <15 files>` printed:
```
blocks checked: 37; skipped (nocheck): 1
typecheck: PASS
```
Em dash grep and task-id grep over the fifteen files: no matches. Link and anchor script (scratchpad `links-fg.mjs`): printed only `links done`.

## nocheck blocks
One: `examples/android-environment.md` line 120 (`client.ts`). It imports the step 1 file and a device driver the reader writes, neither of which can exist in a single-block check. The same client shape is fully checked in `defining-an-environment.md` section 3.

## Code differs from the inventory
- Inventory said the examples were all web and the missing guide was needed: done.
- Four files failed typecheck only on syntax first; once fixed, semantic errors also showed (missing imports, `fluxiq` and `node` undefined, `z` wrongly from `fluxiq/automation`). All fixed.
- Brief says `registerEnvironment` is in `fluxiq`; in code it is exported by `fluxiq/automation` (and `framework/environments`), so the docs import it from `fluxiq/automation`.

## Places describing the two changing things
- Run ending status: `chat-runs.md` ("None of the four endings is a failure" table: `achieved`, `budget_out`, `stopped`, `waiting_for_person`), `scraping-with-check.md` ("Handling every ending" switch), `retries-and-deadlines.md` and `judging-results.md` (prose on `budget_out`, `stopped`, `waiting_for_person`). No `failed` status is mentioned, as in the code today (`FluxNodeRunResultView.status`).
- Starting screen recording: nothing written. `defining-an-environment.md` and the Android example describe `start` only as where a run begins, and note start/scope are not yet checked against an environment's `scope` functions (taken from `docs/architecture/environments.md`, not re-verified in code).

## Not verified
- The statement that `start`/scope are not yet checked against an environment's own `scope` functions was copied from the architecture doc, not traced in code.
- No example was run against a live engine; only typechecked.

## Open questions
- `createChatWidget`'s exact `fluxNodes` option name is taken from `chat-widget.ts` comments (`transport.fluxNodes`); worth one more look by the README owner so the chat wording matches.
