# t1106 Authenticated Capture Transport

Outcome: Done. Transport production source is frozen. Final Core owner matrix passes 71 tests; extension owner matrix passes 107 tests, with 10 pure bridge tests repeated after a test-only assertion typing correction. Shared package checks/audits remain explicitly assigned to the later all-owner source freeze.

## Frozen Interfaces

- Core client message `client.dataset_capture`: `{requestId,commandId,operation,input}`, where operation is begin/append/finish/fail and input is the corresponding existing `AutomationStudioDatasetCaptureWriter` input. Begin has no captureId; the server mints it. Append carries bounded canonical base64 bytes and per-part SHA-256. Finish carries counts/digest/coverage codes; the store verifies all totals.
- Server `server.dataset_capture_ack` echoes requestId/commandId/operation. Success contains the operation's ref / nextSequence / receipt. Refusal contains a closed generic capture code, never source values or storage error prose.
- `server.execute_action.datasetCapture`: `{version:1,datasetId,sourceKey,chunkBytes,required}`. Dataset/source names are server command-derived. The capability is `dataset.capture.v1`; one transient decoded chunk is at most 65,536 bytes. There is no total capture, record or depth cap.
- Required-capture opt-in for the next domain adapter owner: set `ClientGatewayActionCommand.metadata.datasetCaptureRequired = true` in trusted gateway command mapping. Core reads only this neutral flag. Missing trusted owner, storage or capable peer refuses a required command. Ordinary commands retain compatibility.
- Authoritative settled result: `ClientGatewayActionResult.payload.datasetCaptures` is the actual server-owned receipt array for this command. Client claims must match fields/counts/digests and command ownership; property insertion order is irrelevant. Claims are replaced by server truth. A required success without durable finalization becomes failed. Failure/incomplete receipts remain available; no raw hierarchy bytes enter results.

## Authorization And Lifecycle

The gateway snapshots trusted capture ownership at command issuance, not in the later inbound async context. Runtime issued command execution provenance supplies actual project/run/node/attempt. Historical issued contexts can supply project/run/attempt without inventing node identity. Exploration's trusted evidence-build scope supplies project ownership; a matching active run contributes run identity when present. Client/session focus, client envelope identity fields and client metadata never supply storage ownership.

The production writer capability lives at `automationStudio.runDatasets.datasetCaptureWriters`, beside the dataset collaborator's project reader. It shares that collaborator's actual project store/pool and opens a command-owned lease only on the first source begin. Required capability/storage refusals happen before sending the action. The central service gains no new writer field.

Uploads must match the actual ready socket session, its client identity, an outstanding sent command and that command's server grant. A captureId is usable only inside the command that minted it. Begin requestId retries reuse the same ref for identical input; conflicting reuse refuses. Append framing/digest retries delegate to immutable Core storage. Finalization retries return the same stored receipt. Command completion, interruption, disconnect and gateway closure invalidate grants and close leases while preserving committed parts.

Several distinct begins may share one command's server-issued dataset/source names, allowing originals and logical records to have separate schema keys. Request IDs bind operation and canonical input digest; conflicting reuse across operations also refuses. Reissuing an active command ID refuses before replacing ownership or an opened lease. Concurrent closure callers await the same close operation.

Capture messages branch before trace taps and never enter generic gateway events/progress. Malformed JSON is traced only as a generic parse failure and throws a new generic protocol error, because the original parser exception can itself contain input. No original malformed text or original exception reaches the trace/socket failure path. SDK `sendLive` uses a ready socket or rejects; dataset_capture also routes defensively through sendLive if a caller uses the ordinary sender. No source part is persisted in the offline outbox.

## Extension Caller Seam

`apps/extension/src/content/dataset-capture` exports:

```ts
contentDatasetCapture(commandId)
// -> {writer,begin:{datasetId,sourceKey,mediaType},provenance:{readId,sourceId,capturedAt},chunkBytes} | undefined
```

The existing content `message-handler.ts` installs this context only around the addressed executeAction. The caller uses `action.commandId` from the outer `BrowserActionCommand`, mapped from the server-issued execute_action commandId. It must never use an extraction/model parameter as ownership or command identity. The next hierarchy adapter adds only `schemaKey: "web.hierarchy.v1"` and passes writer/begin/provenance into the frozen hierarchy serializer. A required read with no context fails explicitly.

The grant rides beside the mapped action through shared ServerCommandPayload, command router and action runner. A background-issued private token rides beside the content executeAction message. The writer bridge accepts messages only from the extension's own sender id and exact dispatched tab/frame/document (where document ids exist), matching token, command and live gateway session. Registry entries/pending acknowledgements close on action completion, thrown action and disconnect. Grant/token and raw bytes stay outside action-result recordings, status and model evidence.

Duplicate active background grants refuse. The first dispatch target is immutable; an identical repeated dispatch is allowed, while another tab/frame/document revokes the grant and throws. Matching frame navigation (or a top-frame replacement) invalidates the grant and pending writes. Browsers without document IDs use the trusted `webNavigation.onCommitted` stream; dispatch refuses if neither document identity nor navigation observation is available. Capture binding failures propagate to runtime dispatch; only reconciliation bookkeeping remains best-effort.

## Ownership

Original brief plus lead-approved narrow commands/types/service constructor wiring; programs/_shared/runtime.ts and the runDatasets writer collaborator wiring; read-only command-execution captureOwner with ownership regression; generic SDK connection sendLive and adjacent tests. Hierarchy modules/types, legacy/new hierarchy action adapters, engine processing, model tools, versions, shared documents and git remain outside this worker's ownership.

One further lead-approved service.ts field forwards `datasetCaptureReader` from `runDatasets.datasetCaptureReader(input.projectId)` at the actual runtime graph owner. `action_batches` owns that lazy reader and each operation's lease cleanup; no run-long reader lease is introduced here. Exploration's domain factory can use the same public service capability after checking actual evidence-build-scope project equality; the adapter worker owns those wrappers.

The dataset reader/writer move was serial: `action_batches` handed `run-datasets.ts` over for the writer import/property/constructor only, then received it back with its reader work intact. The graph reader field shares the existing project/storage record-handler gate. `service.ts` remains at its prior 4,304-line ratchet, without whitespace trimming or baseline growth.

`full_data_capture` owns hierarchy serialization and the next read adapter. It confirmed the bridge/required flag/authoritative receipt contracts and is editing disjoint source. Its isolated 18 serializer + 3 parser checks passed before adapter work. Shared app/domain compilers wait for the adapter freeze; Core protocol output preparation is coordinated separately.

## Changed Paths

Core contracts: `packages/contracts/src/client-gateway/dataset-capture/**`, `client-gateway/index.ts` and `client-gateway/message/{client-message,server-message}.ts`.

Core gateway: `packages/fluxiq/src/client-gateway/{index,service}.ts`, `service/{types,commands,inbound}.ts`, `service/command-ledger/dispatch.ts`, new `service/dataset-capture/**` including handler/gateway/durable tests, and `tests/trace-tap.test.ts`.

Core trusted storage wiring: `packages/fluxiq/src/programs/_shared/runtime.ts`; `framework/automation-service/service.ts` (the reader option only); `service/datasets/{index,run-datasets}.ts` (writer additions only in the shared run-datasets owner); `service/datasets/captures/{index,writers}.ts` and its owning tests; `service/command-execution/controller.ts` and its owning test.

SDK: `packages/client-gateway-websocket/src/connection/connection.ts` and `connection/tests/live-send.test.ts`.

Extension: `apps/extension/src/shared/{protocol.ts,dataset-capture/**}`; `content/{message-handler.ts,dataset-capture/**}`; `background/connection/{gateway-session.ts,server-command-channel.ts,dataset-capture/**}` and the two existing connection owner tests; `runtime/{command-router,action-runner}.ts` and the action-runner owner test. No adapter-owned extraction/result/catalogue files are included in this transport change.

## Validation Ledger

- Source investigation confirmed the old ordinary sender queues offline and the old inbound trace taps record full messages. Those paths now have explicit private transport treatment.
- Core contracts `pnpm.cmd --filter @fluxiq/contracts build` then `pnpm.cmd --filter @fluxiq/contracts check` completed exit 0 after both repository dev syncs, with other built-contract consumers idle.
- `pnpm.cmd --filter fluxiq exec vitest run src/client-gateway/service/dataset-capture/tests src/framework/automation-service/service/command-execution/tests/controller.test.ts` -> 3 files / 21 tests passed (handler 6, authenticated gateway 3, issued provenance 12). This is the pre-t1104-sync transport boundary; the lead is syncing the verified batch change before the next Core check.
- `pnpm.cmd --filter @fluxiq/client-gateway-websocket exec vitest run src/connection/tests/live-send.test.ts src/connection/tests/connection.test.ts` -> 2 files / 52 tests passed, including disconnected send and disconnect/send-failure races with no outbox writes.
- Extension `EXTENSION_TEST_BUILD_LABEL=t1106-transport node scripts/test-extension.mjs content/dataset-capture/tests background/connection/dataset-capture/tests` -> 6 tests passed. Subsequent malformed-ack and explicit-disconnect refinements await the next owning run.
- SDK `pnpm.cmd --filter @fluxiq/client-gateway-websocket check` -> failed with TS2345 at the generic defensive live route. The direct generic call was changed to the existing loose transport signature with an awaited void return; rerun waits for the Core sync.
- After the generic correction, `pnpm.cmd --filter @fluxiq/client-gateway-websocket check` -> exit 0, and `pnpm.cmd --filter @fluxiq/client-gateway-websocket build` -> exit 0 with rewritten declarations. No SDK edits followed. Lead independently reran the two SDK owner files -> 52/52 passed in 3.51 s.
- Post-sync Core handler/gateway owner run -> 12/12 passed before duplicate issuance and durable integration additions. The duplicate issuance regression subsequently passed with the handler file's 10/10 tests.
- Wider gateway/dispatch/trace diagnostic run -> 54 passed, 3 failed: the old trace fixture expected original-input length/SyntaxError, and both new durable fixtures supplied a run ID without its real runtime row. The trace assertion now matches the sanitized generic contract. The durable fixture now creates its actual Flow/runtime run, preserving the real storage foreign-key invariant; its two cases then passed. No production storage validation was relaxed.
- `pnpm.cmd --filter fluxiq exec vitest run src/client-gateway/service/dataset-capture/tests/durable.test.ts` -> 2/2 passed, covering genuine and forged result claims, server receipt injection, committed result digest and matching diagnostic delivery.
- Final extension run from `apps/extension`: `$env:EXTENSION_TEST_BUILD_LABEL='t1106-transport-final-wiring'; node scripts/test-extension.mjs content/dataset-capture/tests background/connection/dataset-capture/tests runtime/tests/action-runner.test.ts background/connection/tests/gateway-session.test.ts background/connection/tests/server-command-channel.test.ts` -> 107/107 passed, exit 0. This includes command/frame grant delivery, malformed acknowledgements, foreign sender/token/session refusal, immutable dispatch, navigation fallback, disconnect cleanup and actual thrown-action listener cleanup.
- An isolated statement-packing preflight over owned paths found new packed statements; all were expanded. This is not a substitute for the eventual full audits.
- Lead independently reran the final extension owner command -> 107/107 passed in 25.38 s; its SDK owner command -> 52/52 passed in 3.51 s. No production extension or SDK source edits followed those checks. Two empty-array assertions in the private bridge test were subsequently made non-narrowing, as recorded below.
- The first coordinated Core helper emit surfaced two transport type errors: an insufficiently narrowed durable result status and the ProjectStore type imported from the wrong layer. Both are fixed. Receipt status retains the already accepted succeeded/failed outcome, with capture verification allowed to downgrade it to failed; ProjectStore is imported from its owning service module.
- Scoped read-only packing/file-lines/contract-spread preflight found root service growth (+4) and three writer scope spreads. The approved writer relocation removed the root growth; explicit typed scope fields removed the spreads. Recheck of those owners -> no failures. Full structure audits remain gated on shared source freeze.
- `pnpm.cmd --filter fluxiq exec vitest run src/client-gateway/service/dataset-capture/tests src/client-gateway/service/command-ledger/tests/dispatch.test.ts src/client-gateway/tests/trace-tap.test.ts src/client-gateway/tests/trace-tap-references.test.ts src/framework/automation-service/service/command-execution/tests/controller.test.ts src/framework/automation-service/service/datasets/captures/tests/writers.test.ts` -> **8 files / 71 tests passed**, exit 0, 97.79 s, after the coordinated contracts/helper output refresh. This is the final Core transport owner matrix. Lead's independent repeat is underway on the same frozen Core source.
- Isolated strict extension bridge types: `pnpm.cmd exec tsc --noEmit --strict --exactOptionalPropertyTypes --target ES2022 --module ESNext --moduleResolution Bundler --lib ES2022,DOM --types chrome,node --skipLibCheck --allowSyntheticDefaultImports src/content/dataset-capture/index.ts src/content/dataset-capture/tests/writer.test.ts src/background/connection/dataset-capture/index.ts src/background/connection/dataset-capture/tests/commands.test.ts src/shared/dataset-capture/index.ts` -> initially caught `assert.deepEqual(answers, [])` narrowing a later acknowledgement array to `never[]`. Replacing those two test assertions with `assert.equal(answers.length, 0)` preserved behavior; strict rerun -> exit 0.
- After that test-only correction: `$env:EXTENSION_TEST_BUILD_LABEL='t1106-transport'; node scripts/test-extension.mjs content/dataset-capture/tests background/connection/dataset-capture/tests` -> **10/10 passed**, exit 0. Lead received this exact final test path/command for its small repeat.
- The read owner reports the coordinated Core production/runtime-import emits, declaration rewrite, identity refresh and public helper import proof all exit 0 after the transport type fixes. These are attributed collaborator results, not a claim that this worker ran the full package check.
- Lead independently reran the final Core matrix -> **71/71 passed**, 8 files, 82.14 s; its final pure bridge rerun after the test-only assertion correction -> **10/10 passed**. Transport production remains frozen for whole-unit integration checks.
- Lead-approved test-only follow-up: `pnpm.cmd --filter fluxiq exec vitest run src/client-gateway/service/dataset-capture/tests/gateway.test.ts` -> **6/6 passed**, exit 0, 11.72 s. Three added cases put complete originals and an explicitly failed derived capture under the same authenticated command, then settle a failed client result with missing, canonical or forged claims. Both actual receipt states survive replacement, diagnostics match the caller, and real SQLite readback matches both receipts. Canonical/missing claims retain the action failure; forged claims fail capture verification. Production source is unchanged; this adds three cases beyond the prior 71-case matrix.
- No full suites, paid calls, browser/Lab runs, user data or panel management.

## Remaining Verification

Core fluxiq package check (including all test types), downstream app package check and both full structure audits await shared reader/adapter source freeze. They were deliberately not run over other workers' unfinished source. Core contracts and SDK check/output preparation, isolated bridge strict types and the final owning matrices passed for this transport boundary. The transport does not itself implement the next legacy/new action adapters or engine computation over originals. No manual/live browser, Lab, paid provider, panel or full-suite validation was run or claimed. No git mutation was performed; integration/commits remain with the lead.

## Return Contract

Outcome: Done
Changed: The paths listed above; authenticated private transport, immutable command grants, trusted writer resolver and authoritative result receipts.
Validation: Final Core owner command -> 71/71; final extension owner command -> 107/107; pure bridge repeat -> 10/10; SDK owner command -> 52/52; contracts/SDK checks and build outputs -> exit 0; isolated bridge strict types -> exit 0.
Not verified: Shared all-owner package checks/audits, browser/live behavior, downstream read adapters and engine processing acceptance.
Report: docs/working/full-page-model-input-plan/reports/t1106-capture-transport.md
Notes: Production transport frozen. No raw source enters the outbox, action results or trace. Only the lead commits/integrates this unit.
