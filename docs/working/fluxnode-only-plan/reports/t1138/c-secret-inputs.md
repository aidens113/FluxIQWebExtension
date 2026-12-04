# c-secret-inputs (t1138): a person can give a run its secret inputs again

Core paths under `packages/fluxiq/src/framework/automation-service/service/fluxnode/` are written from there; `ui` is
`packages/ui-components/src/`, `web` is `apps/web/src/features/`, `ext` is the downstream `apps/extension/src/`.

## Outcome

Done in code and tests at every hop. Not proven in a browser. Some checks fail only in other workers' files (below).

## What was wrong and why

- **Core asked in words only.** A result never named the inputs, so no client could draw a field. A run whose budget ran out,
  or that a person stopped, needs its secrets on resume just the same and said nothing at all. The `ended` event of a
  restored run told its old result, so a client reading by events (the chat) was never asked.
- **The chat** mapped every person wait to "finish it on the page" and offered no Carry on for it.
- **The panel** had no control.
- **The extension dropped `secretInputs`** (`startBody`, the protocol, `run-again.ts`). Two more defects on the same path made
  Carry on impossible from a reopened panel:
  1. `carryOnAttempt` read `attempt.runId` as a FluxNode run. That id is the attempt's own segment (`explore.<uuid>`,
     `answer-first/attempt/run-attempt.ts`), so every such Carry on was `unknown_run`. The old test used `run-1` and hid it.
  2. Core's refusal was replaced by "FluxIQ couldn't finish that..." and its issues dropped.

## What changed

- **Contract** (`contracts/src/fluxnode/run/result.ts`): names and shape as set. Bounds: a name is any string (inputs other than
  a secret can be called anything, and a bound would fail the whole result), no maximum count. `secretInputsNeeded` is allowed
  wherever there is a `resumeHandle`, not only on a wait. New exports `fluxNodeSecretInputNeededSchema`,
  `FluxNodeSecretInputNeeded`.
- **Core**: `secrets/inputs-needed.ts`; `run-store/restore.ts` names the inputs on every ending that can be carried on, pipelines
  included, and the `ended` event tells the same result. `takes` is `text` where the record kept text (a note that merely
  holds the secret too), else `json`: asking a person to JSON-quote a note helps nobody. The brief said `text` only for a
  whole secret.
- **ui**: one form for every client, `secret-inputs/` (password field per input, masked several-line field when text with line
  breaks is pasted, since a password field would silently drop them; JSON parse errors never quoted; every field marked
  `data-sensitive`). `chat/fluxnode/{outcome,follower,results-port,sdk-port,refusal-words}.ts`, ports, answer model and view,
  thread view, chat widget, tasks screen. Every wait is told in Core's words; a wait with a handle offers Carry on; one that
  needs secrets offers only the form. A refused Carry on reads the run again (Core may have restarted since it ended).
  An attempt carried on is told once, by its newest run. `client`: `client_not_connected` in words, tasks screen and Carry on.
- **web**: `automation-studio/fluxnode-runs/carry-on/` (request, card, list), shown on the Flow's Run view, the Flow editor and the
  Runs page. `panel-client.ts` gains `startRun` and `listRuns`. The Runs list itself lists runtime sessions, which name no
  FluxNode run, so the waiting runs are a section above it. React renders no field and holds no value.
- **ext**: `relay-fluxnode-run.ts` passes `secretInputs` with a resume handle only; new op `runsOfAttempts` finds an attempt's
  FluxNode run by the result that names it; `run-again.ts` uses it; `waiting-as-run-says.ts` adds the needed inputs or the
  client wait to a task's newest outcome; Core's refusals are told in Core's words (`coreCode`).
- **Docs**: `runs-and-people.md` (secret inputs section), `http-api.md` row, SDK and ui-components READMEs.

## Where a value can be, hop by hop

Field element, then the one `send` call, then: the chat port's `start` (SDK client) or the panel's `startRun`; in the extension
one `panelFluxNodeRun` runtime message and the SDK call's body. Emptied before the call is awaited, on leaving the screen
(`setActive(false)`, thread or view replaced, React unmount), and when the ask changes. Tests scan the DOM (values,
attributes, text), React's render, outcomes, activities, every other message, replies, the console and `chrome.storage`.
Read and found to hold nothing: the extension's problem log (error texts only), the Core HTTP mount (error names only), the
Lab's worker-request recorder (`/api/programs/` only; a run start is `/api/fluxnode/`). Core's own storage was t1130's.

## Commands and observed results

All heavy steps through the heavy-slot gate, one at a time.

- Core `vitest-groups --groups=real-sql,parallel`, `run-store` and `secrets`: 20 passed (3 files), no real-sql files. Later with
  `tests/restart/tests`, `run-registry-store.test.ts` and `sdk-restart-secret-inputs.test.ts`: parallel 23 passed, real-sql 9.
- Core `packages/fluxiq` tsc: exit 2, one error, `run-control/tests/trace.test.ts(77,75)` (TS2379, not my file). The tree was
  being edited by others.
- `contracts` `npx vitest run src/fluxnode/run`: 36 passed. contracts and sdk tsc: exit 0. contracts and ui-components dist built.
- `ui-components`: `secret-inputs chat/fluxnode chat/answer chat/tests chat/view screens/tasks` 380 passed. Last run, after
  the final edits, `secret-inputs chat/answer chat/fluxnode`: 150 passed, tsc exit 0.
- `apps/web`: `fluxnode-runs flows/editor automation-studio/runtime runs chat-widget`: 371 passed, 1 failed (my test's helper),
  real-sql 4 passed. Helper fixed; last run of `fluxnode-runs flows/editor automation-studio/runtime`: 212 passed. web tsc
  exit 0 before that test-helper fix, not rerun after it.
- Extension `node scripts/test-extension.mjs background/panel panel/chat/transport panel/tasks`: exit 0.
- `node scripts/check-extension.mjs`: exit 1, no error in `apps/extension/src` (see Not verified).
- Structure audits: Core 9 violations, downstream 1, none in my files.
- Red proofs, one line broken each, file restored byte for byte (all 13 originals checked present afterwards). Each failed its
  tests: Core names the inputs (1), Core ended event (1), form clears at submit (5), view clears as it leaves (1), no
  secret-less Carry on (2), results port passes secrets (1), refused Carry on reads the run again (1), client wait (1),
  relay passes secrets, Carry on finds its run, Carry on sends secrets (1 each), panel clears on leave (1), panel sends
  secrets (3).

## Not verified

- No browser or live run. The masked several-line field relies on `-webkit-text-security` (not checked in Firefox).
- Downstream `pnpm check` as a whole: `check-extension.mjs` reports no error in `apps/extension/src`. Its errors are worker a's
  `AutomationRuntimeClients` (needs Core's new dist) and `@fluxiq-web-extension/domain/node` and `browser-host/reaper` not
  being built in this worktree, in files I did not touch.
- `apps/web` tests refuse while `fluxiq`'s dist is older than its source, which other workers keep editing. The last web run used
  the same options without that refusal.

## Open items

- **Run again in the extension** starts a FluxNode named by the task id (`task.<hex>`); a chat task's FluxNode is `chat.<hex>`. From
  reading, it is refused `unknown_fluxnode`. Outside this brief, not changed.
- **A run carried on keeps its own ending in Core**, so the panel's list works out that a later run carried it on (same FluxNode, same
  attempt, newest 50) and cannot for a run that never reached an attempt: that one stays listed and its press is refused in
  Core's words. A record of which run carried it on, or `attemptId` and `secretInputsNeeded` on a run summary, would end this
  and the reads `runsOfAttempts` makes. `run-registry.ts` / `fluxnode-run.ts` and the list contract are not mine.
- An undeclared input whose own name holds the secret's text is kept as `[withheld]` and would be asked for by that name
  (t1130 design). Rare; unchanged.
- The refusal sentence builder exists in ui (`refusal-words.ts`) and in the extension's background, which does not import the UI package.
- Versions: contracts, sdk (README only), ui-components and fluxiq need bumps.
