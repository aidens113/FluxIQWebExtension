# t1106 complete data capture: contract investigation

Milestone 1 is read-only product investigation. Only this report changed. No checks, browser, Lab, provider, panel, git or product mutations ran. Bootstrap readiness has not been confirmed. Source observations below are not tested behavior claims.

## Recommendation to freeze

Add a neutral, immutable, chunked **source capture** beside existing typed answer datasets. Every read, including existing `extract_list` exploration and saved Flow execution/replay, commits its safe originals before output selection can discard them. Existing returned table values keep their meaning; raw retention is an additional mandatory result of a successful read. New authoring extracts a target hierarchy and returns a small receipt. Neither model preview limits nor old `recordOutput` limits govern source retention.

**Lead clarification during implementation:** compatibility preserves intentional user filters, order and output counts, not infrastructure defaults. Computation, replay and loop inputs must consume complete originals. Retaining full data privately while the typed adapter still processes only its first 1,000/10,000 rows is a defect, not the accepted end state. The bounded Core storage implementation is reported separately in `t1106-core-capture-store.md`; downstream/typed-adapter migration remains required.

The adapter must distinguish **privacy/policy exclusions**, which still prevent reading and retaining their protected source, from **ordinary answer selection**, such as `process.columns`, conditions, sort, dedupe and requested result counts. An existing explicit `handling: "exclude"` is a protected exclusion, not permission to save the value privately. Resolve its source without reading the protected value and mask it during the raw walk. Fail closed if the exclusion cannot be enforced. A hidden answer column selected out by `process.columns` remains in the safe originals.

Use a new additive hierarchy operation, tentatively `web.dom.extract_hierarchy`, with model-facing `extract(element)` supplied downstream. `web.dom.extract` already means a single value with text/value/html/attribute modes, so changing its default would break recordings. Keep it and `web.dom.extract_list` executable; stop offering legacy table construction for new authoring only when the catalog owner integrates the new node. Preserve their fingerprint resolution and table answers.

## Neutral Core contract proposal

Suggested new public module: `packages/contracts/src/dataset-captures/`, exported through the existing `records` entry. Names are proposed for the lead to freeze, not existing API.

```ts
type DatasetCaptureRef = {
  version: 1;
  captureId: string;
  datasetId: string;
};

type DatasetCaptureReceipt = DatasetCaptureRef & {
  state: "complete" | "incomplete" | "failed" | "legacy_unknown";
  recordCount: number; // Top-level records actually committed, not samples.
  byteCount: number;
  chunkCount: number;
  digest?: string; // Required only for a successfully finalized byte stream.
  exclusions: { count: number; reasons: string[] };
  issues: string[]; // Stable generic codes; no source values.
};

type DatasetCaptureChunk = {
  captureId: string;
  sequence: number;
  bytesBase64: string;
  digest: string;
};

interface DatasetCaptureWriter {
  begin(input: {
    datasetId: string;
    sourceKey: string; // Opaque downstream identity, never parsed by Core.
    mediaType: "application/json";
    schemaKey: string;
  }): Promise<DatasetCaptureRef>;
  append(chunk: DatasetCaptureChunk): Promise<{ nextSequence: number }>;
  finish(input: {
    captureId: string;
    recordCount: number;
    chunkCount: number;
    byteCount: number;
    digest: string;
    exclusions: DatasetCaptureReceipt["exclusions"];
    issues: string[];
    state: "complete" | "incomplete";
  }): Promise<DatasetCaptureReceipt>;
  fail(input: { captureId: string; issue: string }): Promise<DatasetCaptureReceipt>;
}
```

The owning service supplies project/run/session/node/attempt identities from trusted execution context rather than accepting client-selected ownership. Core stores opaque `schemaKey`/`sourceKey` and generic JSON bytes; it does not learn DOM, selectors, URLs, pages, frames, shadows or browser completeness rules. Domain-only provenance lives in a private capture metadata document under its own schema key.

Transport needs an explicit private chunk channel. Existing `client.action_result.payload.extracted` is a single answer payload, not a streaming or storage boundary. Add neutral authenticated capture begin/chunk/finalize/ack messages tied to an outstanding command ID and a server-issued capture ID. Route the extension's content messages through its background connection. Reuse the paired session and command ledger to bind authority; a client cannot pick another project/run. Do not use progress/log messages, recording events, `current_view`, evidence packets or an exported row as a raw-data side channel. Treat transport chunk size and acknowledged in-flight bytes as backpressure parameters, with no total-record, total-byte, row-size or depth truncation policy.

Append is idempotent by capture ID + sequence + digest: same bytes retry safely; conflicting bytes fail. Finish checks every sequence, counts and the full digest, then atomically publishes a receipt; no missing chunk can become complete. Capture IDs identify immutable original reads, while existing dataset/step IDs identify derived views. Distinct identical item occurrences remain distinct in originals; neither equality of fields nor page repetition deduplicates them. A real re-read gets a new capture ID; a transport retransmission uses the existing one.

Begin stores `writing`; interruption or process recovery converts unfinished writes to `incomplete` with a stable cause. Already committed chunks stay available for diagnosis, marked incomplete. Allocation, encoding, disk, database, channel, document-change or exclusion enforcement failure fails the read instead of presenting an ordinary successful extraction. Successful derived validation cannot override missing raw storage. No database pool is an explicit unavailable failure, not an in-memory fallback that claims retention.

Keep raw captures for the project's existing run/source-history lifetime and remove them through the owning project/run deletion APIs. Answer publication replacement, filters, dedupe, rerun/repair result replacement and rejected trial publication must not destroy source originals. They change derived references/visibility. Unaccepted trials may be tagged as trials, while still retaining originals privately under the capture lifecycle. Existing historical datasets have no reconstructable originals; expose `legacy_unknown`, never backfill a false complete claim. Actual retention/deletion wiring is implementation work, not yet verified.

## Downstream hierarchy and completeness

New module proposal: `domain/src/actions/extract-hierarchy/` owns the downstream types and request parsing; `apps/extension/src/content/extraction/hierarchy/` owns the direct capture walk. Do not build it from `describeElement`, inferred fields or the lean view.

The logical shape is a tagged union with element and text nodes in one **ordered** `children` array. Elements keep original namespace/tag and an ordered list of raw `{ namespace, name, value }` attributes, plus safe live control state separately from static attributes. Text nodes keep their original text, including whitespace. Preserve long URLs, data attributes, class/style strings and large values in originals; model rendering alone may shorten or omit them. Include root/container identity, capture time and source/frame/document provenance privately. Values from protected subtrees or policy-excluded sources are never read into the serializer; emit generic exclusion markers/counts without the values.

Serialize iteratively as JSON token chunks, or as a versioned ordered node stream with an exact reconstruction routine. Large strings may span chunks. Do not recursively JSON-copy a whole nested tree into one `json` cell, keep a whole capture in one message/string, or replace depth/row caps with larger ones. The format must reconstruct mixed content such as `before <b>bold</b> after` exactly, distinguish light DOM from open shadow-root content, and retain slot assignment relationships without duplicating an assigned node as new data.

An open shadow root is a separate owned boundary with its own children. From `element.shadowRoot === null` alone the page cannot distinguish no root from an inaccessible closed root; report `not_observable`/`unknown`, never claim all closed roots were captured. A frame declares accessible same-origin content versus cross-origin/permission/unavailable state; do not quietly omit it. Follow the existing shared sensitivity predicate across composed ancestors as well as ordinary parents, so a shadow descendant of a protected host cannot leak. Do not run page scripts to breach unavailable content.

Completeness has two dimensions: (1) retained stream integrity and (2) source coverage, described by the domain. A finalized byte stream is not proof of all site pages. The new operation targets the **currently loaded container**; unavailable frames, unobservable shadow boundaries, known lazy/unloaded content and source changes are explicit gaps. Site traversal remains separate Flow actions. Unknown coverage stays unknown. A scope with known missing accessible target nodes or a resource failure must be incomplete/failed; do not call it complete because the serializer reached its own bound.

Legacy adapters snapshot every currently matched safe item subtree **before** `isRenderedItem`, field selection, `where`, same-row dedupe and result limits can remove it. Resolve privacy exclusion masks first. Capture rows at each materialized stage/page before movement, including safe rejected and duplicate occurrences. A currently loaded item beyond `maxItems` still belongs in originals. Disclosure/lazy loading produces new or revised source occurrences, recorded without overwriting the earlier originals. Snapshot consistency needs a document-generation/mutation check when asynchronous chunk delivery yields; report source changes rather than quietly stitching incompatible moments.

The browser-side 1,000-row bound must no longer bound this raw pass. Saved Flow runtime already moves requested `maxItems`/dedupe/sort into derived `process`; exploration and the older browser reader do not. The adapter must apply in both places, including intermediate/control reads, without making an answer limit a storage limit. Legacy multi-page forms are currently refused at the domain boundary when they exceed one page; the old content pagination code is not proof of a supported production transport.

Model receipts contain capture/dataset/read/source identity, retained and sample counts, explicitly labelled screened samples, source-coverage gaps and storage failures. The model never receives full raw hierarchies by default. `node-run/read-result.ts` must project this receipt before its denied-key screen; arbitrary raw attributes must not enter that model-only scanner. Core result feed binds the neutral capture receipt beside the existing derived rows, and derived processing reads the complete capture through a paged/streamed private reader. Encourage building/testing the whole Flow and checking its processed output in the domain's authoring guidance, coordinated with that guidance's owner.

## Exact ownership map for implementation

| Owner | Existing paths to change or audit | New focused paths |
| --- | --- | --- |
| Downstream capture worker | `apps/extension/src/content/extraction/list-reader.ts`; `item-record/field-readers.ts`, `read-record.ts`, `remember-rejected.ts`; `content/actions/extract-list.ts`; `content/actions/extract.ts` only if single-value retention is included; `content/action-runtime/extract.ts`; `domain/src/actions/extraction/read-request.ts`, `request.ts`; `domain/src/output-nodes/extract-list/{dispatch,declared-columns,one-page-read}.ts`; their adjacent tests | `apps/extension/src/content/extraction/hierarchy/**`; `domain/src/actions/extract-hierarchy/**`; `domain/src/output-nodes/extract-hierarchy/**` |
| Core source-contract/storage worker | `packages/contracts/src/records.ts` (public export); `packages/fluxiq/src/framework/persistence/automation/project/{administration.ts,schema/index.ts,index.ts}` (migration/export registration); project run deletion; `framework/automation-service/service/datasets/{run-datasets,types}.ts` service hooks; adjacent tests | `packages/contracts/src/dataset-captures/**`; `packages/fluxiq/src/framework/persistence/automation/project/dataset-captures/**`; `project/dataset-capture-schema/**`; `framework/automation-service/service/datasets/captures/**` |
| Lead/serial transport and engine glue | Domain `actions/types.ts`, `client/gateway-mapping.ts`, `client/browser-result-mapping.ts`, public barrels; extension `shared/protocol.ts`, `content/actions/{execute,types}.ts`, `content/{messages,message-handler}.ts`, `runtime/{action-runner,action-results,command-router}.ts`, `background/connection/{gateway-session,server-command-channel}.ts`; Core `packages/contracts/src/client-gateway/message/{client-message,server-message}.ts`, `packages/fluxiq/src/client-gateway/service/inbound.ts` + command-bound authority; engine `automation/contracts.ts`, `contracts/graph-execution-options.ts`, `node-execution/attempt.ts`, runtime-session `graph-options.ts`; existing `records/capture.ts` | Neutral command-bound streaming adapters, separate from UI/progress/evidence |
| Lead/serial result/model glue | Domain `runtime/llm-evidence/node-run/{run,read-result}.ts`; Core `framework/automation-service/service/answer-first/rows/{row-sink,sink-input,sink-type,rows-call}.ts`, `result-feed/{feed,read-of,restore,replacements}.ts`; adjacent tests | Neutral receipt binding and private source-reader adapters |

The source-contract/storage worker and downstream capture worker can work in parallel **after** the contract and transport signatures freeze. They must not both edit shared barrels or engine/gateway/result glue. The brief currently allows this worker to edit only this report. Package versions, AGENTS, current-view/rendering/tools/catalog/system-instructions and structure audit remain outside ownership. Core already has `project/object-repository.ts`, `content-address/**` and trace chunk codecs; the storage owner should assess reuse of generic object storage rather than duplicate it, while keeping dataset lifecycle metadata separate from trace-only APIs. That reuse has not been investigated or validated here.

## Loss-point inventory (source inspected)

| Boundary | Observed source behavior | Required treatment |
| --- | --- | --- |
| Target discovery | `largest-runs.ts:35,38,78`: 10,000 scanned elements / 24 offered runs; `record-group/group-records.ts:47`, `section-link/section-link.ts:45`: 5,000 walked elements; `single-record/lone-record.ts:28`: five ancestor levels. | These are detection/proposal bounds, not a raw capture implementation. A requested target must not inherit them. |
| Field discovery | `infer-fields.ts:200,203,211,415,536,628`: 64 candidate fields, 24 shape samples, 12 scanned peers and eight path steps; `field-budget/kept-sources.ts:11,50-53`: only 64 proposed sources; `item-attributes/item-attribute-sources.ts:19,45`: eight own `data-*` attributes, with identity attributes filtered; `template-kind/kind-columns.ts:30,53`: 48 item samples. | Bypass inferred field/schema proposals for originals. Their class/path normalization is not untouched DOM retention. |
| Value reading | `field-reader.ts:132-155`: `tightestStatedValue`, normalized text, rendered lines; `162,196`: shadow text walk silently ends after 10,000 nodes; `drawnChildren` replaces light children with open-shadow content/slot assignment; `linkTarget` accepts only http(s), optionally strips tracking. `value-statement.ts:57` stops semantic statement search at depth eight. | Direct source walk and raw attributes/text; preserve derived field interpretation separately. Shadow walk exhaustion cannot count as complete. |
| Sensitive values | `element-traits.ts:isSensitiveFormControl`, `sensitive-text.ts:isWithinSensitiveControl` and `field-reader.ts:101,127`: protected fields refused, protected descendant text omitted. `field-spec.ts:114` and `item-record/field-readers.ts` never read explicit excluded fields. | Preserve and extend this protection to whole-subtree and shadow/frame capture; do not reinterpret privacy exclusion as display selection. |
| Selected fields | `item-record/read-record.ts` builds only requested normalized fields; `field-spec.ts` makes excludes unreadable; `declared-columns.ts` honors explicit exclusions while ordinary unshown safe fields stay kept, made optional and not always disclosed. | Raw safe subtree precedes declared-field projection; explicit exclusion masks still apply. |
| Numeric request normalization | `domain/actions/extraction/request.ts:498,506`: max 50 pages, 1,000 items; `read-request.ts:183-186,438,442`: clamps requested item/page/scroll bounds; schema declares the same limits. | These may remain legacy answer/traversal compatibility semantics, not raw-current-scope retention bounds. Do not silently claim traversal completion at them. |
| Browser read bound | `list-reader.ts:329-334,611-614,667-670,790-791`: stops reading after kept rows reach maxItems/default 1,000, even if more loaded targets exist; sorting still reads at most 1,000. | Unbounded-by-output raw pass before the derived read bound. Do not merely raise 1,000. |
| Browser filtering/dedupe | `list-reader.ts:605,635-652`: skips hidden items and conditions' rejected rows; `655-665`: skips equal records from earlier pages and dedupe identities; `681-684`: item fault skips, counted only. `order-rows.ts:105` slices sorted answer. `remember-rejected.ts:17-27` caps and optionally dedupes rejected fallbacks. | Retain all safe current-target occurrences first; keep protected source exclusions, derived semantics and honest failure/gap accounting. |
| Pagination/lazy scope | `list-wait.ts:LIST_REVEALS = 4`, retry budgets and deadline can end materialization; `page-advance/{follow-next,numbered-page,load-more,scroll-for-more}.ts` stop at page/scroll bounds; `refused-page.ts` limits retries/rate-limit waits. The domain dispatch refuses retired >one-page extraction and runtime `one-page-read.ts` removes pagination. | Never label unloaded site data complete. New capture snapshots loaded scope; traversal is explicit. Existing stop reasons remain visible; no new arbitrary cap is a fix. |
| Diagnostics only | Item-filter kept-value/seen snippets, `read-coverage/{loader-notice,session-wall,unopened-replies}.ts` text/item samples, pager labels and field selector class limits. | These are diagnostics/identity/proposal samples, not original data. Keep distinction explicit. |
| Action/wire result | `content/actions/extract-list.ts` sends `outcome.records` and an allowlisted summary, not every raw record/field; `domain/client/gateway-mapping.ts:370-386` copies `extracted` and the parsed summary only. | Private acknowledged chunk path + additive receipt; extending content alone loses the new field at the gateway. |
| Obsolete continuation | `shared/extraction-continuation.ts` explicitly says production worker transport no longer carries read checkpoints, though old content code still imports them. | Do not rely on legacy checkpoint arrays for durable raw retention. |
| Model result | `node-run/read-result.ts` recursively returns all payload values except denied keys and credential-shaped strings. It is a model screen, not raw storage. | Explicit receipt projection before screening; never use model screening to rewrite originals. |
| Core typed validation | `contracts/record-sets/output.ts:15-26`: default 1,000 / ceiling 10,000, 64 KiB rows, depth 32, 100,000 rows per dataset. `validate-records.ts:45-66` validates only first N; `copyRow` drops unknown/excluded/null fields and coerces scalar strings; `copyJson` rejects depth >=32. | Leave legacy typed view validation distinct; source captures cannot pass through it. Partial typed acceptance must never imply raw completeness. |
| Engine capture | `engine/automation/records/capture.ts:58-88,142-156`: failed dispatch stores none, then validation replaces source records with kept rows; mixed valid/invalid answer can proceed, intermediate truncation fails. | Commit safe raw independently, including failed/incomplete reads; bind immutable receipt before derived capture replacement. |
| Runtime persistence | `project/run-dataset-store.ts:235-238`: slices rows to room below 100,000; `run-dataset-schema/serialized-rows.ts`: schema allowlist and 64 KiB refusal. Existing row inserts chunk by 200, but total rows are already held/serialized in memory. | New raw chunk store has no content-count cap and publishes complete only after integrity checks. Existing insertion chunking is not streaming retention. |
| Exploration sink | `answer-first/rows/row-sink.ts:fromCall` schema-infers/validates up to 10,000 before storing; stores typed rows as `read.<call>`. Storage failure returns `answer_first.rows_not_stored`, so the model can otherwise see an unsuccessful store. | Same mandatory source-capture commit for exploration and runtime; bind ref separately from derived rows. |
| Result feed / restore | `result-feed/read-of.ts` uses only batch rows as kept; `feed.ts:564-584` processes/dedupes/selects answer columns; `restore.ts:66` and `replacements.ts:82` revalidate rows with 10,000 ceiling. | Do not restore a raw receipt through typed validation or replace originals with processed output. Derived view receipts reference exact contributing captures. |
| Raw-vs-answer lifetime today | `run-datasets.ts:restartedPass`, `batchDiscarder` and store replace/discard remove prior typed rows; `row-sink.ts` retires superseded publications, while read capture datasets generally remain. | Source originals need their own immutable lifecycle; answer retirement must not delete them. |
| Export | `contracts/record-sets/dataset.ts`: 10,000/5 MiB inline falls back to streaming, but stream stops at 100,000/256 MiB; `datasets/export-body.ts:43-53` ends at either cap, with `export_truncated`. | Those are existing derived export limits, not proof of lost raw storage. Add uncapped-by-total paged/streamed source access and explicit export failure/completeness, never silently substitute partial export for originals. |

## Focused checks for implementation owners

Not run. After bootstrap readiness, run only adjacent suites, affected package typechecks and structure audit. Existing scripts support scoped paths and per-run labels, e.g. `$env:DOMAIN_TEST_BUILD_LABEL='t1106-capture'; node scripts/test-domain.mjs <owned-path>/tests` from `domain`, and corresponding `EXTENSION_TEST_BUILD_LABEL` / `node scripts/test-extension.mjs <owned-path>/tests` from the extension. Core uses `pnpm --filter @fluxiq/contracts exec vitest run <adjacent paths>` and the analogous `fluxiq` package command, confirmed against each owner's package before running.

Required regression cases:

1. More than 1,000 and 10,000 targeted records, more than 100,000 cumulatively, a >64 KiB field/row, and >32-level hierarchy survive raw persistence/readback exactly; chunk boundaries, not new larger total caps, are exercised.
2. Mixed text/element order, whitespace, namespace/attributes, large/long attributes, hidden loaded targets, safe live input state, open shadows/slots, nested same-origin frames and inaccessible/unknown boundaries have explicit expected data and gaps.
3. Sensitive root/descendant, sensitive shadow host, explicit excluded field source and unresolvable exclusion mask never leak values into chunks, receipts, model evidence, diagnostics or derived rows. `process.columns` omissions do remain in originals.
4. Existing legacy Flow `where`, duplicate rows, sort, answer count, column selection, minItems, intermediate reads and replay return compatible derived answers while **all safe originals** persist before those transformations.
5. Chunk replay is idempotent, conflicting/out-of-order/missing chunks cannot finalize, Unicode/large scalar boundaries reconstruct correctly, injected storage/transport failures leave incomplete captures and fail extraction, and restart exposes unfinished captures honestly.
6. Derived processing, answer publication replacement, repair/rerun/discard and trial handling preserve originals and source association; explicit project/run deletion removes owned captures through the authorized lifecycle.
7. Model result contains only receipt/screened samples with captured/shown counts and gaps. Unknown attribute names that collide with denied model-evidence keys remain intact privately and cannot break the model request.
8. Existing stored datasets migrate as `legacy_unknown`; exact raw completeness cannot be inferred from their typed counts or old truncated flags.

No live browser behavior, storage throughput, memory profile, transport compatibility or product completeness is established by this milestone. Lead approval of the frozen interface and file allocation is required before this worker edits product files.
