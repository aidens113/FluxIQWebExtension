# Brief r2-c (worker-heavy): an environment host runtime (G29, G16, G9, G8)
Read `_common.md` first.

**Goal.** Every environment gets Core's host runtime hooks, so a saved Flow on it routes by state, re-finds a stale target from the step that found it, returns to that step's place and answers reset, as the web does through its own host runtime (`D/domain/src/runtime/{host-runtime.ts,target-reacquire/**,route-state/**}`: read for behaviour). Interface: `C/runtime/automation-host/boundary.ts` (`reacquireTarget`, `returnToSourcePlace`, `observeRouteState`, `signRouteEffect`, `routeEffectHolds`, reset) and `C/engine/automation/{target-reacquire,state-routing,host-state}/**`.

**Do**
1. `E/host-runtime/**` (new): route state from the view (Core's digest over shown and weighted attributes); effect signatures; stale re-find by identity record (a truly gone item is reported gone, never another node); source-place return by re-running the source step's read. Re-finding never repeats a lasting act whose earlier attempt may have landed.
2. G16: after the second failed retry the source step is re-run and the item re-found by identity (the 2026-10-28 rule), proven on the kiosk.
3. G9: the `reset_failed` answer becomes an honest outcome: a definition hook if the environment can undo its own lasting act through its own controls, else "cannot reset" stated. Do not invent an undo.
4. G8: more than one ready session: lease per run as the web does (`eligibleWebSessionIds` in `D/domain/src/runtime/llm-evidence/tools.ts`) in neutral form: a run that holds a session keeps it; one with several ready gets the one its target selects or is refused with the list.
5. `E/register/**`: bind the host runtime, and pass Core's domain build-state store for `names.domainId` (`C/runtime/flow-authoring/domain-build-state/`) to `new EnvironmentRunViews(rules, ...)` (see its constructor), with no other change to the evidence wiring (r2-a's).

**Owned.** `E/host-runtime/**` (new), `E/register/**` (not its two-line tool-list assertion, r2-a's), `E/views/client-session.ts`, `E/views/tests/**`, `E/adapter/**`, `C/runtime/automation-host/**` only if a hook must become neutral, and their tests.
**Must not touch.** `E/{dispatch,targets,offline,data,evidence}/**`.
**Acceptance.** Kiosk tests: re-find after a target moves; gone stays gone; source-step re-read; route state stable across an unrelated change; two ready sessions. `src/framework/environments src/runtime/automation-host src/engine/automation/target-reacquire src/engine/automation/state-routing`. Report label `r2-c-host-runtime`.
