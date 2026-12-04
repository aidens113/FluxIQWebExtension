# t1134 map: environment phase 2, done versus left, by file

Sources: `reports/t1134/map-pipeline.md` (Opus), `reports/t1134/map-items.md` (Sonnet), an Explore check of items 1-5.
`C/` = Core `packages/fluxiq/src/`, `K/` = Core `packages/contracts/src/`, `D/` = downstream.

## Phase 2 items 1-5 (the chat creating FluxNode runs): done by t1114/t1125
- 1 spec from the message, `FluxNodeService.start`: done (`C/runtime/conversations/fluxnodes/run-request.ts:69`, `start-run.ts:32`). The only production caller of `generateFlowBootstrapAdaptation` is `fluxnode/run-fluxnode.ts:164`. The plan's `generate.ts:132` citation is stale. Gap: the spec has no outputs field (see item "act-only" below).
- 2 Flows in the person's project: done (`run-request.ts:48`, `fluxnode/homes/homes.ts:14`).
- 3 read-back, run again, carry on, person-needed: done, except the person-needed card linking to the Flow (not found; unverified).
- 4 runs persisted: done (`fluxnode/create-fluxnode-service.ts:125`, `run-store/project-store.ts`).
- 5 stable name from words: done (`fluxnode/name.ts`, `answer-first/task-key/task-key.ts:18-21`).

## Left, and where it lives
| Item | Files | In my paths? |
|---|---|---|
| Core neutral view gaps: `modelFormat:"flag"`, `view.context` header lines (G3), per-value secret/card screen (G4), hidden nodes + full view (G10) | `K/environment-nodes/**`, `C/runtime/environment-nodes/view/**` | Core, named here: yes |
| Core `tN` parsers (G12) | `C/runtime/automation-activity/call-context.ts`, `C/runtime/activity/text/reason-text.ts` | yes (named) |
| Ids survive a host restart (G18) | `C/framework/environments/evidence/run-views.ts` | yes |
| Offline act guard | `C/client-gateway/trace-state/walker.ts`, `D/domain/src/runtime/offline-reads/state-domain/**` | yes |
| `controlIntent` companion | `C/runtime/llm/resolved-control-intent/**`, `C/runtime/llm/harness-options/{binding,index}.ts`, `harness-options/plan/parameter-resolution.ts`; `D/.../plan-resolution/{control-intents/**,resolve-plan-node.ts,target-packets.ts,view-merge/moved-target.ts}` | yes |
| `$row` node params, nested node ids (G5) | `K/environment-nodes/definition/action/node-params.ts`, `C/framework/environments/{evidence/run-node,targets,dispatch}/**` | yes |
| Core evidence parity hooks (G2), data previews (G6), sessions (G8), reset (G9), offline page moves (G7), source-step re-find (G16) | `C/framework/environments/**` | yes |
| Act-only completion without `core.set_result_processing` | `C/framework/automation-service/service/fluxnode/run-context/attempt-request.ts` (smallest fix), seed `answer-first/result-processing/task.ts` | **no: `service/{answer-first,fluxnode}` is another lane's; lead must hand it over** |
| Web `EnvironmentDefinition` (shared by host and client) | new `D/domain/src/environment/**` | **no** |
| Capture to node tree, acting by ref, scorer removal in extension | `D/apps/extension/src/content/**` (yes) plus `apps/extension/src/background/**`, `shared/protocol.ts` | **partly no** |
| Cutover: `tN`, web scorer, domain renderer deleted | `D/domain/src/runtime/llm-evidence/**`, `element-fingerprint/**`, `offline-reads/**` (yes) plus `D/domain/src/{host.ts,web-panel-host.ts,runtime/service.ts,runtime/target-reacquire/**,output-nodes/**,client/index.ts,index.ts,io/**,actions/**,runtime/state-diff/**,runtime/route-state/**}`, `D/packages/test-runner/src/**` (4 readers), `D/scripts/` (recorded-page proof) | **mostly no** |
| Recording onto `definition.recording` | `D/domain/src/recording/**` (yes), `content/recorder.ts` (yes) | yes, but depends on the definition home |
| Fixed counts (`RETAINED_*`, `REMEMBERED_*`) | all in `llm-evidence/plan-resolution/**`, `stable-handles.ts`, `structure/handles.ts`, `node-run/**`: files the cutover deletes | removed with the cutover, not patched first |
| Old-recording readers | `handle-spelling/`, `vocabulary.ts:59-70`, `node-run/call-words.ts:66`, `plan-resolution/{read-identity,extraction/slot,extraction/saved-list}.ts`, `structure/list-items`, `elements.ts:422`, `judge-evidence/project.ts:16-37`, `element-fingerprint/record/value-match.ts` | yes; most go with the cutover |

## Recorded pages
The eight `t1102-phase1b` captures are the prototype's own DOM trees (`capture.json`), not `DomSnapshot`s: no names, roles, state or dialogs. They can prove text and control coverage through Core's renderer, not the web builder; a full proof needs the eight pages recaptured with the extension (provider-free) once the builder exists.

## Decisions taken here (sub-supervisor, not the user's words)
- G10: a node may be marked hidden by its client; the ordinary view leaves hidden nodes out but they get ids; a Core full-view request renders every node, still only `showToModel` attributes (the raw data rule, 2026-11-30, holds there too).
- Cover references (`covered-by tN`) are dropped: a `covered` flag on the covered node and a `covers` count on the cover.
- `controlIntent`: stop sending it and remove Core's reading; the web-internal intent-conflict guards stay until the cutover deletes `target-packets.ts`.
- Fixed counts live only in files the cutover deletes, so they go with it.

## Order
Round 1 (parallel, disjoint): R1-A Core contracts + view; R1-B Core G12 + G18; R1-C offline act guard; R1-D `controlIntent`; R1-E cutover inventory (read-only, W0 of map-pipeline).
Round 2: R2-A Core environment parity (G2, G5/`$row`, G6, G8, G9, G16) on R1-A; R2-B recorded-page coverage through Core's view.
Blocked on the lead: the definition home, background/protocol, hosts, `output-nodes`, `target-reacquire`, test-runner readers, `answer-first`/`fluxnode` for act-only completion. Without them the capture move and the cutover cannot land whole, and the brief forbids a second path.
