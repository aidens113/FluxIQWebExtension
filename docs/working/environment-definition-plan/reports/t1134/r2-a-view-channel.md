# r2-a view-channel: the environment view through the page channel, node references, run-view wiring

## Outcome

Done, with one contradiction for the supervisor to settle (next paragraph) and one required change outside my paths ("Changes needed outside my paths", 1), without which a saved record holds another node's ref.

**The brief's premise about `core.full_page` is not what Core does today.** The brief asks to keep "exactly what the web offers the model today, `core.full_page`", delivered "whole once, then as changes". Since t1103 (2026-11-28, `fee873330`) Core offers no `core.full_page` and sends no changes:

- `runtime/llm/view-channel/binding.ts` keeps the declaration as deprecated compatibility: `member` joins `observedStateKeys`; `budgetChars` and `fullPage` change no delivery and offer no tool. `harness-options/tests/binding.test.ts:324-333` asserts the tool is not offered and `fullPage` is not called. `evidence-window.md` says the same.
- The web's own comment (`tools.ts:185`): "Deprecated internal host compatibility. Core never offers or invokes this callback as a model tool". The web refuses the tool as `web.look.retired` (`tools.ts:311`).
- The user's rule (2026-11-28, "remove the look action entirely"; full-page plan D4) lists `core_full_page` among the tools removed.

What the web offers the model today is the newest whole view in every decision, long lists shortened with a show-more, and hidden elements never shown. I matched that and did not bring the tool back (outside my paths, and against the rule). As the brief asks and as the web does, the binding declares `pageChannel: { member: "view", fullPage }`. Nothing in Core calls `fullPage`; only a host or a test can. If the lead wants no hook nobody calls, delete `E/evidence/view-channel/` and its line in `evidence-runtime.ts`. Keep `renderEnvironmentView({ full: true })`: the web's `observeResult` and `startState` capture hidden state for the judge, and G2 will need it.

## What changed and why

**Contracts (K).** `modelFormat` gains `"node"`: the value is another node's `ref`, or a list of refs. New `attributes/is-node-reference.ts` (`isEnvironmentNodeReference`). Definition validation refuses a weight on it (`environment.invalid_weight`) and its name in `idFrom` (`environment.invalid_attribute`); the schema refuses a weight too. `node/type.ts`: the `hidden` doc no longer promises the model a full view.

**Item 1, full view.** Removed `core.full_view`, `E/evidence/full-view/`, both `full-view-*.ts` files and the symbol door through `showMore`; no refusal names a full view.
- A rendering now has `lines` (`{ key, text, extra? }`, `view/line.ts`): the key is a node id, a run id, or a head line's own key. A context line's key is its screened name, so no key says what its text withholds.
- The full view is the ordinary view's own lines, same order and same collapse, with the hidden nodes between them as `extra` lines. r1-a's version collapsed everything again, so hidden nodes changed what visible runs showed and a hidden node split a visible run. Now hidden nodes take no part in a visible run's shape, form runs of their own where they stand, and only hidden runs collapse further (`layout.ts`, new `fit.ts`).
- Difference from the web, as the brief asks to state: the web's full page also prints every element's attributes; here a hidden node's line shows its `showToModel` attributes and actions only.
- The page view's key is the environment id, since Core has no address. Results still carry `view` as one string (`run-node/**` writes it, not mine); only `fullPage` answers `{ key, lines }`. The judge finds a page by that shape (`judge-evidence/page-of.ts`), so it does not recognise an environment's string view as a page: a decision for G2.
- The channel budget is retired, so it can neither cut nor double. A test at five allowances shows each node is in the full view or in exactly one run's remaining range, never both.

**Item 2, node references** (`view/references/`). A line writes the attribute's name and ids (`covered-by [n4f2]`; a list as `[a] [b]`). An unknown ref, a ref two nodes share, or a value that is not a ref writes nothing; a node with nothing else to write is folded.
- It is part of how a node reads: `readsDifferently` compares the ids named. A new ref for the same node is no change; a cover that came or went refuses the call with the view as it stands (fail closed).
- `EnvironmentNodeShown.attributes` holds no reference; `references` holds the ids. The model-text lens counts a reference's value as hidden, so a ref is screened in later text.

**Item 3, run-view persistence.** r1-b's code was sound; finished and wired:
- `executeTool`, plan resolution and `fullPage` first call `restore`. A call answers only after its copy is written (`unsaved`). A write that failed goes on the answer's `diagnostic` as `runViewsUnsaved` (codes only, never in evidence), as the web does. Before, failures sat in a list nothing read.
- Showings are stored in order, ranges and `"full"` together, because a range after a full view is laid out differently.
- A stored view holds no ref: a reference keeps ids, and a decoded node's `ref` is its id.
- `buildEnded` is on the binding. It keeps a run another build of the Flow still uses (r1-b's dropped it), lets go of writes not yet out, waits for the one going out (a write landing after `endBuild` would mark the build running again) and clears failures nobody took.
- A copy Core refuses to read is taken as none and recorded (before, it failed every call of the build). A store that is down still fails the call.
- r2-c has already added the `register/` line, as I would have asked: `new EnvironmentRunViews(rules, () => automationStudioDomainBuildState(fluxiq, names.domainId))`. Nothing more is needed there.

**Item 4.** `seen-values.ts`: every `view.context` name and value counts as shown.

**Item 5.** `evidence/tests/never-shown.test.ts`: marks in the ref, two declared attributes not shown, an undeclared one, a secret sent by mistake and a reference, checked across the opening view, the view a change answers with, the full capture, ranges (hidden nodes included), bad and unknown ranges, unknown id, action not offered, changed node, and a failed act whose message, error and data repeat them.

**Tests and docs.** New: `view/references/tests`, `view-channel/tests`, `run-views-wiring.test.ts`, `never-shown.test.ts`, fixture `covered-kiosk.ts`, contracts `definition/validate/tests`. Rewritten: `view/tests/full-view.test.ts`. The two tool lists are back to `["core.show_more"]`. `evidence-runtime.test.ts:200` now expects r2-b's `$row` target to be written, and `$input` still refused. Docs: `docs/architecture/environments.md`, `docs/fluxnodes/guides/defining-an-environment.md`.

## Changes needed outside my paths

1. **`C/runtime/environment-nodes/identity/record/record.ts` (nobody's in this round), required before any environment declares a reference:** the record keeps every attribute the node sent, so it would save another node's ref. Change the skip condition to `if (secret.has(name) || value === undefined || value === null || isEnvironmentNodeReference(rules.attributes[name])) continue;` and rename `_rules` to `rules`. This also closes the permission question's target name (`E/permission/declaration.ts`), which could otherwise take a ref as shown text. A model does not read the ref from a record today: the lens withholds it.
2. `E/client-text/held-client-values.ts`: where it tests `showToModel === true`, add `&& !isEnvironmentNodeReference(environment.attributes[name])`, so a reference's value is never counted as shown. A ref of a node in the view is held already; this covers a ref naming no node.
3. `packages/contracts` version: one more enum member and export; r1-a's 0.37.0 covers it.

## Commands run and observed results

The machine was saturated (0.4 GB free, about 70 node processes); one vitest run took 9 to 20 minutes.

- contracts `npx vitest run src/environment-nodes`: `Test Files 11 passed (11)`, `Tests 65 passed (65)`.
- fluxiq `vitest-groups --groups=parallel` over `view/tests`, `view/references`, `view-channel`, `run-views-wiring`, `never-shown`, `evidence-runtime`: `Test Files 12 passed (12)`, `Tests 93 passed (93)`.
- fluxiq acceptance, `--groups=parallel,real-sql src/runtime/environment-nodes src/framework/environments src/tests/environment-host-module`:
  - parallel: `Test Files 2 failed | 59 passed (61)`, `Tests 3 failed | 431 passed (434)`. All three are r2-d's, in progress: `data/result/tests/result.test.ts` (2), `data/read/tests/read.test.ts` (1).
  - real-sql: `Test Files 1 failed | 3 passed (4)`, `Tests 1 failed | 14 passed (15)`: `register-environment.test.ts` "replays the step the model's core.run_node call drafted" timed out at its 60000 ms. Run again alone: `Test Files 1 passed (1)`, `Tests 4 passed (4)`, that test in 55801 ms on the still loaded machine. I read it as load, but I have no unloaded timing.
- Fail-first, by mutation (a vitest plugin outside the tree; no source file was changed). Set A, 6 mutations (no restore; no unsaved diagnostic; `buildEnded` dropping a shared run; no context in seen values; no reference format; hidden children in shapes): `14 failed | 20 passed (34)`. Set B, 7 mutations (refusal not caught; lens showing refs; no reference comparison; refs stored; full showing not restored; visible runs collapsing in the full view; refs given to environment code): `10 failed | 24 passed (34)`. The failing tests cover every mutation but the shapes one alone, which was seen only together with the others. The contracts refusals were not seen failing first.
- `node --max-old-space-size=8192 node_modules/typescript/bin/tsc --noEmit` (fluxiq): exit 2, three errors, none in my files: `contracts/.../definition/trace/type.ts(3,38)`, `evidence/run-node/tests/row-targets.test.ts(90,52)`, `register/tests/host-runtime.test.ts(44,187)`. It ran over files others were still editing.
- `node scripts/structure-audit.mjs`: `8 violation(s) across 5 rule(s)`, none in my paths (`environments/{data,offline,targets,views/tests}`, `client-gateway/trace-state`). My only line is the standing advisory, `view/: 22 source files`.

## Not verified

- No live model run, no browser, `dist` not built (r2-g's `coveredBy` waits for the built contracts).
- G18 through a real registered host restarted on disk: proven with Core's in-memory build-state store through the binding (r2-c has a registration test).
- Plan resolution runs outside a build scope in Core, so `restore` and writes do nothing there; after a restart a round's opening call restores first.
- A reference can name a node the view did not print (hidden, folded or collapsed). Naming it is refused as `not_shown`; `core.show_more` reaches a collapsed one.
- The cost of writing the run's copy before each answer was not measured.

## Open questions or contradictions found

1. `core.full_page` (Outcome). `flow-authoring.md:165` and `runtime/llm/{tool-failure.ts:63, draft-amendment-feedback/did-not-work.ts:28, evidence-loop/answered-request.ts:109}` still tell a model to call it, and it is not offered: a model-facing defect in Core today, not mine to edit.
2. Whether hidden nodes should ever reach the model is the lead's call; I kept today's behaviour (never).
3. r2-g's F1 (collapse shape too strict: ikea stands at 23052 of 20000 estimated tokens) landed after this brief and is not in it. I did not change the shape rule: it predates this task and dropping children's shapes changes what every run is, so it wants its own brief, with r2-g's eight-page proof as its check. The collapse loop is now in `view/fit.ts`, the shape in `build-entries.ts`.
