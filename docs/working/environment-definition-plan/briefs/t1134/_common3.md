# Round 3 additions to `_common.md` (read that first)

- **Every heavy step (tsc, vitest, audit) runs one at a time through** `node C:/Users/osrs_/FluxStuff/fxwork/.heavy-slots/heavy-slot.mjs run t1134 -- <command>`; it queues. Run only the test files you changed or that cover what you changed, with `--groups=parallel` while working and the real-sql files once at the end. At most one `tsc` at the end. The supervisor runs the wide sets. A test that times out under load: run it alone before calling it a failure.
- Write your report file early and update it as you go (a cut-off agent with no report costs a redo). Budget: stay narrow, no reading beyond what the change needs.
- Standing decisions (supervisor): `core.full_page` was retired in t1103 and is not offered to a model today, so no environment offers it and hidden nodes never reach the model; cover relations are `modelFormat: "node"` references; a run's collapse never changes captured data.
- Stable interfaces between round 3 briefs:
  - `environmentNodeStatement({ ..., views: { before, after }, data? })` (owner r3-c). Callers r3-b.
  - `environmentCallRefusal(context, actionCall, view): { code, message } | undefined` in `E/permission/check/` (owner r3-c), asked by live and replay calls after targets resolve and before permission. Callers r3-b.
  - `E/data/**` (owner r3-a) as reported; r3-b calls it from live and replay calls.
  - `environmentRouteState(rules, view)` from `E/host-runtime/` exists.
