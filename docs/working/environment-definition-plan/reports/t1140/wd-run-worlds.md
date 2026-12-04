# wd report: commands, hub, odd, orders, field and two situations run to a verdict

## Outcome
Done. Every world and both situations end with each row passing or pending on a traced cause, exit 0, 4 runs a task.
Final runs (all `AERUN EXIT 0`, folders under `H/runs/`):

| Target | Final run folder | Rows | Passed | Failed | Pending |
| --- | --- | --- | --- | --- | --- |
| commands | wd-cmd-4 | 20 | 20 | 0 | 0 |
| hub | wd-hub-4 | 24 | 17 | 0 | 7 |
| odd (new) | wd-odd-4 | 12 | 8 | 0 | 4 |
| orders | wd-orders-5 | 28 | 20 | 0 | 8 |
| field | wd-field-4 | 24 | 17 | 0 | 7 |
| situation lost-answer-not-twice | wd-sit-lost-5 | 14 | 11 | 0 | 3 |
| situation secret-input-on-resume | wd-sit-secret-4 | 7 | 4 | 0 | 3 |

## Rows by task (run 1 / runs 2-4)
- commands: take-two, take-asked, find-take-count, find-take-asked, list-shelf all pass 4/4, runs 2-4 replayed with 0 model calls.
- hub: set-two, evening, warm-tank, lock-door pass 4/4. mode-by-name run 1 passes; runs 2-4 pending WD-1. read-schedule pending "t1134 round 3" (D5).
- odd: hidden-key (D1) and set-dial (D2) pass 4/4. read-notes (D5) pending "t1134 round 3".
- orders: refund-part, weigh-parcel, reprint-slip, list-waiting, receipt-each pass 4/4. hold-and-back pending WD-7. sign-off pending WD-6.
- field: every task passes except clear-waste (pending WD-2) and dispense-c2 runs 2-4 (pending WD-3).
- lost-answer-not-twice: refund made once in every run (6 "made once" rows pass); ledger row passes. Run 1 pending "t1134 round 3", runs 2 and 5 pending WD-5.
- secret-input-on-resume: rows 1, 2, 5 pass; runs 3 and 4 pending WD-6; "other passphrase in no file" pending held finding WD-H1.

## Earlier findings re-checked
- C1 and C2 (commands): find and count are kept, and the offline chain passes, 4/4 for find-take-count.
- C3: the stopped-run cost is reported in the row.
- Does a replay of `find-take-asked` with another name take the right part? Yes, once the chain is general: the plan repeats the take over the lookup and binds the code to the row (`chainOver`), and the input is not called `count` (a Flow input named like an output of a step is refused as `flow_draft.input_shadowed`). A model that copies the code as a literal still replays the wrong part: that is WD-4.
- D1 (hidden attribute named `key`) and D2 (lasting action named `set_number`): gone on t1134, pass. D3 stands (WD-1). D5 stands: data cells blanked as `environment_client.text_withheld`, pending "t1134 round 3". D4: hub's `warm-tank` passes at the default pace; not run with `ANY_ENVIRONMENT_HUB_TANK_WARMS=15`.
- wb's predictions: weigh and print "can be made again" settled (client answers `{status:"failed", acted:false}`, Core retries by itself); park and clear acts needed `lasting: "change"` in the definition to be judged at all; the "clear" goal word is a defect (WD-2).

## Changed (all in files I own)
- New `H/worlds/odd/{environment,client,tasks}.mjs`.
- `hub/tasks.mjs`: warm-tank look, lock-door `bind` amend, pendingOn for read-schedule and mode-by-name.
- `commands/tasks.mjs`: `rowsAnswered`, `draftStep`, `chainOver`; find-take-asked input renamed `units`; list-shelf pending removed.
- `orders/walk.mjs`: look step after `attempt.act_look_first`, `notDone` may say "look", a `shown(request)` check, `Stuck` after 5 refusals of a repeat.
- `orders/tasks.mjs`, `environment.mjs`, `client.mjs`: refund and hold read to settle, `dropLook` edit, weigh `lasting: "change"` and a `scale_not_ready` failure, sign-off and hold pending, stale `t1134` pendings removed.
- `field/environment.mjs`, `field/tasks.mjs`: `move` and `flush` lasting; one-act checks; pendings for WD-2 and WD-3.
- `situations/lost-answer-not-twice.mjs` (rule header, pendings), `situations/secret-input-on-resume.mjs` (pendings).
- Shared harness files: none changed.

## Defects (in `R/t1140-defects.md`)
- WD-1: a text input equal to something the target shows stops the Flow from saving (D3).
- WD-2: a goal with "clear", "enter", "press", "open", "scroll", "key" is refused before any model call.
- WD-3: a typed number equal to an input is bound to that input by chance.
- WD-4: a literal copied from an earlier answer is saved as the first run's, so a replay acts on the wrong part.
- WD-5: a recording across client sessions gives `ambiguous_context`, so the next run fails.
- WD-6: a typed secret into a secret field always ends `unknown`.
- WD-7: a read made only to settle an act becomes the recording's result, so an act-only Flow that drops it fails offline (`recording.same_rows`), `recording.ts:108`.

## Held findings
Held findings exist: two entries in the held file (WD-H1, WD-H2), named here only. Neither is described outside it until fixed.

## Not verified
- After the last run I removed two stale `pendingOn` (list-waiting, receipt-each in orders; they passed) and did not rerun orders.
- The lost-answer rule ("unknown, settled by looking") is the unbuilt part: run 1 of the situation is pending on "t1134 round 3".
- D4 at a faster pace; hub `warm-tank` only at its default.
- No live browser or model run (none was asked).
- The gate waits were hours, so each acceptance run is the single final one, not repeated.

## Open questions
- WD-7 and held WD-H2: the lead decides where they are fixed.
