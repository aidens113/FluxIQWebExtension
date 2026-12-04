# Brief (worker): a client that leaves and comes back mid-run is one client

**Goal.** A client of any environment may lose its connection while a FluxNode run explores or repairs, and come back under a new session. Today the result is reached and stored, and the run then ends `offline_engine_failed` (`ambiguous_context`): the run's recording holds operations sent to two sessions and `client-gateway/trace-matcher/trace-admission.ts` (`servedSession`) refuses it. The user's rules: "a task ends only with its final result or with its budget gone"; every exploring run goes through the offline engine; a recording that should run and cannot is a failure. So the recording must be readable: the offline engine runs the Flow against it.

**Trees.** Core `C:/Users/osrs_/FluxStuff/fxwork/t1142/!FluxIQ`, downstream beside it. The branch holds t1134 (`defineEnvironment`, unpushed) merged on `dev`. Read `docs/architecture/environments.md`, then the trace code from the admission outward (`client-gateway/{trace,trace-matcher,trace-replay}/**`, the offline world in `answer-first/offline-engine/**`, `framework/environments/offline/**`).

**What must hold.**
1. Sessions are one line of operation only when the recording itself proves it: the same client (its paired identity), the same environment, and one ended before the next opened. Two clients at once, or sessions that overlap, or a client the recording cannot name, stay refused in plain words. Never by "there were several, take the first".
2. The matcher, the opening and delivered views, the claimed view, the act records (a lost answer reconciled on the new session) and the walker all read the joined line in recorded order. Nothing recorded on either session is dropped. A view carried over from the first session is never taken as the second's starting view unless the recording says the second sent one; where it holds none, say not covered at that point, as a recording with no start screen does.
3. The live run itself: waiting for the client, resuming on the new session, and a lasting act whose answer was lost on the first session is never made twice (t1134's reconcile).
4. Later runs replay with 0 model calls on one session, and on a client that leaves and returns during the replay.
5. Engine restarted mid-run with the client reconnecting is the same case: cover it, or name what stops it.
6. Nothing web. No count, no timeout changed, no second path. No backward compatibility.

**Owned paths.** `packages/fluxiq/src/client-gateway/{trace,trace-matcher,trace-replay}/**`, `answer-first/offline-engine/**`, `framework/environments/offline/**`, their `tests/`, `docs/architecture/environments.md` and `docs/fluxnodes/guides/replay-and-offline-building.md` for the sentences this changes. `offline-engine/{engine,world,check}.ts` and `answer-first/attempt/*` are also edited by t1131 and t1138 elsewhere: keep edits there narrow and list the lines. Must not touch: `scripts/any-environment/**` (t1140), downstream source.

**Proof.** Through the real gateway and `createEnvironmentClient` with `fluxiq.run` and a scripted model: explore with a drop and return (before the first act, between acts, during a read, during a lasting act whose answer is lost), then three replays with 0 model calls, one with a drop. Each new rule has a test that fails with the rule taken out.

**Heavy steps**, one at a time, through `node C:/Users/osrs_/FluxStuff/fxwork/.heavy-slots/heavy-slot.mjs run t1142-<job> --need-gb <n> -- <command>`; if one waits long, keep waiting. Build first: `pnpm --filter @fluxiq/contracts --filter @fluxiq/sdk --filter fluxiq --filter @fluxiq/client-gateway-websocket build`. Ports 4000, 3000, 4777 stay free (port 0). No git, no live model.

**Acceptance.** fluxiq `tsc` (`node --max-old-space-size=8192 node_modules/typescript/bin/tsc --noEmit -p .`); in `packages/fluxiq`, `node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql src/client-gateway src/framework/environments src/framework/automation-service/service/answer-first src/framework/automation-service/service/fluxnode src/framework/tests`; `node --max-old-space-size=8192 scripts/structure-audit.mjs`.

**Report** to `docs/working/environment-definition-plan/reports/t1142-client-reconnect.md` (downstream tree), ending with the return contract. Anything exploitable goes only to `C:/Users/osrs_/FluxStuff/fxwork/held-security/t1142.md`. Commit nothing.
