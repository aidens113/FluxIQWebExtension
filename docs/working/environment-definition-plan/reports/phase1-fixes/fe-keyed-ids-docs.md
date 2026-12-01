# FE: keyed ids, run-end release, environment docs (t1113 phase 1 fix round)

Worker: worker-heavy (Opus). Brief: `briefs/phase1-fixes/fe-keyed-ids-docs.md`.
CORE = `C:/Users/osrs_/FluxStuff/fxwork/t1113/!FluxIQ`, FLUX = `CORE/packages/fluxiq/src`, E = `FLUX/framework/environments`.

## Outcome

**Done, with one acceptance failure outside my paths.**

- **S7.** Node ids are now minted with HMAC-SHA256 under a key Core holds. A test that failed on the old code now passes.
- **N5.** `EnvironmentRunViews.release` is now called when a run ends. Tests show the state is gone after the run ends, a nested loop does not release it, and two runs at once release it only after the last one ends.
- **Docs.** `environments.md` and the Android example now describe the system after this round.

Acceptance results:
- Checks 2, 3 and 4 pass.
- Check 1 has one failing test, in FD's `evidence/run-node/tests/fail-closed.test.ts`. The failure is in that test's own helper and has nothing to do with ids; see "Open questions".

## The key: where it lives and how far it reaches

**Where it is held.** A private field `#idKey` of `EnvironmentRunViews` (`E/evidence/run-views.ts`). It is 32 bytes from `node:crypto` `randomBytes`, made when `registerEnvironment` constructs the run views.
- It stays in memory only. It is never written to disk, logged, recorded, sent to a client or shown to a model.
- `EnvironmentNodeIds` also holds it in a private field, because it mints the ids.
- A test checks that neither `JSON.stringify` nor `util.inspect` (with `showHidden`) shows it.
- None of this is on t1114's paths.

**How far it reaches.** One key per registration, in one running process.
- Every run of that registration uses the same key, so a node keeps its id from run to run while the process lives.
- A restart or another registration gets a new key, and so new ids.

**What I did not change.** The digest `ids.ts` uses only to group nodes that share a key (`Assigned.key`) is still unkeyed. It only tells nodes apart, and it never leaves the object.

## Who relies on ids staying the same across runs, and the decision for each

I searched every user of `EnvironmentNodeIds`, `environmentNodeKeyDigest`, `mintEnvironmentNodeId` and `environmentNodeKeyParts`. Only Core source uses them; nothing in the web extension does. I then traced where ids travel.

| Consumer | Does it need ids to repeat? | Decision |
| --- | --- | --- |
| Saved Flows, replay (`replay-call.ts`), the recording mapper, the offline engine | No. A step is saved as `ranWith` identity records; replay finds the node by identity. | No change needed. |
| Draft and repair seeds (`run.startedWith`, `core.flow_draft`). Their `input` holds the ids the model wrote in an earlier run (FC). | Helps the model, within one process. | Kept within the process, because the key is the same. After a restart an old id names nothing; the call is refused and the model names the node from the view it is shown. |
| Loop detection across the loops of one attempt (`attempt-record.ts`, `meaningful-input.ts`). `parameters` are digested with the ids in them. | Yes, within an attempt. | Kept within the process. A carried-on attempt whose tried record is seeded from before a restart may treat a repeat of an older call as new. This was accepted, not fixed. |
| Step logs and provider requests that contain ids | Never read back to act on anything | Not affected. |
| Tests | They read ids from the rendered view text. The ids and continuity tests now pass the same key explicitly. | Updated. |

**Why the key is not stored.** Nothing reads an id after a restart in order to act on it. A key on disk would be one more long-lived secret, and anyone who copied it could read every stored id. This choice and its consequences are written into `environments.md` under "The id key", including the table above.

## What changed and why

### S7: keyed ids

**`CORE/packages/contracts/src/environment-nodes/key-digest.ts`**
- `environmentNodeKeyDigest(parts, key?)` takes an optional key. With a key it computes `hmac(sha256, key, …)` from `@noble/hashes/hmac.js`, over the same length-prefixed bytes and the same base32 encoding as before.
- It stays portable and synchronous.
- It throws on a key shorter than 32 bytes.
- The digest without a key is unchanged; its pinned test value still passes.

**`FLUX/runtime/environment-nodes/identity/ids/mint.ts`**
- `mintEnvironmentNodeId(parts, used, key)` now requires the key.

**`ids/ids.ts`**
- `new EnvironmentNodeIds(rules, key)` now requires the key and mints every id with it.

**`ids/key-parts.ts`**
- Only the doc comment changed.

**`E/evidence/run-views.ts`**
- Holds the key and passes it to each run's `EnvironmentNodeIds`. Only the key lines were touched.

### N5: release when a run ends

**The signal.** Core had no end-of-run signal that the environment could reach. `AutomationStudioLlmEvidenceRuntimeBinding` has no lifecycle hook, and Core calls into the binding through many doors:
- the registry's `executionFor`;
- direct `binding.executeTool` calls in `annotation/exploration.ts`, `end-view/run-reader.ts` and `brief-ports.ts`;
- `resolvePlanNodeParameters`, called from `parameter-resolution.ts`.

**What I added instead of a binding field.** A field on the binding would need Core to register it at every one of those doors, and some of them are in `service.ts`, which is t1114's. So I added a run-end lifecycle callback that the domain registers from its own binding functions, which every door reaches. This goes against the brief's literal suggestion (an optional `endRun` on the binding). The binding type in `binding.ts` is not changed.

**New `FLUX/runtime/llm/run-end/`**
- `frames.ts`: one AsyncLocalStorage per process, under a registered symbol, as `role-routing/ladder/frame.ts` does.
- `within-run.ts`, `automationStudioLlmWithinRun(work)`:
  - opens a run unless one is already open, in which case it joins that one;
  - when `work` returns or throws, calls each registered end once;
  - if an end throws, it still runs the others, then throws.
- `at-run-end.ts`, `automationStudioLlmAtRunEnd(owner, key, end)`: returns `registered`, `held` or `outside`.
- `index.ts`: the barrel. It is also exported from `runtime/llm/index.ts` (one added line).

**`FLUX/runtime/llm/attempt-loop/run.ts`**
- `automationStudioLlmEvidenceLoopInAttempt`, which every `runAutomationStudioLlmEvidenceLoop` goes through, now runs the loop inside `automationStudioLlmWithinRun`.
- So a run is the outermost evidence loop: a build, a repair, or one round of an attempt. A trial inside a build joins the build's run.

**`E/evidence/evidence-runtime.ts`**
- `executeTool` and `resolvePlanNodeParameters` each call a private `runReleases(views)` hold.
- The hold keeps a count per (project, Flow) of open runs that touched it. When the last of them ends it calls `views.release(scope)`.
- There is no count cap and no timer.
- A call made outside every run registers nothing.

`E/register/**` needed no change: `new EnvironmentRunViews(rules)` makes the key.

### Docs

**`CORE/docs/architecture/environments.md`**
- New "Secrets" section: the client drops secret values, `environment.secret_value_sent`, and Core drops them again at every entry.
- Issues name a node's place in the view, never its ref.
- New `separators` attribute field.
- Keyed ids, "The id key" (where it is held, how far it reaches, the consumer table) and "Runs" (what is released when a run ends).
- The `environment.node.changed` rule.
- `core.show_more` after a newer view has arrived.
- Shown values never start a new line.
- "Nothing else reaches a model": the model passes only ids, `projectForModel`, and `[withheld]` in client text.
- The full refusal list, including `target_unsaved`, `node.changed` and `invalid_lasting`.
- Unknown act classes are refused, replay refuses unreadable consequences, and targets are checked again after a permission wait (`client_changed`).
- `registerEnvironment` checks the definition again, and how `registerFluxIQHost` is honoured.
- The client:
  - `ws://` only to this machine (`insecure_url` and `invalid_url`), and why a token is always at stake;
  - secrets are dropped before the view check;
  - command handling, described from FG's code as it stood when I wrote it: carried out at most once, `answer_not_kept`, `server.reconcile_command`, `interrupted`, and the `storage` option;
  - the test client's refusals name a parameter or place, never a ref.

**`CORE/docs/fluxnodes/examples/android-environment.md`**
- Ids are keyed and reveal nothing of `resourceId`.
- The capture example now marks a password field's `label` secret.
- `ws://` vs `wss://`, secret values, and commands carried out at most once with `storage`.
- The ids example now says real ids hold while the server runs.
- The full set of checks on a call, including a changed control.
- Refs, unshown attributes and secrets never reach the model (`[withheld]`), and what was shown is released when the run ends.
- The test client's refusal messages.

Both docs:
- contain no em dashes;
- match no word in the web-term list (`pages?|sites?|dom|selectors?|click…|browsers?|tabs?|scroll…|elements?|xpath|web`);
- use `url` only for the connection field.

## Tests: before and after

| Finding | Test | On the old code | Now |
| --- | --- | --- | --- |
| S7 | `ids/tests/ids.test.ts` "depends on the key Core holds, so an id is never the plain digest of its idFrom values" | failed: `expected true to be false` | pass |
| S7 | `ids.test.ts` "gives other ids under another key" | failed: `expected 'n4xik' not to be 'n4xik'` | pass |
| S7 | `contracts/.../tests/key-digest.test.ts`: HMAC equals node `createHmac` over the same framing; differs from the unkeyed digest and from another key; refuses a short key | 3 failed | 7 pass |
| S7 | `E/evidence/tests/id-key.test.ts`: the same ids across runs of one registration, other ids in another registration, and the key never shown by JSON or inspection | new | 2 pass |
| N5 | `E/evidence/tests/run-end-release.test.ts`, 5 tests: released at run end, on a throw, not by a nested loop, kept while a second run on the same Flow lives, nothing released outside a run | mutation (both `holdRun` calls removed): 4 of 5 failed | 5 pass |
| N5 | `runtime/llm/run-end/tests/run-end.test.ts` (6) and `runtime/llm/attempt-loop/tests/run-end.test.ts` (2) | new | pass |

The mutation was restored, and `cmp` confirmed the file matches the saved copy.

## Commands run and observed results

1. **Acceptance 1.** In `CORE/packages/fluxiq`:
   - Command: `pnpm.cmd exec vitest run src/runtime/environment-nodes src/framework/environments src/framework/tests src/runtime/llm/run-end src/runtime/llm/attempt-loop`
   - Result: `Test Files 1 failed | 44 passed (45)`, `Tests 1 failed | 232 passed (233)`, 281 s.
   - The one failure is `evidence/run-node/tests/fail-closed.test.ts > never dispatches a live call whose lastingAct names an unknown class`: `Error: no id for "Send" in {"view":"[nkd5i] heading \"Checkout\"\n…[ncdcl] button \"Send\" · tap…`.
   - The parity test (4) and the model-text guard (2) passed.
2. **Acceptance 2.** In `CORE/packages/contracts`: `pnpm.cmd exec vitest run src/environment-nodes` gave `Test Files 8 passed (8)`, `Tests 37 passed (37)`.
3. **Acceptance 3.**
   - `cd CORE && pnpm.cmd --filter @fluxiq/contracts check`: exit 0, with the build-cache line "inputs changed: packages/contracts".
   - `pnpm.cmd --filter fluxiq check`: exit 0, no `error TS`. The build-cache line `"reason":"inputs changed: packages/contracts, packages/contracts/dist, packages/fluxiq"`, 317 s, shows tsc really ran.
4. **Acceptance 4.** `cd CORE && node scripts/structure-audit.mjs` gave `structure-audit: passed (591 warning(s), 1747 baselined).`
   - It was run twice; the second run came after the last doc edit.
   - No warning names any of my files.
   - `git diff --stat -- .structure-baseline.json` printed nothing.
5. **Contracts build.** `pnpm.cmd --filter @fluxiq/contracts build`: exit 0, and `dist/environment-nodes/key-digest.js` now contains `hmac`.
   - This also built the other workers' in-tree contracts changes.
   - fluxiq was not built.

## Not verified

- **A real evidence loop calling the environment end to end, checking that release happens.** The attempt-loop test uses a stand-in loop, and the environment test uses `automationStudioLlmWithinRun` directly. The parity and guard tests do run real loops through the new frame, and they pass.
- **A tool call still running after its loop has ended,** for example after an abort. If it reaches the views after the release, it can make a new entry that the next run touching that Flow releases. I did not test this.
- **Calls into the binding made outside every loop,** for example an end-view read. These register nothing; their state is released only when a later run touches the same Flow.
- **The web panel loading two copies of Core.** The frame store uses a registered symbol for this, but I did not test it.
- **The client docs describe FG's code as I read it mid-edit.** If FG changes command handling further, that paragraph needs a check.
- **Performance.** I did not measure the cost of HMAC against SHA-256 for minting. The continuity property suite ran in about 7 s, the same range as before.

## Open questions or contradictions found

1. **The fail-closed test is broken by its own helper.** In FD's `evidence/run-node/tests/fail-closed.test.ts`, the first test runs `idOf(JSON.stringify(evidence), '"Send"')`. JSON escapes the quotes and the line breaks, so the search for a line containing `"Send"` can never match, whatever the ids are. The fix is to pass `String(evidence.view)` instead of the JSON text. It is not my file.
2. **I deviated from the brief's suggested binding field.** I used a domain-registered run-end callback instead of an `endRun` on the binding, for the coverage reasons given above. The supervisor may want a binding field as well, as a declared contract.
3. **What counts as a run.** It is each outermost evidence loop, so every Answer First round starts with nothing shown. Within one process, ids still repeat across rounds because the key is shared. A node whose id was kept across a label change by continuity goes back to its key-derived id in the next round.
4. **Two runs on one Flow at once share one set of views,** which was already true before this round. The count only keeps that state alive until the last run ends; it does not separate the runs.
