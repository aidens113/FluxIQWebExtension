# r3-c-declarations: consequence declaration, call checks, observe-only offering, draft facts

`C/` = Core `packages/fluxiq/src/`, `E/` = `C/framework/environments/`, `K/` = `packages/contracts/src/`.

## Outcome

All six items are built and proven on a made-up environment (parcel lockers). Four one-place wirings outside my paths
remain, listed under "Exact changes".

## What changed and why

1. **F4, permission no longer fails open.** `EnvironmentAction.consequences: "declared" | { declaredWhen: <boolean param> }`,
   checked by `defineEnvironment`. `environmentDeclarationRefusal` (`E/permission/check/`) refuses, as
   `environment.consequences_undeclared`, before anyone is asked or anything is sent: a live call, a written step (a
   flag held by a binding counts as one that may be true), a planned step (`issues[].field = "consequences"`), and a
   step run again (`core.replay.failed`). `[]` is an answer. The check is in `node-call.ts`, not `environmentCallRefusal`:
   the call Core hands on reads a missing list as `[]`, so only there can the two be told apart. A step the Flow
   already holds that declared nothing (a person's recorded act) is left alone at plan time by Core itself, and the
   dispatcher judges it by its targets, unchanged.
2. **G26, `check?(call, view): true | string`** on the definition. `environmentCallRefusal` asks it (r3-b calls it live and
   on replay; I call it for a written step whose values are all known). Only `true` passes: a throw, a missing answer
   or an empty text refuses as `environment.call_refused`. Its words pass `screenEnvironmentClientAnswer` and the view's
   own secret screen. It also refuses an `offeredOn` action that `lastingAct` says would last.
3. **G25, `scope.atStart?(view, start)`.** While Core passes `startLocation` (Answer First stops passing it once the
   attempt arrived), a call waits as `environment.start_not_reached` until a step of the build's own stood there. Only
   a call that returns a view, lasts nothing and (where `trace.viewMove` exists) is a move passes. It is remembered
   for the run (`automationStudioLlmAtRunEnd`), keyed by build and call scope; nothing without the hook.
4. **F5, `offeredOn: "shown"`.** Refused by `defineEnvironment` unless the action returns data, lasts nothing and declares
   nothing. Live, written, planned and saved targets all go through `environmentOffered`/`environmentNamedTarget`; a node
   hidden now is refused. Nothing is printed on a line (`line-text.ts` needed no change); the system instructions name
   the actions that run anywhere, and those that must declare.
5. **G23, the statement** carries `control`, `changed`, `toggle`, `chosen`, and for a read `reads`/`conditions`
   (`run-node/draft-facts/`). The words are the view's own (screened, as written), so Core carries them. `state` on an
   attribute: `true`, or `"chosen"`. I split the two because a focus or disabled flag is a state and is not a choice:
   read as one, it would flip toggles and credit options nobody chose. The item acted on is
   `environmentActedOnItem`, in the words Core's act record reads (`evidence.actedOnItem`; a statement has no such key).
   **The effect signature is no part of a statement**: the key list is exact, and Core signs it from the route states a
   call reports (`build-routing.ts`), which r3-b now reports.
6. **G28.** Neutral: a state takes no weight and no place in `idFrom` (refused at definition), and `EnvironmentAction.reads`
   names what an action reads, which then neither finds nor rules out its saved target (`environmentTargetRules`; a
   row's own node still by all of it, or the next row would pass). The client's: splitting words that carry a count into
   a stable part (weighted) and the count (a state), and which weights tell look-alike read targets apart; with
   nothing left to tell them, the answer is `target_ambiguous`, never a guess.

Also `E/permission/declaration.ts` now names a control through `environmentShownWords`, so a state or another node's
ref never becomes the name a person is asked about.

**Edited outside the owned list, each small and needed by an item:** `run-node/node-call.ts` (items 1, 3),
`run-node/call-scope.ts` (`startLocation?`), `evidence/system-instructions.ts` (item 4), `K/.../attributes/schema.ts` (`state`),
`C/runtime/environment-nodes/view/index.ts` (exports `written-attributes.ts`). New files in `E/evidence/`: `named-target.ts`,
`run-node/start-gate.ts`, `run-node/draft-facts/`.

## Exact changes needed outside my paths

1. `live-call.ts` (r3-b), in the evidence of an answered call: `const item = environmentActedOnItem(environment, before,
   Object.values(came.nodes)[0], call.actionName)`, then `...(item === undefined ? {} : { actedOnItem: item })`. Without it Core's act record
   does not know which row an act was on.
2. `live-call.ts` (r3-b): a move that lands where it already stood (`trace.viewMove(actionCall) === "absolute"`) is no
   "no effect". Today it is, so a build that opens on its own start reaches it (the gate lets it by) but its step is not
   proposed, and the Flow would lack the step that goes there.
3. `live-call.ts` (r3-b), only if the model should see lines that went: `...(statement.changed === undefined ? {} : { changed: ... })`
   on the evidence. Core carries a line only where the call's evidence shows it, so `went` lines are withheld today.
4. `E/evidence/show-more/call.ts`: on an opening call with `automationStudioEvidenceBuildScope()?.opening === "continuing"`, call
   `environmentStartReached.note(context.views, scope)`. Answer First needs nothing (it passes no start by then).

For unit 2 (the web): `consequences: "declared"` on click, keypress and dialog, `{ declaredWhen: "submit" }` on type;
`offeredOn: "shown"` and `reads` on read; `state: "chosen"` on checked, selected, pressed, current, marked, `state: true` on the rest.

## Commands run and observed results

- Seen failing first, with each behaviour neutralised in memory (a vitest transform, nothing on disk): fluxiq
  `Tests 26 failed | 34 passed (60)`, every new behaviour's tests among the failures (undeclared live, written, planned and replayed;
  anywhere-offering; check; start gate; target rules; draft facts; instructions); contracts `Tests 6 failed (6)`.
- As written: `node ../../scripts/vitest-groups.mjs --groups=parallel src/framework/environments/{evidence,permission,targets,dispatch}
  src/runtime/environment-nodes/{identity,view}` -> `Test Files 62 passed (62)`, `Tests 430 passed (430)`.
- contracts `npx vitest run src/environment-nodes` -> `Test Files 12 passed (12)`, `Tests 71 passed (71)`.
- `tsc --noEmit` (fluxiq): 2 errors, neither mine: `client-gateway-websocket/src/outbox/outbox.ts:154` (its built contracts do not
  know r3-b's `person_needed`) and `environments/register/tests/host-runtime.test.ts:44`.
- `node scripts/structure-audit.mjs`: `1 violation(s) across 1 rule(s)`, not mine: `[imports] register-environment.ts` line 13.

## Not verified

- The real-SQL group and the kiosk FluxNode parity test (no test of mine is in that group; the supervisor runs the wide sets).
- One test was not seen failing: an observe-only action refused on a node that is hidden now.
- A restarted host forgets that a build reached its start, so the build moves there once more.
- Standing choices are those of the view an act found. The web also remembers a chooser closed since; not built.
- A saved step of an undeclared class through the dispatcher, the offline engine, or any live client or provider.
- Two views paired by the client's own refs: a client that names nodes anew on every view gets came-and-went lines only.
- The web itself (not moved), and `changed` on a real page's size.

## Open questions or contradictions found

- The brief puts the undeclared refusal in what live and replay calls ask (`environmentCallRefusal`), whose arguments
  cannot show it. It stands where both pass first instead.
- A live read whose target's own words changed since shown is still refused once as changed (`readsDifferently`,
  r3-e's file): `reads` applies to saved targets only.
- `_common3` says to queue as job `t1134`; the gate refuses a second job of one name, so I queued as `t1134-r3c`.
