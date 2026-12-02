# fluxnode-reference report

## Outcome
Done. The harness prints `typecheck: PASS` over the eight files.

## What changed and why (Core tree, `docs/fluxnodes/`)
- `README.md`: says FluxNodes are the only way in and that web is one environment; adds an Android spec example and a "What the model sees" section (ids, `showToModel` attributes, actions); the learned-Flow section now names the offline test, repairs being saved and the on-by-default switches; the quickstart is one complete program (define, connect, run, read the result) and points to the new connection page; the page list links it.
- `reference/spec.md`: `runtime` is the environment the steps run in (the `runtime` its client gives `defineEnvironment`); `start` and `scope` described as the environment's terms, with the single check Core makes today (web start inside `scope.sites`); `sites` marked web, `apps` marked app environments; an Android example beside the web one; secret-input example moved to Android; the register block is a complete program.
- `reference/errors.md`: `spec.start_*` codes say they apply to the web environment; added `run_request.context_on_resume`; new "Connection issue codes" (`connection.url`, `connection.key_empty`, `connection.token_form`) and "Environment client codes" (`environment_client.invalid_url`, `unsupported_url`, `insecure_url`, `credential_unsupported`).
- `reference/limits.md`: `scope.sites`/`apps` labelled by environment kind; site/page wording replaced; new Connections table (key 16384, token 4096 visible ASCII, address rule).
- `reference/overrides.md`: example moved to an Android environment; three partial snippets are `nocheck`; site wording replaced.
- `reference/sdk-connect.md`: FluxNodes-only framing; no plain address option in the SDK, tokens out of the address; examples use placeholder hosts and a literal token; new "The Node key chain" (order checked against `packages/sdk/src/keys/credential-chain.ts`).
- `reference/http-api.md`: spec example is Android; new "Calling any other server" (bearer, cookie, `FluxIQ-Client`); local-engine wording trimmed.
- new `examples/connecting-to-servers.md`: local engine (runs a node), hosted panel (Node and browser, `paired-client`), self-hosted (`api-key` signing key), cloud (`panel-session`), settings, key chain, a refusal table, and the environment client with `allowUnencryptedConnection` stated as common.md says (two complete examples; the SDK has none).

## Where the code differs from the inventory
- `runtime`: the inventory and brief call it an environment's id. In code `defineEnvironment` has both `id` and `runtime`, and the FluxNode's `runtime` is the environment's `runtime` field (`EnvironmentDefinition.runtime`: "The FluxNode runtime id it serves"). I wrote it that way.
- Scope is not environment-defined in code: `fluxNodeScopeSchema` validates only `sites`, `apps`, `acts`. I described exactly that rather than "scope is defined by the environment". `start` is checked only for `web` (`checkWebStart`); other runtimes keep it as written.
- `errors.md` lacked `run_request.context_on_resume`, which `SdkErrorCode` has; added.

## Commands run
- `node .../check-docs.mjs fluxnode-reference README.md reference/{spec,errors,limits,overrides,sdk-connect,http-api}.md examples/connecting-to-servers.md`
  last two lines: `  skipped ...overrides.md:155` / `typecheck: PASS` (22 blocks checked, 4 skipped).
- Em dash grep, task-id grep: no hits. Link and anchor script over all eight files: no broken file link; one flagged anchor (`runs-and-people.md#a-runs-context`) is pre-existing and does resolve (heading "A run's `context`").

## `nocheck` blocks and why
- `spec.md:94` check signature as a type sketch (`true | false | "a reason"`).
- `overrides.md:58`, `:123`, `:155`: partial object fragments (`{ mode: ... }`, `overrides: {...}`).

## Places describing the two changing things
- Run ending status: README "How a run ends", `errors.md` intro ("ends only as achieved, budget_out, stopped or waiting_for_person"), `http-api.md` result and events sections. All describe the four statuses in `FLUXNODE_RUN_STATUSES` today.
- Starting-screen recording: not described in my files.

## Not verified
- No live server was contacted; the connection examples were typechecked, not run.
- The `README.md` quick-start key paragraph (long, mixes setup and data-directory ownership) was left in place; moving it to a guide is outside my owned files.
- Consistency with the root README quick start was checked by intent only: another worker is editing it.

## Open questions
- Should the README claim that a `web` FluxNode needs an attached environment client? I said so in one sentence and linked the Android example; the web extension's own client is documented downstream.
