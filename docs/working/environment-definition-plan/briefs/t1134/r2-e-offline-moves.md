# Brief r2-e (worker-heavy): the offline engine on environments: identity targets and view moves (G7)
Read `_common.md` first. User rules served: the offline engine is never left out (2026-11-30); one live exploration, then simulation with the recorded inputs; every recording of a Flow is run.

**Do.** In `E/offline/**`:
1. Saved targets resolve through Core's identity engine on recorded environment views (trace `engine-acts.ts`, `E/targets/resolve-saved.ts`): prove that a node moved between recorded views still resolves, a gone node is a gap, and ambiguity is refused.
2. View moves and normalisation: an act recorded to lead to another view moves the walk there (the web's `D/domain/src/runtime/offline-reads/state-domain/**` has 13 hooks: read for behaviour), and reads answer from the recorded view or their recorded result. Decide the neutral form: facts the recording already holds (view before/after digests per command) first; an optional definition hook only for what they cannot give (say exactly what).
3. The act guard: r1-c's walker now asks `recordedAnswerFits` of acts (`C/client-gateway/trace-state/**`, `reports/t1134/r1-c-offline-act-guard.md`); give the environment domain an honest `recordedAnswerFits` (a recorded answer stands for a command only where action, target identity and values agree; an answer saying nothing changed is a no-op, never a landed act) where `() => true` proves wrong.
4. `no-start-screen.ts` and any branch kept only for old recordings: remove what no current writer can produce (say what you checked).

**Owned.** `E/offline/**`, `C/client-gateway/trace-state/**`, their tests. If the definition needs a field, put its type in `K/environment-nodes/definition/trace/**` (new, yours) and list the `definition/type.ts` line for the supervisor to add.
**Must not touch.** `E/{targets,dispatch,evidence,register,host-runtime,data}/**`.
**Acceptance.** `src/framework/environments/offline src/client-gateway/trace-state src/framework/automation-service/service/answer-first/offline-engine` (read only there), and a kiosk Flow recorded twice runs offline against both with 0 model calls. Report label `r2-e-offline-moves`.
