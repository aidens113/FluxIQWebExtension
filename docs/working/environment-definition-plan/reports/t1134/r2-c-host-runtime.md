# r2-c-host-runtime: an environment host runtime (G29, G16, G8; G9 stated)

`C/` = Core `packages/fluxiq/src/`, `E/` = `C/framework/environments/`.

## Outcome

Partial. G29, G16 and G8 are built, bound and proven on the kiosk. Two things need lines outside my paths: the
run's named client (G8, tenant isolation) and recording route state during a build. G9 needs no code of mine:
see "G9" below.

## What changed and why

- `E/host-runtime/**` (new), `createEnvironmentHostRuntime`, bound by `E/register/register-environment.ts` to the
  service and to the runtime bundle. Every hook answers from the newest view the run's client sent. No hook
  sends the client anything, so none can repeat a lasting act.
  - `route-state/`: the state is the view's `context` and the names of the nodes that offer an action. A name is
    built only from attributes that are both shown and identifying (weighted or in `idFrom`). So a place on screen,
    a typed value, a ref, an order, a hidden node or a secret changes nothing and is never in it. Every value goes
    through the view's own screen. Signatures and effects hold hashes only, sampled to fit Core's 2,048 characters.
  - `item-identity/` and `reacquire/`: an item is the same by its `idFrom` and exact-weighted attributes plus the
    row's texts, never by path or box. Exactly one match is `found`. All plainly different is `gone`. Anything
    between is `unmatched`. It reads both a bare saved record and r2-b's `rowNode`. It finds nothing after a failure
    that may have acted, or where the found item would do more lastingly than the bound one.
  - `place/`: the source read runs again only where the source ran (this run's own attempt, else the Flow's
    recorded place), with its own nodes found and nothing lasting in it. Otherwise `unavailable`, because another
    view's rows would make every item look gone. Nothing is moved: a definition declares no way to go to a place.
    Places are held by the run's own frame; with no frame, by the client until it leaves. No count, no clock.
  - `run-sessions/`: the live view store. A lease names the one session; with none, managed sessions are left out,
    as are disconnected and recording ones. Inside an offline channel none of this applies.
- `E/views/client-session.ts`: a run keeps the session it acts in when another connects. Several with nothing to
  choose by is refused with the list. If the held session leaves, the ordinary rule applies, because a client that
  reconnects comes back under a new session id.
- `E/register/register-environment.ts`: also passes `() => automationStudioDomainBuildState(fluxiq, names.domainId)`
  to `EnvironmentRunViews`.
- `C/runtime/automation-host/capture.ts`: one neutral reason added, `nothing_observed` (nothing reads the reason).
- `E/adapter/**`: no change needed.

Not bound, on purpose: `reacquireUnboundTarget` (the dispatcher already re-finds by identity on every attempt, and a
`gone` from it would stop the in-run repair of a renamed control), `hostResources`, `inspectStateDiff`, fact and
expectation evaluators. Snapshots carry no summary, so `state-snapshot` is not declared.

## Exact changes needed outside my paths

1. **Named client and tenant isolation (G8).** Today an environment act ignores `ClientGatewayRuntimeTransport.actingFor`,
   so a person's FluxNode run can act in another person's kiosk, and `clientSessionId` selects nothing. This was so
   before my change. The store already filters by it and is tested. Two lines wire it:
   - `C/runtime/client-gateway-transport.ts`: `static acting(): ClientGatewayActingClient | undefined { return ACTING.getStore(); }`
   - `E/register/register-environment.ts`, the store's last argument: `acting: () => ClientGatewayRuntimeTransport.acting()`.
2. **Route state on calls (r2-a, G23).** A build signs a step only from the route state its call reports. In
   `E/evidence/run-node/{live-call,replay-call}.ts` and the opening look, add to the result
   `routeState: environmentRouteState(rules, now)` (from `../../host-runtime/index.ts`). Until then a Flow built on an
   environment records no `routeSignatures`, so routing by state and "effect already stands" have nothing to compare.
3. **Docs.** `!FluxIQ/docs/architecture/environments.md` (r2-a's) should name the host runtime.

## G9 (reset)

I added no undo. What I found:
- Answer First sends no reset (`attempt/call-chain.ts` refuses one). A candidate trial answers `not_reset`.
- The old draft replay never reaches the environment's refusal: it stops as failed when no step states a `from`,
  and an environment states none (`C/runtime/llm/node-tools/replay/draft.ts`).
- So `environment.reset_unavailable` is already the honest statement, and no Core caller asks an environment to undo
  an act. The only reset question carries a `from`, never an act.
- A hook would need a definition field I do not own, plus a Core caller that hands over the act and its before-view:
  `undo?: (act: EnvironmentActionCall, view: EnvironmentView) => { action: string; params: Record<string, JsonValue | EnvironmentNode> } | undefined`,
  run through the dispatcher, allowed only when its consequences are within the act's own.
- If the old draft replay must pass on environments, `draft.ts` has to treat "cannot reset" as `not_reset`.

## Commands run and observed results

The worker was cut off before writing this. The supervisor re-ran its directories in the final group: see `../t1134-supervisor.md`.

## Not verified

- No live client, browser or provider. State routing on a Flow the environment's own build recorded (needs change 2).
- The re-find over r2-b's real `$row` path end to end: the e2e test binds a bare identity record; `rowNode` is covered
  by a unit test only.
- `effect_holds` end to end is proven on signatures the test signed through the host.
- Stable naming under texts that carry state (G28): such a text reads as `unclear`, so it is neither found nor gone.

## Open questions or contradictions found

- The brief names a reset hook in `boundary.ts`; there is none.
- "Return by re-running the source step's read" can only mean re-running where the read still answers for the same
  list. A true return (the web navigates) needs a definition hook for going to a place.
- A route match needs half the shared context entries to agree. An environment whose context mixes place and state
  may want to say which entry is its place. That is a definition field, not added here.
