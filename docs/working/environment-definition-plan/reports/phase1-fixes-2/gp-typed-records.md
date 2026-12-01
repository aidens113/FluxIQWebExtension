# GP typed records: report

Worker: worker-heavy (Opus), task t1113, phase 1 fix round 2, brief `briefs/phase1-fixes-2/gp-typed-records.md`.

Paths used below:
- CORE = `C:/Users/osrs_/FluxStuff/fxwork/t1113/!FluxIQ`
- E = `CORE/packages/fluxiq/src/framework/environments`

## Outcome

Done, with one deviation from the decision text, explained under "The typed record".

- Model text is now built from identity records through one function over typed records.
- Every other record-like or attribute-map-like value is withheld whole.
- A second line screens projected text by value, using GS's screen.
- The guard test has the five shapes, written in neutral words, plus a sixth value that only the value screen can catch.
- The nit is closed: state created by a call outside any run is released when the client session leaves, or when the call settles if there is no single session.

The acceptance checks all pass except two failures, both in other workers' files and both quoted verbatim below:
- one test in GD's `run-node/tests/targets.test.ts`;
- two structure-audit violations.

## What changed and why

### The typed record (`E/targets/saved-node.ts`)

`environmentSavedNode` is now the one recogniser, and it is strict. A value is a typed record only when it meets all of these:
- it is a plain object whose only key is exactly `attributes`;
- `attributes` holds a plain map;
- every value in that map is an attribute value: text, a finite number, a flag, a list of texts, a map of texts, or a box of numbers.

Replay, planned steps and the projection all go through this one function.

**Deviation: I added no marker key.** The decision says to add an explicit type marker if the saved record has none. I did not, for three reasons:
1. The saved record already has a closed, exact shape, and Core recognises it in one function.
2. A marker key would change the saved Flow format and the shape of recording proposals. It would break two exact-shape tests I may not edit: `E/recording/tests/recording-mapper.test.ts` (GD) and `framework/tests/environment-fluxnode-parity.test.ts`. Both use `toEqual` on `{ attributes }`.
3. It would add no safety. Any value that matches the exact shape, whoever wrote it, is projected to the shown attributes only, so nothing hidden is emitted.

Saved Flows read back unchanged. If the lead still wants a marker, the change is one line in `targets/saved-parameters.ts` plus the recogniser, and the two tests above must be updated by their owners.

### The one function (`E/evidence/model-text/record-for-model.ts`)

`environmentRecordForModel(lens, value)` works like this:
- It answers only for a value that `environmentSavedNode` recognises.
- It emits `{ attributes }` holding only the shown attributes, in declared order.
- It emits no id. An id needs the run's views, which are in `run-views.ts` (not mine), and the request does not carry the Flow's scope.

### The first line: by structure

The new module `E/evidence/model-text/` has one export per file and a barrel. The structural walk is `projected-value.ts`, and it applies at any depth:
- **A typed record** is passed to `environmentRecordForModel`.
- **A record-like object is withheld whole** and replaced by GS's fixed sentence plus `(environment.record_withheld)`. An object counts as record-like (`record-like.ts`) when either of these holds:
  - it has an `attributes` or `attrs` key in any case or spelling;
  - it has at least two declared-attribute keys, one of them not shown.

  A node with `ref` and `attributes` is now withheld whole. Before, it was cut.
- **Text:**
  - A JSON object written in text is parsed once and walked. Text inside that JSON is never parsed again, so a record encoded twice is withheld.
  - Text that writes a record any other way is withheld whole. This is detected by `text-keys.ts`: an `attributes` key or two declared keys, quoted the same on both sides or bare after `{` or `,`, in any case or escaping.
  - JSON that needs no change is left byte for byte as written.

### The second line: by value (`screened-value.ts`, `found-values.ts`, `seen-values.ts`)

**Held values.** Two sources feed the held values:
- the hidden values of every record met in the request, whether projected or withheld;
- the hidden values of every view that a connected client sent: refs, and attributes that are not shown. These are kept per session through the new store hooks and dropped when the session leaves.

**What is withheld.** Through GS's `environmentTextHoldsValue`:
- any string holding a held value as whole words is replaced whole;
- any object or list whose key or number holds one is replaced whole.

The code shown in its place is `environment.value_withheld`.

**Two filters keep the screen usable. Both are my decisions and need the lead's review:**
1. **Length floor.** A value with fewer than 3 letters or digits is not held. Holding a value like "on" or "3" would withhold most text.
2. **Shown words.** A value is not held when every word of it is shown to the model somewhere: in a shown attribute of a seen view or record, in an action name, or in the environment's own title, words, actions or guidance. An example is a hidden handle "pay" beside a control labelled "Pay".

Boxes of numbers and flags are never held.

### Store hooks and the nit

**Store hooks (`E/views/view-store.ts`).** I added two:
- `onKept`: every kept view, including views carried on an action's reply;
- `onLeft`: fires on `session.disconnected`.

**The nit (`E/evidence/evidence-runtime.ts`).** The binding now uses `environmentModelProjection`. The release logic is now `viewHolds`:
- Inside a run, it behaves as before.
- Outside every run, the state is kept for the client session the call was made with and released on `onLeft`.
- With no single session, the state is released when the call settles.
- A Flow that a run holds is never released by either of these; the run's end releases it.
- There are no timers and no counts.

The binding has no end of its own: `registerEnvironment` discards the store's stop function. So "the binding's own end" is not wired.

`plan-parameters.ts` is unchanged: it already goes through `environmentSavedNode`.

### Tests

- **`E/evidence/tests/model-projection.test.ts`:**
  - two new tests, for the five shapes plus a wrong-valued record, and for the value screen against a view the client sent;
  - two updated tests: a node is now withheld whole, and unreadable text is withheld whole.
- **`E/evidence/tests/outside-run-release.test.ts`:** new, 3 tests for the nit.
- **`E/evidence/model-text/tests/model-text.test.ts`:** new, 6 tests covering:
  - key detection in text, including negatives;
  - the record-like rule;
  - the length floor and shown-word filter;
  - which container is withheld;
  - per-session forgetting;
  - JSON read once.
- **`E/targets/tests/saved-node.test.ts`:** new, 2 tests.
- **Guard test (`framework/tests/environment-model-text-guard.test.ts`):** after the real runs, a request carrying the saved Flow's real record in the five shapes is sent through the instance's own resolved provider. The shapes are named `extraKey`, `flatMap`, `reEncoded`, `otherQuoting` and `otherCasing`. A sixth, `bare`, is a plain value that only the value screen can catch. The test asserts that no marker arrives.

## Commands run and observed results

1. **Failing first.**
   - `vitest run E/evidence/tests/model-projection.test.ts` with the new tests, on the old projection: `Tests 4 failed | 2 passed`. Both new tests failed with `expected [ 'mark-declared-31', …(1) ] to deeply equal []`.
   - R5 on the old code: leaks for `extraKey`, `flatMap`, `doubleEncoded`, `singleQuoted` and `keyCase`.
2. **Nit mutation.**
   - I disabled both release paths: `Tests 2 failed | 1 passed` (`expected "release" to be called 1 times, but got 0 times`).
   - I restored them; `grep GP-MUTATION` finds nothing.
3. **Narrow runs:**
   - `vitest run src/framework/environments/evidence/tests`: 7 files, 36 tests passed.
   - `model-text` and `targets`: 2 files, 8 tests passed.
4. **Acceptance 1.** In `CORE/packages/fluxiq`: `pnpm.cmd exec vitest run src/framework/environments src/framework/tests src/runtime/llm/model-projection` gave `Test Files 1 failed | 29 passed (30)`, `Tests 1 failed | 144 passed (145)`.
   - The guard (2 tests, 138795 ms) and parity (4) passed.
   - The one failure is GD's file, verbatim: `src/framework/environments/evidence/run-node/tests/targets.test.ts > core.run_node on an environment's node > refuses rather than acts when the target went, or changed, during the permission wait`, `AssertionError: expected 'environment.node.gone' to be 'environment.node.changed'`.
   - It is the area-moved case, an id/continuity question. My changes do not touch ids. Outside a run with a session connected, the hold releases nothing, and the new store hook only reads views.
5. **Acceptance 2.** `cd CORE && pnpm.cmd --filter fluxiq check`:
   - The first run had 1 error, in my new test: `outside-run-release.test.ts(30,59): error TS2740`. I fixed it.
   - The rerun exited 0 with no `error TS`. The build-cache line said "inputs changed while it ran (packages/contracts/dist)", so tsc really ran.
6. **Acceptance 3.** `cd CORE && node scripts/structure-audit.mjs`: `structure-audit: 2 violation(s) across 2 rule(s)`. Neither violation is in my paths. Verbatim:
   - `[as-never] packages/fluxiq/src/framework/environments/dispatch/tests/dispatcher.test.ts: 1 as never cast, at line 105`
   - `[facade-dispatch] packages/fluxiq/src/client-gateway/service/commands.ts:310: calls this.retirement.close(), a public method of packages/fluxiq/src/client-gateway/service.ts`

   No finding or warning names my files. `git diff --stat -- .structure-baseline.json` printed nothing.
7. **Acceptance 4.** A whole-word, case-insensitive grep for web terms (`page`, `site`, `url`, `dom`, `selector`, `click`, `browser`, `tab`, `scroll`, `element`, `xpath`, `web`, `html`) over every file I created or changed printed nothing (exit 1).
8. **Acceptance 5.** R5 run with the probe folder's vitest using my own config, `P/gp-r5.config.mjs`, which includes `rereview.test.ts`. The folder's `vitest.config.mjs` includes only `rereview2.test.ts`. Result: `R5 leaks { plain: false, extraKey: false, flatMap: false, text: false, doubleEncoded: false, singleQuoted: false, keyCase: false }`, 1 passed.

## Not verified

- **The guard's new part, run on the old code.** I did not revert to run it (about 5 minutes per run). The same shapes were shown to leak through the same `projectForModel` in the unit tests and in R5.
- **Saved records missing from both sources.** A hidden value of a record saved in an earlier session, when that record is neither in the request nor in any view from a connected session, is not held by the value screen. The structural line still covers it wherever it appears as a record.
- **Memory over a long session.** The per-session sets of hidden values and shown words grow over the session's life, by distinct values, and are dropped when the session leaves.
- **Performance on large contexts.** Each request walks the context twice and tokenises each string. I did not measure this.

## Open questions or contradictions found

1. **The marker deviation** described above. The lead decides.
2. **The value screen withholds whole strings, whoever wrote them.** If a person's own task text repeats a hidden value of 3 or more characters that the model is never shown, that text is withheld. Exempting text the person wrote would need Core to mark where text came from.
3. **Collisions with the structural rule.** An environment whose hidden attribute names match common keys (for example, a hidden `path` next to a shown `value`) will have such Core objects withheld whole. Fewer than two declared keys never triggers this.
4. **The length floor and the shown-word filter** are my decisions, not the lead's. They are listed above for review.
5. **Docs.** `CORE/docs/architecture/environments.md` should describe the typed record, the two lines and `record_withheld`/`value_withheld`, and the release when a session leaves. I did not change it because it is not in my paths.
