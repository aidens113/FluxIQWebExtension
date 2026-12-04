# t1140 wa: records and phone worlds (stopped early)

Worker `wa`, worker-heavy. Stopped on the lead's order (credits nearly out) before any run of
either world went through the harness. Everything below marked "not run" is exactly that.

## Outcome

Partial. Both worlds, all nine tasks and the redesign situation are written and pass my offline
checks (views valid, every oracle says yes to an honest run and no to a wrong one). **No task of
either world has been run on the harness**: the first records run sat in the heavy gate's queue for
about 20 minutes and I stopped it, still queued, on the stop order. So no row of the acceptance
table exists, no defect is reproduced, and no `pendingOn: defect ...` mark is confirmed.

## What changed and why

All under `C:/Users/osrs_/FluxStuff/fxwork/t1140/!FluxIQ/scripts/any-environment/`. No shared
harness file was edited. Nothing under `packages/` was touched. No git command was run.

| File | State |
| --- | --- |
| `worlds/records/ledger.mjs` | Written. 300 fixed lines, 5 pairs entered twice, near twins (lines 147, 174, 217, 271). One stale comment: it says limits "end in 5 or 0"; they are multiples of 50 from 200 to 1150. |
| `worlds/records/environment.mjs` | Written. Typed attributes, six actions, `read` returns data, credit limit is a lasting change. |
| `worlds/records/truth.mjs` | Written. List shown 40 lines a part, filters, go-to-account pane, `read` answers in t1134's data form with a row node per row. |
| `worlds/records/client.mjs` | Written. |
| `worlds/records/tasks.mjs` | Written, **never run**. `pause-one`, `pause-both`, `set-limit` (4 inputs), `owing-list` (pending t1134), `pause-owing` (pending t1134, 4 inputs). |
| `worlds/phone/people.mjs` | Written. 800 contacts in 8 scripts (Arabic and Hebrew right to left), 12 conversations. |
| `worlds/phone/environment.mjs` | Written. Identity from kind and label, hidden `seat`. |
| `worlds/phone/truth.mjs` | Written. One view of 1,023 nodes, 202 deep, about 151 KB; version 2 moves and renames the message field and send button. |
| `worlds/phone/client.mjs` | Written. |
| `worlds/phone/tasks.mjs` | Written, **never run**. `night-large`, `star-contact`, `family-list` (pending t1134), `send-note` (6 inputs). |
| `situations/phone-redesign.mjs` | Written, **never run**. Runs 1 and 2 on version 1, then version 2, run 3 expected `repaired`, runs 4 to 6 replay. |

Half-done, by name:

- `worlds/records/tasks.mjs`, `pause-owing`: how an accepted `repeat` amendment shows in the draft
  is a guess (`each.repeat / over / repeats`). Needs one real request to fix.
- `worlds/phone/tasks.mjs`, `send-note`: its simulated model follows the first-run plan only. On
  version 2 Core tells the model where the saved Flow stopped (`flowRun.stoppedAt` in the round
  note, `attempt/round-note.ts`) and asks it to write the changed step as a new step, drop the old
  one and call `core.run_flow`. The model does not do that yet, so run 3 of the situation will most
  likely end `explored`, or `Stuck`, not `repaired`.
- `worlds/phone/tasks.mjs`, `star-contact`: reads the `core.show_more` answer by searching every
  text in it; the answer's real shape is unseen.

## Commands run and observed results

- `heavy-slot.mjs run t1140-wa --need-gb 2 -- node scripts/any-environment/run.mjs --world hub --task set-two --runs 2 --out scripts/any-environment/runs/wa-probe-hub`
  -> passed: run 1 explored with 4 decision calls, run 2 replayed with 0 calls. Used only to learn
  the request shapes. This is the only harness run I made.
- `heavy-slot.mjs run t1140-wa --need-gb 2 -- node scripts/any-environment/run.mjs --world records --out scripts/any-environment/runs/wa-records-1`
  -> **never started**. Queued about 20 minutes behind other teams, then stopped by me. It printed
  nothing and made no run folder.
- Offline checks (scratch scripts outside the repository, plain `node`): ledger has 300 lines and 5
  entered-twice pairs; records and phone views raise no `environmentClientViewIssues`; every oracle
  of both worlds accepted an honest run and refused wrong ones.
- `--world phone`, `--situation phone-redesign`, `scripts/structure-audit.mjs`: not run.

## Product defects

None reproduced. These are candidates from reading Core's source, each still to be confirmed by a run:

1. **No way to stream rows through the developer API.** `createEnvironmentClient`'s
   `perform(action, refs, params)` has no writer for rows
   (`packages/client-gateway-websocket/src/environment-client/types.ts`, `action-outcome.ts`), in
   dev and in t1134. Streaming exists only as the low-level `client.dataset_capture` message.
2. **Two lines nothing tells apart cannot replay.** `resolveEnvironmentSavedTargets`
   (`packages/fluxiq/src/framework/environments/targets/resolve-saved.ts`) answers
   `environment.target_ambiguous`. Expected to stop `records pause-both` on run 2.
3. **"For each row do" cannot be generalised on dev.** A written step's node parameter takes only an
   id (`environment.target_unsaved`, `evidence/run-node/written-step.ts`) and data rows are not
   kept. t1134 adds the `{"$row": <field>}` binding.
4. **Deep nesting eats the view allowance.** Two spaces of indent per depth makes a 200-deep
   labelled chain about 45 KB, near 15,000 of the 20,000 estimated tokens
   (`runtime/environment-nodes/view/layout.ts`, `render.ts`).
5. **Core's words to the model are web words in a non-web environment**: "The page is where it
   left it", "site" (`answer-first/attempt/round-note.ts`, guidance `explorer.role.saved_flow`).
6. **Ids from a `core.show_more` answer may be forgotten** when a newer view arrives
   (`EnvironmentViewSession.update`), which could refuse the act with `environment.node.not_shown`.

Nothing exploitable was found; nothing was written to `held-security/t1140.md`.

## Harness edits

None.

## Pending on t1134

`records owing-list`, `records pause-owing`, `phone family-list`. Marked from reading the source;
not reproduced on dev.

## Not verified

Every acceptance check: no task of records or phone has run, the situation has not run, the
structure audit has not run, and whether t1134's tree changes each candidate defect was read from
source only.

## Open questions or contradictions found

- `follow` in `lib/decisions.mjs` treats a `core.show_more` answer (history kind `look`) as not
  done and would throw `Stuck`. I worked around it inside `star-contact`; other workers may hit it.

## Exact next steps

1. Delete my leftover folder `scripts/any-environment/runs/wa-probe-hub` (not deleted: no call
   budget left). No process of mine is running.
2. Run, one at a time through the gate with label `t1140-wa`:
   `node scripts/any-environment/run.mjs --world records --out scripts/any-environment/runs/wa-records-1`,
   then `--world phone --out .../wa-phone-1`, then `--situation phone-redesign --out .../wa-redesign-1`.
3. From each failing row's `model/NNNN-*/request.json`: fix `pause-owing`'s repeat detection, write
   `send-note`'s repair plan (new step, drop, `core.run_flow`), check `star-contact`'s reading.
4. Confirm or drop each candidate defect with its command; mark stopped tasks
   `pendingOn: { task: "defect <name>", why }`.
5. Run `node --max-old-space-size=8192 scripts/structure-audit.mjs` through the gate, fix the stale
   ledger comment, delete every `runs/wa-*` folder.
