# Brief: handlers-add-ons (sub-supervisor, Opus)

Goal: the MVP launch plan's W6. One Core handler interface (I4) for every moment a run needs someone other
than the model (a person check, a sign-in, a permission question, a takeover), chained, with two
first-party handlers: pause and ask the person in the chat (today's behaviour, the default) and hand-off
through the developer's own HTTP API with a deadline and callback. Developers register handlers per
FluxNode, per run (through FluxNode `overrides.handlers`) or per workspace. Extension add-ons: a published,
permissioned messaging API through `externally_connectable` plus one first-party sample add-on (remote
code loading is forbidden by Chrome). Docs for handler and add-on authors.

Rules: a handler can never skip the permission question for a dangerous act (asked once at Flow or chat
start, never mid-Flow, no PIN); person-check pauses stay at every humanness level; FluxIQ ships no solver;
the step log records which handler resolved each need; a handed-off need is a wait, never a failure.

Prior work: branch `task/t902-handlers-add-ons` in both main checkouts, local only, never pushed, far behind
`dev`. Read it with read-only git (`git show`, `git diff dev...task/t902-handlers-add-ons`) to salvage its
design and tests; do not merge it. Its security notes are in `C:/Users/osrs_/FluxStuff/fxwork/.held/finish-branches/`.

Owns (Core): `packages/fluxiq/src/runtime/parking/**`, `runtime/automation-parking/**`,
`runtime/handlers/**` (new), the `handlers` part of `packages/contracts/src/fluxnode/overrides/**`,
`docs/fluxnodes/handlers.md` (new).
Owns (extension): `apps/extension/src/background/add-ons/**` (new), `docs/architecture/add-ons.md` (new).
Must not touch: the manifest (hosted-sign-in owns it; send the exact `externally_connectable` key in your
report); other fluxnode contracts (hosted-runs); answer-first engine (t1182); panel pages.

Read: `briefs/common.md`; `C:/Users/osrs_/FluxStuff/!FluxIQWebExtension/docs/working/mvp-launch-plan.md`
sections "I4. Person-needed handlers" and "W6"; Core `docs/fluxnodes/` overview.

Acceptance: today's person-check and permission-question tests pass unchanged; handler-chain unit tests
(resolved, handed off, declined falls through); the HTTP hand-off passes a provider-free test against a local
callback server, including deadline expiry becoming a plain wait for the next handler; a FluxNode override
registers a handler; the sample add-on's message is refused without its permission and accepted with it;
Core's docs check passes. Team: about 3 workers (worker-heavy for the chain and safety rules).
